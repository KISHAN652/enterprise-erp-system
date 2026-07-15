from sqlalchemy import Column, Integer, String, DateTime
from app.database import Base
import datetime

class AuditLogDb(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)
    user = Column(String, nullable=False)
    role = Column(String, nullable=False)
    action = Column(String, nullable=False)
    module = Column(String, nullable=False)
    ip_address = Column(String, nullable=True)
    status = Column(String, default="Success")
