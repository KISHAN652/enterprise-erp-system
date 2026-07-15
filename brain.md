# Nexus ERP — Project Brain & Architecture Guide

This document serves as the central source of truth for developers, AI agents (e.g., Gemini / Google AI Studio), and system administrators working on **Nexus ERP**. It outlines the technology stack, data flow, environment setup, and detailed instructions for development vs. production environments.

---

## 1. Project Overview & Architecture
**Nexus ERP** is a private, self-hosted, enterprise-grade Enterprise Resource Planning (ERP) platform designed for full ownership of corporate data. It includes modules for:
* **Inventory Management**: Product catalog, stock tracking, and batch controls.
* **Sales & Invoices**: Creating and maintaining client accounts, invoices, quotations, and balances.
* **Service Complaints & Tickets**: Dispatching service technicians, tracking job status, on-field visit sign-offs, and site photo uploads.
* **Notifications**: Automated transactional emails (e.g., OTPs, review links, invoice details) sent via Brevo (Sendinblue) API.

### Storage Architecture (Key-Value Store Pattern)
Unlike standard relational mapping, Nexus ERP stores its principal datasets (`tickets`, `customers`, `products`, `invoices`, `employees`, etc.) using a **Document-store / Key-Value pattern** on top of SQL.
* **Database**: PostgreSQL (Production) or SQLite (Development).
* **Table Schema**: A single table called `key_value_store` maps a string `key` to a JSON `value` column.
* **Benefit**: Allows complete flexibility in data structure and document tracking without requiring complex database schema migrations for new JSON properties.

---

## 2. Technical Stack
* **Frontend**: React (v19) + TypeScript + Vite. Styling is implemented using Tailwind CSS and Vanilla CSS.
* **Backend**: Python + FastAPI + Uvicorn + SQLAlchemy.
* **Private Object Storage**: MinIO (self-hosted S3-compatible server on VPS) replacing public cloud storage (Supabase, Firebase, AWS S3).
* **Emails**: Brevo REST API Integration.

---

## 3. Phase 1 & Phase 2 Requirements (Recall)

### Phase 1: Storage Private Ownership & Clean Architecture
1. **Decouple Cloud Dependencies**: Remove Supabase, Firebase, Cloudinary, AWS S3, or any external hosted services.
2. **MinIO Object Storage**: Integrate self-hosted MinIO private object storage for all uploaded files (site photos, customer signatures, company logos, product catalogs, QR codes).
3. **Clean Architecture Refactoring**: Restructure the Python backend by separating logic into:
   - **Routes**: API endpoints registrations.
   - **Controllers**: Thin orchestration handlers.
   - **Services**: Business logic.
   - **Repositories**: Database interactions.
   - **Storage Services**: MinIO client helpers.

### Phase 2: Enterprise Production Infrastructure & Security
1. **Private VPS Deployment**: Configure backend (FastAPI/Gunicorn/Uvicorn), database (PostgreSQL), and storage (MinIO) on a single Ubuntu LTS VPS. None of the databases or storage ports should be publicly exposed; they are accessed privately by the backend.
2. **Encrypted Backup System**: Implement automated daily backups:
   - Export PostgreSQL DB dump (`db_dump.sql`).
   - Backup MinIO bucket object directories.
   - Archive them together and encrypt using AES-256 (Fernet) via `BACKUP_ENCRYPTION_KEY`.
   - Copy the encrypted `.enc` archive to safe local storage (Office computer/SSD).
3. **Disaster Recovery**: Details the restore steps (decryption of `.enc`, database import, and MinIO object restore).

---

## 4. Development vs. Production (Google AI Studio Note)

### How They Run:
* **Development (Dev Server)**: 
  - Frontend runs on Vite Dev Server (usually `http://localhost:5173`).
  - Backend runs on FastAPI (usually `http://127.0.0.1:8000`).
  - To avoid CORS issues and simplify coding, **Vite Proxy** is configured in `vite.config.ts`: any frontend call to `/api/*` is proxied to the backend at `http://127.0.0.1:8000`.
  - In Google AI Studio/Gemini single-port sandbox environments, a Node.js Express server (`server.ts` in frontend) can act as an API mock or fallback runner.
* **Production**:
  - Frontend is built into static optimized HTML/JS/CSS assets (`npm run build`).
  - These assets are served directly by Nginx on port 80/443.
  - The Python backend runs under Gunicorn/Uvicorn on port 8000.
  - Nginx handles proxying `/api` requests directly to the Python backend.

### Critical Rule for Reverting Dev Changes:
> [!IMPORTANT]
> **Never hardcode absolute backend URLs** (e.g., `http://localhost:8000/api/...`) inside the frontend React components. Always use relative URLs (e.g., `/api/...`).
> 
> * **Why**: When moving the code from local development to production, **no source code changes** should be required. The frontend calls `/api`, and Nginx handles the routing seamlessly.
> * **If custom API endpoints are needed**: Define them in the `.env` file as `VITE_API_BASE_URL` and access them in React via `import.meta.env.VITE_API_BASE_URL`. This allows switching environments by changing a single variable without modifying code files.
