import os
from pydantic_settings import BaseSettings
from dotenv import load_dotenv

# Load .env from the backend directory (parent of config folder)
load_dotenv(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), '.env'))

class Settings(BaseSettings):
    DATABASE_URL: str = os.getenv("DATABASE_URL", "postgresql://postgres:postgres@localhost:5432/nexus_erp")
    JWT_SECRET_KEY: str = os.getenv("JWT_SECRET_KEY", "nexus_super_secret_jwt_key_2026_xyz")
    JWT_REFRESH_SECRET_KEY: str = os.getenv("JWT_REFRESH_SECRET_KEY", "nexus_super_secret_refresh_jwt_key_2026_xyz")
    
    BREVO_API_KEY: str = os.getenv("BREVO_API_KEY", "")
    BREVO_SENDER_NAME: str = os.getenv("BREVO_SENDER_NAME", "NEXUS-ERP")
    BREVO_SENDER_EMAIL: str = os.getenv("BREVO_SENDER_EMAIL", "nexuscore.support@gmail.com")
    
    # MinIO Private Object Storage Configurations
    MINIO_ENDPOINT: str = os.getenv("MINIO_ENDPOINT", "localhost:9000")
    MINIO_ACCESS_KEY: str = os.getenv("MINIO_ACCESS_KEY", "minioadmin")
    MINIO_SECRET_KEY: str = os.getenv("MINIO_SECRET_KEY", "minioadmin")
    MINIO_BUCKET: str = os.getenv("MINIO_BUCKET", "nexus-erp-storage")
    MINIO_SECURE: bool = os.getenv("MINIO_SECURE", "False").lower() in ("true", "1", "yes")
    
    # Backup Security Configurations
    BACKUP_ENCRYPTION_KEY: str = os.getenv("BACKUP_ENCRYPTION_KEY", "nexus_backup_secret_encryption_key_32chars==")

    class Config:
        case_sensitive = True

settings = Settings()

# Resolve relative SQLite path to absolute path in the backend directory
if settings.DATABASE_URL.startswith("sqlite:///./"):
    backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    db_name = settings.DATABASE_URL.replace("sqlite:///./", "")
    settings.DATABASE_URL = f"sqlite:///{os.path.join(backend_dir, db_name)}"
