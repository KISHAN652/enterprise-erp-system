# Nexus ERP Disaster Recovery Guide

This document details the recovery procedure in the event of a VPS server failure or complete data loss.

---

## Prerequisites
1. Fresh Ubuntu LTS server instance.
2. Installed and running PostgreSQL instance.
3. Installed and running MinIO server instance.
4. Python 3 environment with `minio` and `cryptography` libraries installed.
5. The `BACKUP_ENCRYPTION_KEY` matching the key used to encrypt the backup.

---

## Step 1: Prepare the Decryption Script
Create a temporary script `restore.py` on the target VPS:

```python
import os
import sys
import zipfile
import hashlib
import base64
from cryptography.fernet import Fernet

def get_fernet_key(raw_key: str) -> bytes:
    key_hash = hashlib.sha256(raw_key.encode("utf-8")).digest()
    return base64.urlsafe_b64encode(key_hash)

def decrypt_backup(enc_path: str, output_zip: str, raw_key: str):
    fernet_key = get_fernet_key(raw_key)
    fernet = Fernet(fernet_key)
    
    print(f"Reading encrypted backup from {enc_path}...")
    with open(enc_path, "rb") as f:
        enc_bytes = f.read()
        
    print("Decrypting using AES-256 key...")
    decrypted_bytes = fernet.decrypt(enc_bytes)
    
    with open(output_zip, "wb") as f:
        f.write(decrypted_bytes)
    print(f"Decrypted zip written to {output_zip}")

if __name__ == "__main__":
    if len(sys.argv) < 4:
        print("Usage: python restore.py [path_to_enc] [path_to_zip] [encryption_key]")
        sys.exit(1)
    decrypt_backup(sys.argv[1], sys.argv[2], sys.argv[3])
```

Execute this script to decrypt the backup file:
```bash
python restore.py backup_YYYY_MM_DD.enc restored_backup.zip "your-backup-encryption-key"
```

Extract the zip:
```bash
unzip restored_backup.zip -d staging_restore/
```

---

## Step 2: Restore PostgreSQL Database

If using PostgreSQL, import the database dump file (`db_dump.sql`):
```bash
# Re-create the database
dropdb -h localhost -U postgres nexus_erp
createdb -h localhost -U postgres nexus_erp

# Import schema and data
psql -h localhost -U postgres -d nexus_erp -f staging_restore/db_dump.sql
```

If using SQLite (local development mode), copy the sqlite file back:
```bash
cp staging_restore/database.sqlite3 backend/nexus_erp.db
```

---

## Step 3: Restore MinIO Object Storage
Run the following script to re-upload all objects back into MinIO:

```python
import os
from minio import Minio

MINIO_ENDPOINT = "localhost:9000"
MINIO_ACCESS_KEY = "minioadmin"
MINIO_SECRET_KEY = "minioadmin"
MINIO_BUCKET = "nexus-erp-storage"

client = Minio(
    MINIO_ENDPOINT,
    access_key=MINIO_ACCESS_KEY,
    secret_key=MINIO_SECRET_KEY,
    secure=False
)

if not client.bucket_exists(MINIO_BUCKET):
    client.make_bucket(MINIO_BUCKET)

restore_dir = "staging_restore/minio_objects"
if os.path.exists(restore_dir):
    for root, _, files in os.walk(restore_dir):
        for file in files:
            file_path = os.path.join(root, file)
            # Reconstruct the object name path
            object_name = os.path.relpath(file_path, restore_dir).replace("\\", "/")
            
            # Re-upload
            client.fput_object(MINIO_BUCKET, object_name, file_path)
            print(f"Restored object: {object_name}")
```

---

## Step 4: Verification
1. Start the FastAPI backend:
   ```bash
   python backend/main.py
   ```
2. Navigate to settings inside the ERP system and verify that all tables (Products, Customers, Invoices) load correctly.
