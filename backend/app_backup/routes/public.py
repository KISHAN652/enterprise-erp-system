from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File, Form
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.store import KeyValueStore
from app.utils.storage import upload_supabase_file
from typing import List, Optional
from pydantic import BaseModel
from app.utils.email import (
    send_brevo_email,
    get_company_name_from_db,
    get_premium_html_template,
    get_premium_welcome_admin_template,
    get_premium_welcome_employee_template,
    get_premium_password_changed_template,
    get_premium_email_verified_template
)
from app.config import settings
import datetime
import random
import json

router = APIRouter(prefix="/api/public", tags=["public"])

def get_store_value(db: Session, key: str) -> list:
    row = db.query(KeyValueStore).filter(KeyValueStore.key == key).first()
    if row and row.value:
        try:
            return row.value if isinstance(row.value, list) else json.loads(row.value)
        except Exception:
            return []
    return []

def is_category_match(selected: str, actual: str) -> bool:
    if not selected or not actual:
        return False
    sel = selected.lower().strip()
    act = actual.lower().strip()
    
    if sel == act:
        return True
    if "battery" in sel and "battery" in act:
        return True
        
    if "stabilizer" in sel and "stabilizer" in act:
        if "three phase" in sel and "three phase" not in act:
            return False
        if "single phase" in sel and "single phase" not in act:
            return False
        if "ac stabilizer" in sel and "ac stabilizer" not in act and "single phase" not in act:
            return False
        if "mainline stabilizer" in sel and "mainline stabilizer" not in act:
            return False
        if "rm series" in sel and "rm series" not in act:
            return False
        return True
        
    return sel in act or act in sel

