from sqlalchemy.orm import Session
from fastapi import UploadFile, HTTPException
from fastapi.responses import StreamingResponse
from repositories.key_value import KeyValueRepository
from services.erp_service import ERPService
from storage import storage_service
import datetime
import random
import json

class PublicController:
    @staticmethod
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

    @staticmethod
    def verify_serial_number(serial_number: str, category: str, db: Session):
        clean_serial = serial_number.strip().lower()
        cat_query = category.strip().lower()

        # Check if there is an active ticket for this serial number
        cloud_tickets = KeyValueRepository.get_by_key(db, "tickets") or []
        active_tickets = [
            t for t in cloud_tickets
            if str(t.get("serialNumber", "")).strip().lower() == clean_serial
            and t.get("status") not in ["Completed", "Closed"]
        ]
        if active_tickets:
            ticket_no = active_tickets[0].get("ticketNo", "SRV-TICKET")
            return {
                "valid": False,
                "customerInfo": None,
                "message": f"An active service ticket (#{ticket_no}) is already pending for this product unit. You cannot log a new complaint until it is completed/resolved."
            }

        # Load customers, products, and invoices from KeyValueStore using Repository
        cloud_customers = KeyValueRepository.get_by_key(db, "customers") or []
        cloud_products = KeyValueRepository.get_by_key(db, "products") or []
        cloud_invoices = KeyValueRepository.get_by_key(db, "invoices") or []

        # 1. Collect all valid serial numbers from products and invoices
        temp_serials = set()
        temp_map = {}

        def add_to_map(serial: str, cust_info: dict):
            if serial not in temp_map:
                temp_map[serial] = []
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
                customer_info = next((info for info in matches_arr if PublicController.is_category_match(cat_query, info.get("category", ""))), None)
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

    @staticmethod
    async def upload_complaint_photo(file: UploadFile):
        file_bytes = await file.read()
        file_ext = file.filename.split('.')[-1] if '.' in file.filename else 'jpg'
        unique_name = f"ticket_{int(datetime.datetime.utcnow().timestamp())}_{random.randint(1000,9999)}.{file_ext}"
        
        try:
            await storage_service.upload_file(
                file_bytes=file_bytes,
                object_name=unique_name,
                content_type=file.content_type
            )
            return {"url": f"/api/public/files/{unique_name}"}
        except Exception as e:
            raise HTTPException(status_code=400, detail=str(e))

    @staticmethod
    async def submit_ticket(body_data: dict, db: Session):
        serial_number = str(body_data.get("serialNumber", "")).strip().lower()
        if serial_number:
            cloud_tickets = KeyValueRepository.get_by_key(db, "tickets") or []
            active_tickets = [
                t for t in cloud_tickets
                if str(t.get("serialNumber", "")).strip().lower() == serial_number
                and t.get("status") not in ["Completed", "Closed"]
            ]
            if active_tickets:
                ticket_no = active_tickets[0].get("ticketNo", "SRV-TICKET")
                raise HTTPException(status_code=400, detail=f"An active service ticket (#{ticket_no}) is already pending for this product unit. You cannot log a new complaint until it is completed/resolved.")
        try:
            res = await ERPService.submit_complaint_ticket(db, body_data)
            return res
        except Exception as e:
            raise HTTPException(status_code=400, detail=str(e))

    @staticmethod
    def get_file(object_name: str):
        try:
            response = storage_service.get_file(object_name)
            content_type = response.headers.get("content-type", "application/octet-stream")
            return StreamingResponse(response, media_type=content_type)
        except Exception as e:
            raise HTTPException(status_code=404, detail="File not found.")
