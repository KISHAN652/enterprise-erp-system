from minio import Minio
from config import settings
import io
import logging

logger = logging.getLogger(__name__)

class MinioStorageService:
    def __init__(self):
        # Resolve endpoint (remove http:// or https:// if present in MINIO_ENDPOINT)
        endpoint = settings.MINIO_ENDPOINT.replace("http://", "").replace("https://", "")
        self.bucket_name = settings.MINIO_BUCKET
        
        try:
            self.client = Minio(
                endpoint,
                access_key=settings.MINIO_ACCESS_KEY,
                secret_key=settings.MINIO_SECRET_KEY,
                secure=settings.MINIO_SECURE
            )
            self._ensure_bucket_exists()
        except Exception as e:
            logger.error(f"[MinIO Storage] Failed to initialize Minio client: {e}")
            self.client = None

    def _ensure_bucket_exists(self):
        if self.client:
            try:
                if not self.client.bucket_exists(self.bucket_name):
                    self.client.make_bucket(self.bucket_name)
                    logger.info(f"[MinIO Storage] Bucket '{self.bucket_name}' created successfully.")
                else:
                    logger.info(f"[MinIO Storage] Bucket '{self.bucket_name}' already exists.")
            except Exception as e:
                logger.error(f"[MinIO Storage] Error ensuring bucket exists: {e}")

    async def upload_file(self, file_bytes: bytes, object_name: str, content_type: str) -> str:
        """
        Uploads a file to MinIO private bucket.
        Returns the object name path if successful, otherwise raises Exception.
        """
        if not self.client:
            raise Exception("MinIO client is not initialized.")
        
        # Validate allowed MIME types and max size (10MB default)
        max_size = int(os.getenv("UPLOAD_MAX_SIZE", 10 * 1024 * 1024))
        if len(file_bytes) > max_size:
            raise Exception(f"File size exceeds limit of {max_size / (1024*1024)}MB")
            
        allowed_types = ["image/jpeg", "image/png", "image/gif", "application/pdf"]
        if content_type not in allowed_types:
            raise Exception(f"MIME type '{content_type}' is not allowed. Only JPEG, PNG, GIF and PDF files are accepted.")

        try:
            data_stream = io.BytesIO(file_bytes)
            self.client.put_object(
                self.bucket_name,
                object_name,
                data_stream,
                length=len(file_bytes),
                content_type=content_type
            )
            logger.info(f"[MinIO Storage] Uploaded object '{object_name}' to bucket '{self.bucket_name}'.")
            return object_name
        except Exception as e:
            logger.error(f"[MinIO Storage] Upload failed for '{object_name}': {e}")
            raise e

    def get_file(self, object_name: str):
        """
        Gets an object's stream from MinIO bucket.
        """
        if not self.client:
            raise Exception("MinIO client is not initialized.")
        try:
            response = self.client.get_object(self.bucket_name, object_name)
            return response
        except Exception as e:
            logger.error(f"[MinIO Storage] Failed to fetch object '{object_name}': {e}")
            raise e

import os
storage_service = MinioStorageService()