@router.get("/verify-serial-number")
def verify_serial_number(
    serialNumber: str = Query(..., description="Serial number or MFG NO"),
    category: str = Query("", description="Selected product category"),
    db: Session = Depends(get_db)
):
    clean_serial = serialNumber.strip().lower()
    cat_query = category.strip().lower()

    # Load customers, products, and invoices from KeyValueStore
    cloud_customers = get_store_value(db, "customers")
    cloud_products = get_store_value(db, "products")
    cloud_invoices = get_store_value(db, "invoices")

    # 1. Collect all valid serial numbers from products and invoices
    temp_serials = set()
    temp_map = {}

    def add_to_map(serial: str, cust_info: dict):
        if serial not in temp_map:
            temp_map[serial] = []
        # Avoid duplicate customer entries for the same serial
        if cust_info not in temp_map[serial]:
            temp_map[serial].append(cust_info)

    # Scan products
    for p in cloud_products:
        p_name = p.get("name", "Product")
        p_cat = p.get("category", "Equipment")
        is_battery = "battery" in p_cat.lower()

        serials_list = p.get("serialNumbers", [])
        if isinstance(serials_list, list):
            for unit in serials_list:
                # If unit is sold, we can map it to customer
                cust = None
                if unit.get("status") == "Sold" and unit.get("customerId"):
                    cust = next((c for c in cloud_customers if c.get("id") == unit.get("customerId")), None)

                cust_info = None
                if cust:
                    cust_info = {
                        "name": cust.get("name"),
                        "phone": cust.get("phone"),
                        "address": cust.get("address", ""),
                        "email": cust.get("email", ""),
                        "category": p_cat,
                        "productName": p_name,
                        "invoiceDate": "",
                        "invoiceNumber": ""
                    }

                if unit.get("serialNumber"):
                    s_trim = unit["serialNumber"].strip().lower()
                    temp_serials.add(s_trim)
                    if cust_info:
                        add_to_map(s_trim, cust_info)
                if unit.get("mfgNumber"):
                    m_trim = unit["mfgNumber"].strip().lower()
                    temp_serials.add(m_trim)
                    if cust_info:
                        add_to_map(m_trim, cust_info)
                if unit.get("barcode"):
                    b_trim = unit["barcode"].strip().lower()
                    temp_serials.add(b_trim)
                    if cust_info:
                        add_to_map(b_trim, cust_info)

        elif is_battery and p.get("batteryDate"):
            b_trim = p["batteryDate"].strip().lower()
            is_sold = any(u.get("status") == "Sold" for u in p.get("serialNumbers", []))
            if is_sold:
                temp_serials.add(b_trim)
                sold_unit = next((u for u in p.get("serialNumbers", []) if u.get("status") == "Sold"), None)
                cust = next((c for c in cloud_customers if c.get("id") == sold_unit.get("customerId")), None) if sold_unit else None
                if cust:
                    add_to_map(b_trim, {
                        "name": cust.get("name"),
                        "phone": cust.get("phone"),
                        "address": cust.get("address", ""),
                        "email": cust.get("email", ""),
                        "category": p_cat,
                        "productName": p_name,
                        "invoiceDate": "",
                        "invoiceNumber": ""
                    })

    # Scan invoices
    for inv in cloud_invoices:
        cust = next((c for c in cloud_customers if c.get("id") == inv.get("customerId")), None)
        if cust and isinstance(inv.get("items"), list):
            for item in inv["items"]:
                prod = next((p for p in cloud_products if p.get("id") == item.get("productId") or p.get("name") == item.get("description")), None)
                p_name = prod.get("name") if prod else (item.get("description") or "Product")
                p_cat = prod.get("category") if prod else "Equipment"

                cust_info = {
                    "name": cust.get("name"),
                    "phone": cust.get("phone"),
                    "address": cust.get("address", ""),
                    "email": cust.get("email", ""),
                    "category": p_cat,
                    "productName": p_name,
                    "invoiceDate": inv.get("date", ""),
                    "invoiceNumber": inv.get("invoiceNumber", "")
                }

                sold_serials = item.get("soldSerials") or []
                if isinstance(sold_serials, list):
                    for s in sold_serials:
                        if s:
                            s_trim = str(s).strip().lower()
                            temp_serials.add(s_trim)
                            add_to_map(s_trim, cust_info)

                if prod and isinstance(prod.get("serialNumbers"), list):
                    for unit in prod["serialNumbers"]:
                        s_match = unit.get("serialNumber") and any(str(s).strip().lower() == unit["serialNumber"].strip().lower() for s in sold_serials)
                        m_match = unit.get("mfgNumber") and any(str(s).strip().lower() == unit["mfgNumber"].strip().lower() for s in sold_serials)
                        b_match = unit.get("barcode") and any(str(s).strip().lower() == unit["barcode"].strip().lower() for s in sold_serials)

                        if s_match or m_match or b_match:
                            if unit.get("serialNumber"):
                                s_trim = unit["serialNumber"].strip().lower()
                                temp_serials.add(s_trim)
                                add_to_map(s_trim, cust_info)
                            if unit.get("mfgNumber"):
                                m_trim = unit["mfgNumber"].strip().lower()
                                temp_serials.add(m_trim)
                                add_to_map(m_trim, cust_info)
                            if unit.get("barcode"):
                                b_trim = unit["barcode"].strip().lower()
                                temp_serials.add(b_trim)
                                add_to_map(b_trim, cust_info)

    is_valid = clean_serial in temp_serials
    customer_info = None
    mismatch_error = False
    matched_but_mismatch_msg = ""

    if is_valid and clean_serial in temp_map:
        matches_arr = temp_map[clean_serial]
        if cat_query:
            customer_info = next((info for info in matches_arr if is_category_match(cat_query, info.get("category", ""))), None)
            if not customer_info:
                is_valid = False
                mismatch_error = True
                found_cats = list(set(info.get("category", "Other") for info in matches_arr))
                matched_but_mismatch_msg = f"The entered Serial / Manufacturing Number does not match the selected Product Category ({category}). It belongs to '{', '.join(found_cats)}'. Please select the correct Product Category."
        else:
            customer_info = matches_arr[0] if matches_arr else None

    return {
        "valid": is_valid,
        "customerInfo": customer_info,
        "message": "Serial number verified successfully in Sales database." if is_valid 
                   else (matched_but_mismatch_msg if mismatch_error 
                         else "Invalid Serial Number / MFG NO / Battery Month-Year Index. This unit is still in stock (Available) or has not been registered as SOLD in our ERP Sales database.")
    }

