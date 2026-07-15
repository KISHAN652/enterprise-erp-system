from sqlalchemy.orm import Session
from repositories.key_value import KeyValueRepository
from schemas.store import KeyValueUpdate
import datetime
import json

class AdminController:
    @staticmethod
    def load_all(db: Session):
        return KeyValueRepository.get_all(db)

    @staticmethod
    async def save_doc(payload: KeyValueUpdate, db: Session):
        # Diagnostic file logging
        try:
            log_path = "save_doc_log.txt"
            with open(log_path, "a") as log_file:
                log_file.write(f"{datetime.datetime.utcnow().isoformat()} - Key: {payload.key}, Value: {json.dumps(payload.value)[:300]}\n")
        except Exception as log_err:
            print("Failed to write diagnostic log:", log_err)

        # Review & Collection Email Triggering
        if payload.key == "tickets" and isinstance(payload.value, list):
            try:
                # 1. Load previous tickets to detect new completions
                old_tickets = KeyValueRepository.get_by_key(db, "tickets") or []
                old_status_map = {t.get("id"): t.get("status") for t in old_tickets if isinstance(t, dict)}

                # 2. Load customers for detail enrichment
                customers = KeyValueRepository.get_by_key(db, "customers") or []

                for ticket in payload.value:
                    if isinstance(ticket, dict) and ticket.get("status") == "Completed":
                        ticket_id = ticket.get("id")
                        old_status = old_status_map.get(ticket_id)
                        
                        if old_status != "Completed":
                            # Ticket was just completed!
                            cust_id = ticket.get("customerId")
                            customer = next((c for c in customers if c.get("id") == cust_id), None)
                            
                            if customer:
                                to_email = customer.get("email", "").strip()
                                cust_name = customer.get("name", "Customer")
                                ticket_no = ticket.get("ticketNo", "SRV-TICKET")
                                
                                # Find product name
                                product_name = ticket.get("productCategory") or "Product Unit"
                                
                                if to_email:
                                    from utils.email import send_onfield_review_email, send_inhouse_collection_review_email
                                    ticket_type = ticket.get("type")
                                    
                                    if ticket_type == "On Field Service":
                                        print(f"[Email Trigger] Sending On-Field review email to {to_email} for ticket {ticket_no}")
                                        await send_onfield_review_email(
                                            to_email=to_email,
                                            customer_name=cust_name,
                                            ticket_no=ticket_no,
                                            product_name=product_name
                                        )
                                    elif ticket_type == "In-House Service":
                                        print(f"[Email Trigger] Sending In-House collection & review email to {to_email} for ticket {ticket_no}")
                                        await send_inhouse_collection_review_email(
                                            to_email=to_email,
                                            customer_name=cust_name,
                                            ticket_no=ticket_no,
                                            product_name=product_name
                                        )
            except Exception as email_err:
                print("Failed to evaluate and send review emails:", email_err)

        KeyValueRepository.save(db, payload.key, payload.value)
        return {"success": True, "key": payload.key}

    @staticmethod
    def clear_all(db: Session):
        KeyValueRepository.delete_all(db)
        return {"success": True, "message": "All database documents and dummy records have been successfully purged."}
