from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from database import get_db
from schemas.auth import UserRegister, UserLogin, TokenResponse, TokenRefresh, OTPVerify, UserResponse, UserResetPassword
from controllers.auth_controller import AuthController

router = APIRouter(prefix="/api/auth", tags=["auth"])

@router.post("/register", response_model=UserResponse)
def register_user(user_in: UserRegister, db: Session = Depends(get_db)):
    return AuthController.register(user_in, db)

@router.post("/login", response_model=TokenResponse)
async def login_user(login_in: UserLogin, db: Session = Depends(get_db)):
    return await AuthController.login(login_in, db)

@router.post("/send-otp")
async def send_otp(email: str, db: Session = Depends(get_db)):
    return await AuthController.send_otp(email, db)

@router.post("/verify-otp", response_model=TokenResponse)
def verify_otp(otp_in: OTPVerify, db: Session = Depends(get_db)):
    return AuthController.verify_otp(otp_in, db)

@router.post("/refresh", response_model=TokenResponse)
def refresh_token(refresh_in: TokenRefresh, db: Session = Depends(get_db)):
    return AuthController.refresh(refresh_in, db)

@router.post("/reset-password")
def reset_password(reset_in: UserResetPassword, db: Session = Depends(get_db)):
    return AuthController.reset_password(reset_in, db)
