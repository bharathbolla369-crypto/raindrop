# Installation & Cloud Deployment Guide

## 1. Local Development Setup

### Backend (FastAPI)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```
API runs at `http://localhost:8000` (Swagger UI at `http://localhost:8000/docs`).

### Frontend (React + TypeScript + Vite)
```powershell
cd frontend
copy .env.example .env
npm install
npm run dev
```
Frontend runs at `http://localhost:5173`.

### Demo Credentials (Pre-seeded on First Startup)
- **Administrator:** `admin@raindrop.edu` / `Admin@123`
- **Faculty:** `faculty@raindrop.edu` / `Faculty@123`
- **Student:** `student@raindrop.edu` / `Student@123`

---

## 2. Database Setup (Supabase PostgreSQL)
RainDrop runs out of the box with local SQLite (`raindrop.db`). To enable Supabase persistence:
1. Create a Supabase project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** and run `database/supabase_schema.sql` to create all tables, constraints, indexes, and Row-Level Security (RLS) policies.
3. Set `SUPABASE_URL` and `SUPABASE_SERVICE_KEY` in `backend/.env` (and `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` in `frontend/.env`).

---

## 3. Production Deployment

### Backend on Render
1. Push repository to GitHub.
2. Create a new **Web Service** on Render pointing to `backend/`.
3. **Build Command:** `pip install -r requirements.txt`
4. **Start Command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
5. Configure environment variables:
   - `JWT_SECRET` (32+ random characters)
   - `IOT_API_KEY` (strong device secret)
   - `CORS_ORIGINS=https://your-vercel-app.vercel.app`
   - `SUPABASE_URL` and `SUPABASE_SERVICE_KEY` (recommended for persistent cloud storage)

### Frontend on Vercel
1. Import repository in Vercel and set **Root Directory** to `frontend`.
2. **Framework Preset:** Vite
3. **Build Command:** `npm run build`
4. **Output Directory:** `dist`
5. Set environment variable:
   - `VITE_API_URL=https://your-render-backend.onrender.com`
