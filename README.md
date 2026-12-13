# ScamSense AI — Detect. Explain. Protect.

An AI-powered scam detection, threat intelligence, and cybersecurity awareness platform for evaluating suspicious URLs, messages (SMS/social), emails, phone numbers, and QR code images.

---

## ✨ Key Features

- **Home Security Dashboard (`HomeDashboard`)**: Quick-scan bar for URLs, SMS/Messages, Emails, and Phone Numbers, one-click sample threat tests, active threat previews, and a live risk gauge for recent scans.
- **Multi-Vector Scan Workspace (`ScanWorkspace`)**:
  - Analyzes **URLs**, **Text / SMS**, **Emails** (sender + subject + body), **Phone Numbers**, and **QR Code images** (decoded server-side via OpenCV).
  - Returns a **0–100 Risk Score**, verdict (`Safe`, `Suspicious`, or `High Risk` / `SCAM`), explainable AI summary, extracted threat indicators/red flags, and recommended defensive actions.
  - Includes a local heuristic engine fallback (`securityEngine.js`) if the backend API is unreachable.
- **Threat Intelligence Feed (`ThreatIntelligenceView`)**: Curated advisories and community scam reports (e.g., Fake Bank OTP scams, WhatsApp giveaways, crypto fraud, malicious APKs) with warning signs, protection rules, and one-click scan testing.
- **Scan History & CSV Export (`ScanHistoryView`)**: Searchable, paginated scan history with verdict/type/date-range filters, detail inspection, deletion, and CSV export.
- **Security Analytics (`AnalyticsView`)**: Interactive SVG activity trend chart, threat category distribution donut chart, and scan source breakdown filtered by date range.
- **Profile, Theme & Connectivity Settings (`SettingsView`)**:
  - Persistent **Light & Dark Mode** across the landing page and dashboard (`ThemeContext`).
  - Per-user editable profile, notification preferences, and runtime Backend API URL configuration with live `/api/health` checks.
- **Authentication & User Session Isolation**:
  - Firebase Authentication (Email/Password, Google Sign-In popup/redirect, password reset) and FastAPI JWT / API-key auth.
  - Protected dashboard routes and strict per-user isolation on both frontend storage and backend scan history endpoints.

---

## 🛠️ Technology Stack

- **Frontend**: React 19, Vite 8, Tailwind CSS v4, React Router v7, Axios, Lucide Icons, Firebase Web SDK
- **Backend**: Python 3.11+, FastAPI, SQLAlchemy, SQLite (default, configurable via `DATABASE_URL`), Pydantic v2, `python-jose`, `passlib[bcrypt]`, OpenCV (`opencv-python-headless`), `phonenumbers`
- **AI & Threat Intelligence Services**:
  - **Google Gemini AI** (`google-generativeai`) with rule-based NLP fallback (`ScamDetectorService`)
  - **Google Safe Browsing API v4**
  - **VirusTotal API v3**
  - **Tavily Search API**
  - **Firebase Admin SDK & Cloud Firestore**
- **Deployment**: Vercel (`frontend/vercel.json`) & Render (`render.yaml`)

---

## 📁 Project Structure

```text
ScamSenseAI/
├── frontend/                  # React + Vite + Tailwind CSS v4 application
│   ├── src/
│   │   ├── components/        # Landing page, Auth pages, Dashboard & feature views
│   │   ├── context/           # AuthContext & ThemeContext (light/dark mode)
│   │   ├── lib/               # Firebase client initialization
│   │   └── services/          # Axios API client & local heuristic fallback engine
│   ├── .env.example
│   └── vercel.json            # SPA rewrites & COOP headers for Google OAuth popups
├── backend/                   # FastAPI application
│   ├── app/
│   │   ├── api/               # Routes: auth, scan, reports, blacklist, analytics, user, admin
│   │   ├── core/              # Settings, database session, JWT & Firebase security
│   │   ├── models/            # SQLAlchemy models
│   │   ├── schemas/           # Pydantic request/response schemas
│   │   └── services/          # Scam detector, Gemini, Safe Browsing, VirusTotal, Tavily, QR, Firebase
│   ├── tests/                 # Pytest suite (auth, scans, user isolation, reports, analytics, etc.)
│   ├── database_seed.py       # Seeds initial demo users, reports, and blacklist/whitelist data
│   ├── main.py                # Uvicorn entry point
│   ├── requirements.txt
│   └── .env.example
├── .env.example               # Combined reference template
├── firebase.json & firestore.rules
├── package.json               # Root convenience scripts
└── render.yaml                # Render deployment blueprint
```

