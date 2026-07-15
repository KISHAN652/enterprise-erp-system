from pydantic import BaseModel, EmailStr
from typing import Optional, List

class UserRegister(BaseModel):
    username: str
    email: EmailStr
    password: str
    role: Optional[str] = "Employee"
    phone: Optional[str] = None

class UserLogin(BaseModel):
    email_or_username: str
    password: str

class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    role: str
    username: str
    email: str

class TokenRefresh(BaseModel):
    refresh_token: str

class OTPVerify(BaseModel):
    email: str
    otp: str

class UserResponse(BaseModel):
    id: int
    username: str
    email: EmailStr
    role: str
    status: str
    email_verified: bool

    class Config:
        from_attributes = True

class UserResetPassword(BaseModel):
    email: EmailStr
    new_password: str