@router.post("/upload-complaint-photo")
async def upload_complaint_photo(file: UploadFile = File(...)):
    """
    Route to upload complaint photos to Supabase Storage bucket.
    """
    file_bytes = await file.read()
    # Generate unique file name
    file_ext = file.filename.split('.')[-1] if '.' in file.filename else 'jpg'
    unique_name = f"ticket_{int(datetime.datetime.utcnow().timestamp())}_{random.randint(1000,9999)}.{file_ext}"
    
    public_url = await upload_supabase_file(file_bytes, unique_name, file.content_type)
    return {"url": public_url}

class SubmitTicketRequest(BaseModel):
    serialNumber: str
    name: str
    phone: str
    address: str = ""
    subject: str = ""
    description: str = ""
    productCategory: str = ""
    photos: List[str] = []  # JSON array of photo URLs

@router.post("/submit-ticket")
async def submit_ticket(
    body: SubmitTicketRequest,
    db: Session = Depends(get_db)
):
    photo_list = body.photos or []

    # Get cloud data
    cloud_tickets = get_store_value(db, "tickets")
    cloud_customers = get_store_value(db, "customers")

    # Match or create customer in cloud DB
    existing_cust = next((c for c in cloud_customers if 
        c.get("phone", "").replace("-", "").replace(" ", "") == body.phone.replace("-", "").replace(" ", "") and
        c.get("name", "").lower().strip() == body.name.lower().strip()
    ), None)

    target_cust_id = ""
    if not existing_cust:
        target_cust_id = f"cust-{int(datetime.datetime.utcnow().timestamp())}"
        new_cust = {
            "id": target_cust_id,
            "name": body.name,
            "company": body.name,
            "email": f"{body.name.lower().replace(' ', '')}@example.com",
            "phone": body.phone,
            "address": body.address or "Address provided via main website",
            "balance": 0,
            "status": "Active"
        }
        cloud_customers.append(new_cust)
        # Save updated customers
        db.query(KeyValueStore).filter(KeyValueStore.key == "customers").update({"value": cloud_customers})
    else:
        target_cust_id = existing_cust.get("id")

    ticket_id = f"ext-{random.randint(100000, 999999)}"
    t_no = f"SRV-2026-{900 + len(cloud_tickets) + 1}"
    
    new_srv_ticket = {
        "id": ticket_id,
        "ticketNo": t_no,
        "customerId": target_cust_id,
        "type": "Repair",
        "subject": body.subject or f"Complaint: S/N {body.serialNumber}",
        "status": "Open",
        "priority": "High",
        "technicianId": "",
        "scheduledDate": datetime.datetime.utcnow().strftime("%Y-%m-%d"),
        "warrantyStatus": "Active",
        "amcStatus": "None",
        "serialNumber": body.serialNumber,
        "productCategory": body.productCategory,
        "visitReport": {
            "date": datetime.datetime.utcnow().strftime("%Y-%m-%d"),
            "workDone": body.description or f"Customer reported issue with serial number {body.serialNumber}.",
            "photoUrl": photo_list[0] if photo_list else None,
            "customerName": body.name
        }
    }

    cloud_tickets.append(new_srv_ticket)
    # Save updated tickets
    db.query(KeyValueStore).filter(KeyValueStore.key == "tickets").update({"value": cloud_tickets})
    db.commit()

    return {
        "success": True,
        "ticketId": ticket_id,
        "message": f"Complaint ticket {t_no} registered successfully in the ERP system."
    }