---

## 🚀 Getting Started

### Prerequisites
- **Node.js** (v18+ recommended) and **npm**
- **Python** (3.11+ recommended) and **pip**

### 1. Clone the Repository
```bash
git clone https://github.com/Janahvi21/ScamSenseAI.git
cd ScamSenseAI
```

### 2. Backend Setup (FastAPI)
```bash
cd backend
python -m venv .venv

# Windows (PowerShell / CMD)
.venv\Scripts\activate
# macOS / Linux
# source .venv/bin/activate

pip install -r requirements.txt
python database_seed.py
python main.py
```
The backend starts at `http://localhost:8000`:
- **Swagger UI**: `http://localhost:8000/docs`
- **ReDoc**: `http://localhost:8000/redoc`
- **Health Check**: `http://localhost:8000/api/health`

### 3. Frontend Setup (React + Vite)
In a new terminal from the repository root:
```bash
cd frontend
npm install
npm run dev
```
The frontend will be available at `http://localhost:5173/`.

> You can also run convenience scripts from the repository root using `npm run dev` (frontend) and `npm run backend` (FastAPI backend).

---

## 🔐 Environment Variables

Copy the example templates before running locally:
- Frontend: `frontend/.env.example` → `frontend/.env`
- Backend: `backend/.env.example` → `backend/.env`

### Frontend (`frontend/.env`)
```env
VITE_API_BASE_URL="http://localhost:8000"

VITE_FIREBASE_API_KEY="your_firebase_api_key"
VITE_FIREBASE_AUTH_DOMAIN="your_project.firebaseapp.com"
VITE_FIREBASE_PROJECT_ID="your_project_id"
VITE_FIREBASE_STORAGE_BUCKET="your_project.firebasestorage.app"
VITE_FIREBASE_MESSAGING_SENDER_ID="your_sender_id"
VITE_FIREBASE_APP_ID="your_app_id"
```

### Backend (`backend/.env`)
```env
ENVIRONMENT="development"
DEBUG=True
FRONTEND_URL="http://localhost:5173"
CORS_ORIGINS=["http://localhost:3000","http://localhost:5173","http://localhost:8000"]

SECRET_KEY="replace-with-a-secure-random-secret"
DATABASE_URL="sqlite:///./scamsense.db"

# Optional AI & Threat Intelligence APIs (falls back to built-in heuristics if unset)
GEMINI_API_KEY="your-gemini-api-key"
GOOGLE_SAFE_BROWSING_API_KEY="your-google-safe-browsing-api-key"
VIRUSTOTAL_API_KEY="your-virustotal-api-key"
TAVILY_API_KEY="your-tavily-api-key"

# Firebase Admin SDK / Firestore
FIREBASE_PROJECT_ID="your_project_id"
FIREBASE_CREDENTIALS_PATH="serviceAccountKey.json"
# Or inline JSON string for cloud deployments:
# FIREBASE_SERVICE_ACCOUNT_JSON='{"type":"service_account",...}'
```

---

## 🔌 API Overview

All endpoints are mounted under both `/api/v1` and `/api`:
- **Auth**: `POST /auth/register`, `POST /auth/login`, `POST /auth/token`, `GET /auth/me`, `POST /auth/change-password`
- **Scanning**: `POST /scan`, `POST /scan/text`, `POST /scan/url`, `POST /scan/phone`, `POST /scan/qr`, `POST /scan/multi`
- **Scan History**: `GET /scan/history`, `GET /scan/history/{scan_id}`, `DELETE /scan/history/{scan_id}`
- **Reports & Threat Intel**: `GET /reports`, `POST /reports`, `POST /reports/{report_id}/upvote`, `POST /reports/{report_id}/comments`, `POST /blacklist/check`
- **Analytics**: `GET /analytics/summary`, `GET /analytics/trends`
- **User & Admin**: `GET /user/history`, `GET/POST /user/api-keys`, `GET /admin/reports/pending`, `POST /admin/reports/{report_id}/verify`, `GET /admin/users`

---

## 🧪 Testing & Verification

### Backend Tests
```bash
cd backend
python -m pytest -v
```

### Frontend Lint & Build
```bash
cd frontend
npm run lint
npm run build
```

---

## 📜 Safety Notice
ScamSense AI provides automated AI and heuristic risk assessments for educational and defensive verification purposes.
