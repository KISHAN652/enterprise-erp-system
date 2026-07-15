from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.store import KeyValueStore
from app.schemas.store import KeyValueUpdate, KeyValueResponse
from typing import List, Dict, Any
import datetime
import json

router = APIRouter(prefix="/api/admin", tags=["admin"])

@router.get("/load-all")
def load_all(db: Session = Depends(get_db)):
    rows = db.query(KeyValueStore).all()
    result = {}
    for r in rows:
        result[r.key] = r.value
    return result

@router.post("/save-doc")
def save_doc(payload: KeyValueUpdate, db: Session = Depends(get_db)):
    # Diagnostic file logging
    try:
        import os
        log_path = "save_doc_log.txt"
        with open(log_path, "a") as log_file:
            log_file.write(f"{datetime.datetime.utcnow().isoformat()} - Key: {payload.key}, Value: {json.dumps(payload.value)[:300]}\n")
    except Exception as log_err:
        print("Failed to write diagnostic log:", log_err)

    # Use explicit update query to force SQLAlchemy/PostgreSQL to commit JSON changes
    updated_count = db.query(KeyValueStore).filter(KeyValueStore.key == payload.key).update(
        {"value": payload.value, "updated_at": datetime.datetime.utcnow()}
    )
    if updated_count == 0:
        row = KeyValueStore(key=payload.key, value=payload.value)
        db.add(row)
    
    db.commit()
    return {"success": True, "key": payload.key}

@router.post("/clear-all")
def clear_all(db: Session = Depends(get_db)):
    """
    Deletes all custom ERP company data records in KeyValueStore.
    Allows creating a fresh company profile from scratch.
    """
    db.query(KeyValueStore).delete()
    db.commit()
    return {"success": True, "message": "All database documents and dummy records have been successfully purged."}
