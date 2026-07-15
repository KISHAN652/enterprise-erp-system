from sqlalchemy.orm import Session
from fastapi import HTTPException, status
from models.auth import User
from schemas.auth import UserRegister, UserLogin, TokenRefresh, OTPVerify, UserResetPassword
from security import hash_password, verify_password, create_access_token, create_refresh_token, decode_refresh_token
from utils.email import send_otp_email
import random
import datetime

class AuthController:
    @staticmethod
    def register(user_in: UserRegister, db: Session):
        # Check if user already exists
        existing_user = db.query(User).filter((User.username == user_in.username) | (User.email == user_in.email)).first()
        if existing_user:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Username or email already registered."
            )
        
        # Enforce Admin role for the very first user registered in the system
        is_first_user = db.query(User).count() == 0
        final_role = "Admin" if is_first_user else (user_in.role or "Employee")
        
        new_user = User(
            username=user_in.username,
            email=user_in.email,
            hashed_password=hash_password(user_in.password),
            role=final_role,
            phone=user_in.phone,
            email_verified=True # Automatically verify email in development/local mode
        )
        db.add(new_user)
        db.commit()
        db.refresh(new_user)
        return new_user

    @staticmethod
    async def login(login_in: UserLogin, db: Session):
        # Find user by username or email
        user = db.query(User).filter(
            (User.username == login_in.email_or_username) | 
            (User.email == login_in.email_or_username)
        ).first()
        
        if not user or not verify_password(login_in.password, user.hashed_password):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Incorrect username/email or password."
            )
        
        if user.status != "Active":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="User account is inactive. Please contact your administrator."
            )
        
        # Generate tokens directly for login
        access_token = create_access_token({"sub": user.username, "role": user.role})
        refresh_token = create_refresh_token({"sub": user.username})
        
        user.refresh_token = refresh_token
        db.commit()
        
        return {
            "access_token": access_token,
            "refresh_token": refresh_token,
            "role": user.role,
            "username": user.username,
            "email": user.email
        }

    @staticmethod
    async def send_otp(email: str, db: Session):
        user = db.query(User).filter(User.email == email).first()
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found."
            )
        
        otp = f"{random.randint(100000, 999999)}"
        user.otp_code = otp
        user.otp_expiry = datetime.datetime.utcnow() + datetime.timedelta(minutes=10)
        db.commit()

        email_sent = await send_otp_email(user.email, user.username, otp)
        
        response_data = {
            "message": "OTP verification code sent.",
            "email": user.email
        }
        if not email_sent:
            response_data["otp_fallback"] = otp
            print(f"[DEVELOPMENT FALLBACK] Generated OTP: {otp} for user {user.username}")
            
        return response_data

    @staticmethod
    def verify_otp(otp_in: OTPVerify, db: Session):
        user = db.query(User).filter(User.email == otp_in.email).first()
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found."
            )
        
        # Validate OTP code and expiry
        if not user.otp_code or user.otp_code != otp_in.otp:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid verification code (OTP)."
            )
        
        if not user.otp_expiry or user.otp_expiry < datetime.datetime.utcnow():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Verification code has expired. Please log in again."
            )
        
        # Clear OTP
        user.otp_code = None
        user.otp_expiry = None
        
        # Generate tokens
        access_token = create_access_token({"sub": user.username, "role": user.role})
        refresh_token = create_refresh_token({"sub": user.username})
        
        user.refresh_token = refresh_token
        db.commit()
        
        return {
            "access_token": access_token,
            "refresh_token": refresh_token,
            "role": user.role,
            "username": user.username,
            "email": user.email
        }

    @staticmethod
    def refresh(refresh_in: TokenRefresh, db: Session):
        payload = decode_refresh_token(refresh_in.refresh_token)
        if not payload or "sub" not in payload:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid refresh token."
            )
        
        user = db.query(User).filter(User.username == payload["sub"]).first()
        if not user or user.refresh_token != refresh_in.refresh_token:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Refresh token expired or revoked."
            )
            
        # Generate new access token
        new_access_token = create_access_token({"sub": user.username, "role": user.role})
        return {
            "access_token": new_access_token,
            "refresh_token": user.refresh_token,
            "role": user.role,
            "username": user.username,
            "email": user.email
        }

    @staticmethod
    def reset_password(reset_in: UserResetPassword, db: Session):
        user = db.query(User).filter(User.email == reset_in.email).first()
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found with this email."
            )
        user.hashed_password = hash_password(reset_in.new_password)
        user.otp_code = None
        user.otp_expiry = None
        user.refresh_token = None
        db.commit()
        return {"success": True, "message": "Password updated successfully."}
