from sqlalchemy.orm import Session
from models.store import KeyValueStore
import datetime
from typing import Dict, Any, List

class KeyValueRepository:
    @staticmethod
    def get_all(db: Session) -> Dict[str, Any]:
        rows = db.query(KeyValueStore).all()
        return {r.key: r.value for r in rows}

    @staticmethod
    def get_by_key(db: Session, key: str) -> Any:
        row = db.query(KeyValueStore).filter(KeyValueStore.key == key).first()
        return row.value if row else None

    @staticmethod
    def save(db: Session, key: str, value: Any) -> bool:
        # Use explicit update query to force SQLAlchemy/PostgreSQL to commit JSON changes
        updated_count = db.query(KeyValueStore).filter(KeyValueStore.key == key).update(
            {"value": value, "updated_at": datetime.datetime.utcnow()}
        )
        if updated_count == 0:
            row = KeyValueStore(key=key, value=value)
            db.add(row)
        db.commit()
        return True

    @staticmethod
    def delete_all(db: Session) -> bool:
        db.query(KeyValueStore).delete()
        db.commit()
        return True
