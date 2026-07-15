from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from database import get_db
from schemas.store import KeyValueUpdate
from controllers.admin_controller import AdminController

router = APIRouter(prefix="/api/admin", tags=["admin"])

@router.get("/load-all")
def load_all(db: Session = Depends(get_db)):
    return AdminController.load_all(db)

@router.post("/save-doc")
async def save_doc(payload: KeyValueUpdate, db: Session = Depends(get_db)):
    return await AdminController.save_doc(payload, db)

@router.post("/clear-all")
def clear_all(db: Session = Depends(get_db)):
    return AdminController.clear_all(db)
