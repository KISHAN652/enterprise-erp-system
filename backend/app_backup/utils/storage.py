import httpx
from app.config import settings
import logging

logger = logging.getLogger(__name__)

async def upload_supabase_file(file_bytes: bytes, file_name: str, content_type: str) -> str:
    """
    Uploads a file to Supabase Storage bucket and returns the public URL.
    """
    if not settings.SUPABASE_URL or not settings.SUPABASE_KEY:
        logger.warning("[Supabase Storage] Supabase URL or Key is missing. Simulating photo upload.")
        # Return a premium placeholder image from Unsplash
        return "https://images.unsplash.com/photo-1581092160607-ee22621dd758?q=80&w=600"

    # Supabase URL format: https://[project-id].supabase.co
    # Storage upload endpoint: /storage/v1/object/[bucket-name]/[file-name]
    clean_url = settings.SUPABASE_URL.rstrip('/')
    upload_url = f"{clean_url}/storage/v1/object/{settings.SUPABASE_BUCKET}/{file_name}"
    
    headers = {
        "apikey": settings.SUPABASE_KEY,
        "Authorization": f"Bearer {settings.SUPABASE_KEY}",
        "Content-Type": content_type
    }

    try:
        async with httpx.AsyncClient() as client:
            # Upload file bytes directly
            res = await client.post(upload_url, headers=headers, content=file_bytes, timeout=15.0)
            if res.status_code in [200, 201]:
                # Return the public access URL
                public_url = f"{clean_url}/storage/v1/object/public/{settings.SUPABASE_BUCKET}/{file_name}"
                logger.info(f"[Supabase Storage] File uploaded successfully: {public_url}")
                return public_url
            else:
                logger.error(f"[Supabase Storage] Upload failed: {res.status_code} - {res.text}")
                # Try getting public URL anyway (it might exist already)
                return f"{clean_url}/storage/v1/object/public/{settings.SUPABASE_BUCKET}/{file_name}"
    except Exception as e:
        logger.exception(f"[Supabase Storage] Exception uploading file: {e}")
        return "https://images.unsplash.com/photo-1581092160607-ee22621dd758?q=80&w=600"
