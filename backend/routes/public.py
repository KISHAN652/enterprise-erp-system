from fastapi import APIRouter, Depends, Query, UploadFile, File
from sqlalchemy.orm import Session
from database import get_db
from controllers.public_controller import PublicController
from typing import List

router = APIRouter(prefix="/api/public", tags=["public"])

@router.get("/verify-serial-number")
def verify_serial_number(
    serialNumber: str = Query(..., description="Serial number or MFG NO"),
    category: str = Query("", description="Selected product category"),
    db: Session = Depends(get_db)
):
    return PublicController.verify_serial_number(serialNumber, category, db)

@router.post("/upload-complaint-photo")
async def upload_complaint_photo(file: UploadFile = File(...)):
    return await PublicController.upload_complaint_photo(file)

@router.post("/submit-ticket")
async def submit_ticket(
    body_data: dict,  # Receive raw dict to pass to service
    db: Session = Depends(get_db)
):
    return await PublicController.submit_ticket(body_data, db)

@router.get("/files/{object_name}")
def get_file(object_name: str):
    return PublicController.get_file(object_name)
