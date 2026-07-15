from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.routes import auth, public, admin
import uvicorn

app = FastAPI(
    title="Nexus ERP API Server",
    description="Owned FastAPI backend for Nexus ERP Management System",
    version="1.0.0"
)

# Configure CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Restrict this in production to Vite's URL
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routers
app.include_router(auth.router)
app.include_router(public.router)
app.include_router(admin.router)

@app.get("/")
def read_root():
    return {"status": "running", "service": "Nexus ERP API Server", "version": "1.0.0"}

if __name__ == "__main__":
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)
