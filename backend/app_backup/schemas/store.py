from pydantic import BaseModel
from typing import Any
from datetime import datetime

class KeyValueUpdate(BaseModel):
    key: str
    value: Any

class KeyValueResponse(BaseModel):
    key: str
    value: Any
    updated_at: datetime

    class Config:
        from_attributes = True
