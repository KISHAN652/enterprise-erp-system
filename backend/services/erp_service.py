import base64
import uuid
import datetime
import random
from sqlalchemy.orm import Session
from repositories.key_value import KeyValueRepository
from storage import storage_service

class ERPService:
    @staticmethod
    async def process_base64_photo(photo_data: str) -> str:
        """
        Parses a base64 Data URL (e.g. data:image/jpeg;base64,...) 
        or raw base64 string, decodes it, uploads it to MinIO,
        and returns the internal FastAPI proxy URL to download it privately.
        If photo_data is already a URL or does not look like base64, returns it as is.
        """
        if not photo_data:
            return ""
        
        # Check if it is a base64 data URL
        if photo_data.startswith("data:image/") and ";base64," in photo_data:
            try:
                header, base64_str = photo_data.split(";base64,", 1)
                mime_type = header.replace("data:", "")
                file_ext = mime_type.split("/")[-1] if "/" in mime_type else "jpg"
                file_bytes = base64.b64decode(base64_str)
                
                # Generate a unique object name
                object_name = f"ticket_img_{uuid.uuid4().hex}.{file_ext}"
                
                # Upload to MinIO
                uploaded_object = await storage_service.upload_file(
                    file_bytes=file_bytes,
                    object_name=object_name,
                    content_type=mime_type
                )
                
                # Return the local private file download URL endpoint
                return f"/api/public/files/{uploaded_object}"
            except Exception as e:
                # Log error and fallback
                print(f"[ERPService] Failed to process base64 photo: {e}")
                return "https://images.unsplash.com/photo-1581092160607-ee22621dd758?q=80&w=600"
        
        return photo_data

    @staticmethod
    async def submit_complaint_ticket(db: Session, body_data: dict) -> dict:
        # Load cloud data
        cloud_tickets = KeyValueRepository.get_by_key(db, "tickets") or []
        cloud_customers = KeyValueRepository.get_by_key(db, "customers") or []

        # Extract parameters
        serial_number = body_data.get("serialNumber", "").strip()
        name = body_data.get("name", "").strip()
        phone = body_data.get("phone", "").strip()
        email = body_data.get("email", "").strip()
        address = body_data.get("address", "").strip()
        subject = body_data.get("subject", "").strip()
        description = body_data.get("description", "").strip()
        product_category = body_data.get("productCategory", "").strip()
        photos = body_data.get("photos", [])

        # Process photo list (decode any base64 images and upload to MinIO)
        processed_photos = []
        for photo in photos:
            if photo:
                minio_url = await ERPService.process_base64_photo(photo)
                processed_photos.append(minio_url)

        # Match or create customer
        existing_cust = next((c for c in cloud_customers if 
            c.get("phone", "").replace("-", "").replace(" ", "") == phone.replace("-", "").replace(" ", "") and
            c.get("name", "").lower().strip() == name.lower().strip()
        ), None)

        target_cust_id = ""
        if not existing_cust:
            target_cust_id = f"cust-{int(datetime.datetime.utcnow().timestamp())}"
            new_cust = {
                "id": target_cust_id,
                "name": name,
                "company": name,
                "email": email or f"{name.lower().replace(' ', '')}@example.com",
                "phone": phone,
                "address": address or "Address provided via main website",
                "balance": 0,
                "status": "Active"
            }
            cloud_customers.append(new_cust)
            KeyValueRepository.save(db, "customers", cloud_customers)
        else:
            target_cust_id = existing_cust.get("id")

        ticket_id = f"ext-{random.randint(100000, 999999)}"
        t_no = f"SRV-2026-{900 + len(cloud_tickets) + 1}"

        new_srv_ticket = {
            "id": ticket_id,
            "ticketNo": t_no,
            "customerId": target_cust_id,
            "type": "On Field Service",
            "subject": subject or f"Complaint: S/N {serial_number}",
            "status": "Open",
            "priority": "High",
            "technicianId": "",
            "scheduledDate": datetime.datetime.utcnow().strftime("%Y-%m-%d"),
            "warrantyStatus": "Active",
            "amcStatus": "None",
            "serialNumber": serial_number,
            "productCategory": product_category,
            "customerDescription": description,
            "visitReport": {
                "date": datetime.datetime.utcnow().strftime("%Y-%m-%d"),
                "workDone": description or f"Customer reported issue with serial number {serial_number}.",
                "photoUrl": processed_photos[0] if processed_photos else None,
                "customerName": name
            }
        }

        cloud_tickets.append(new_srv_ticket)
        KeyValueRepository.save(db, "tickets", cloud_tickets)

        return {
            "success": True,
            "ticketId": ticket_id,
            "message": f"Complaint ticket {t_no} registered successfully in the ERP system."
        }