@router.get("/company-check")
def check_company(db: Session = Depends(get_db)):
    row = db.query(KeyValueStore).filter(KeyValueStore.key == "company").first()
    exists = False
    company_val = None
    admin_count = 0
    
    if row and row.value:
        exists = True
        try:
            company_val = row.value if isinstance(row.value, dict) else json.loads(row.value)
        except Exception:
            pass
            
    # Count administrators from KeyValueStore employees array
    emp_row = db.query(KeyValueStore).filter(KeyValueStore.key == "employees").first()
    if emp_row and emp_row.value:
        try:
            emps = emp_row.value if isinstance(emp_row.value, list) else json.loads(emp_row.value)
            admin_count = sum(1 for e in emps if e.get("role") == "Admin")
        except Exception:
            pass
            
    return {"exists": exists, "company": company_val, "admin_count": admin_count}

class EmailVerificationRequest(BaseModel):
    email: str
    name: Optional[str] = None
    code: str
    subject: Optional[str] = None

@router.post("/send-verification-email")
async def send_verification_email(req: EmailVerificationRequest):
    if not req.email or not req.code:
        raise HTTPException(status_code=400, detail="Email and code are required.")
    
    simulated = not settings.BREVO_API_KEY
    if simulated:
        print(f"[Email Simulator] Verification code for {req.email} ({req.name or 'User'}): {req.code}")
        return {
            "success": True,
            "simulated": True,
            "message": "No BREVO_API_KEY set. Simulated email logged.",
            "code": req.code
        }
    
    try:
        company_name = get_company_name_from_db()
        subject = req.subject or f"{company_name} - Workspace Verification Code"
        
        subtitle = "WORKSPACE SECURITY VERIFICATION"
        message_text = "Your secure workspace verification code is listed below. Please enter this code in the ERP interface to proceed with your action:"
        notice_text = "This is an automated security transmission. If you did not initiate this request, please ignore this message."
        
        html_content = get_premium_html_template(
            company_name=company_name,
            subtitle=subtitle,
            username=req.name or 'User',
            message_text=message_text,
            code=req.code,
            notice_text=notice_text
        )
        sent = await send_brevo_email(req.email, subject, html_content)
        if not sent:
            raise HTTPException(status_code=502, detail="Brevo transmission failed")
        
        return {"success": True, "simulated": False, "message": "Real email sent via Brevo successfully!"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")

class EmailNotificationRequest(BaseModel):
    email: str
    name: Optional[str] = None
    type: str
    role: Optional[str] = None
    companyName: Optional[str] = None

@router.post("/send-notification-email")
async def send_notification_email(req: EmailNotificationRequest):
    if not req.email or not req.type:
        raise HTTPException(status_code=400, detail="Email and type are required.")

    simulated = not settings.BREVO_API_KEY
    if simulated:
        print(f"[Email Simulator] Notification \"{req.type}\" for {req.email} ({req.name or 'User'})")
        return {
            "success": True,
            "simulated": True,
            "message": f"No BREVO_API_KEY set. Simulated {req.type} email logged."
        }

    try:
        company_name = req.companyName or get_company_name_from_db()
        username = req.name or "User"
        subject = ""
        html_content = ""

        if req.type == "welcome-admin":
            subject = f"Welcome to {company_name} — Your Workspace is Ready!"
            html_content = get_premium_welcome_admin_template(company_name, username)
        elif req.type == "welcome-employee":
            subject = f"Welcome to {company_name} — Account Activated!"
            html_content = get_premium_welcome_employee_template(company_name, username, req.role or "")
        elif req.type == "password-changed":
            subject = f"{company_name} — Password Changed Successfully"
            html_content = get_premium_password_changed_template(company_name, username)
        elif req.type == "email-verified":
            subject = f"{company_name} — Email Successfully Verified ✓"
            html_content = get_premium_email_verified_template(company_name, username, req.email)
        else:
            raise HTTPException(status_code=400, detail=f"Unknown email type: {req.type}")

        sent = await send_brevo_email(req.email, subject, html_content)
        if not sent:
            raise HTTPException(status_code=502, detail="Brevo transmission failed")

        return {"success": True, "simulated": False, "message": f"{req.type} email sent successfully!"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")
