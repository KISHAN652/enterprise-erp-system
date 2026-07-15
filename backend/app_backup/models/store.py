from sqlalchemy import Column, String, DateTime, JSON
from app.database import Base
import datetime

class KeyValueStore(Base):
    __tablename__ = "key_value_store"

    key = Column(String, primary_key=True, index=True)
    value = Column(JSON, nullable=False)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)
