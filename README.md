# CampusCare — AI-Powered Drinking Water Complaint Management System

**CampusCare** is a specialized, AI-powered college drinking water complaint management platform built with **React.js**, **Tailwind CSS**, **Node.js**, **Express.js**, **MongoDB**, **Python**, **Flask**, and **Scikit-learn**.

It empowers students to report campus drinking water problems—across water availability, water quality, taps/dispensers, purification units, and station hygiene—while using real NLP machine learning models to predict categories, subcategories, urgency levels, potential duplicate reports, and live data insights for administrators.

---

## Core Capabilities

- **Drinking-Water Focused Scope**: Dedicated 5-category, 22-subcategory taxonomy:
  - **Water Availability** (`No drinking water available`, `Water dispenser empty`, `Interrupted water supply`, `Insufficient water supply`)
  - **Water Quality** (`Dirty or muddy water`, `Unpleasant smell`, `Unusual taste`, `Discolored water`, `Suspected contamination`)
  - **Tap and Dispenser Problems** (`Broken water tap`, `Water leakage`, `Dispenser not working`, `Low water flow`, `Damaged water cooler`)
  - **Water Purification Issues** (`Purifier not working`, `Filter replacement required`, `Purification system malfunction`, `Maintenance overdue`)
  - **Cleanliness and Hygiene** (`Dirty water tank`, `Unclean drinking area`, `Dirty dispenser`, `Waste accumulation near water station`)
- **AI Complaint Classification & Priority Prediction (`ai-service/`)**:
  - TF-IDF + Logistic Regression pipelines trained on a labelled drinking-water dataset predict **Main Category**, **Subcategory**, and **Urgency (`Low`, `Medium`, `High`, `Urgent`)** with confidence indicators and term-level explanations.
  - **Safety Guardrail**: AI never claims to confirm water safety; suspected contamination and health/electrical hazards are escalated to `Urgent` for immediate human review.
- **Intelligent Duplicate Detection**:
  - Compares complaint title, description, main category, subcategory, building, floor, and water station ID using campus-aware text normalization, TF-IDF cosine similarity, and LSA before saving.
- **Registered Water Station Management**:
  - Administrators can register and monitor campus water stations (`WS-*`) with building, floor, station type, maintenance status, and linked complaint counts.
- **Admin Control, Insights & Labelled Retraining**:
  - Separate Administrator login (`/admin/login`) and Student login (`/login`).
  - Dedicated **AI Insights** dashboard analysing real MongoDB complaints (top water issues, building hotspots, repeated stations, purification issues, recurring leaks, pending urgent complaints, and monthly trends).
  - Admins can verify or correct AI predictions and trigger model retraining (`POST /api/ai/retrain`) using admin-verified labels only.

---

## Technology Stack

| Layer | Technology |
| --- | --- |
| Frontend | React.js (Vite), React Router, Tailwind CSS, Lucide React, Recharts, Axios |
| Backend | Node.js, Express.js, Express Validator, Multer, Helmet, CORS, JWT (`httpOnly` cookie for students, Bearer JWT for admin) |
| AI Microservice | Python 3, Flask, Scikit-learn (TF-IDF, Logistic Regression, TruncatedSVD), Pandas, NumPy, Joblib |
| Database | MongoDB with Mongoose ODM |

---

## Installation & Running Locally

### 1. Prerequisites
- **Node.js** v18+ and **npm** v9+
- **Python** 3.10+
- **MongoDB** (external MongoDB on `mongodb://127.0.0.1:27017/campuscare` or embedded fallback with `USE_EMBEDDED_MONGO_FALLBACK=true` in `server/.env`)

### 2. Install Dependencies
```bash
npm run install:all
pip install -r ai-service/requirements.txt
```

### 3. Train Initial Drinking Water AI Models
```bash
npm run ai:train
```

### 4. Configure Environment Variables
Update `server/.env` (from `server/.env.example`):
```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/campuscare
USE_EMBEDDED_MONGO_FALLBACK=true
JWT_SECRET=your_super_secret_jwt_key_here
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
AUTO_SEED=true
AI_SERVICE_URL=http://127.0.0.1:5001
AI_SERVICE_API_KEY=campuscare-local-ai-key
```

### 5. Run Backend, Frontend, and Python AI Service Together
```bash
npm run dev
```
- **Frontend**: `http://localhost:5173`
- **Backend API**: `http://localhost:5000/api/health`
- **Python AI Service**: `http://127.0.0.1:5001/health`

---

## Key REST API Endpoints

- `GET /api/categories`, `/api/categories/all`, `POST/PUT/DELETE /api/categories` — Drinking water categories & subcategories
- `GET/POST/PUT/DELETE /api/water-stations` — Campus water station registry & complaint counts
- `POST /api/ai/analyze` — Live category, subcategory, priority, safety & duplicate analysis
- `GET /api/ai/insights`, `POST /api/ai/retrain` — Real MongoDB drinking water AI insights & admin-verified model retraining
- `POST /api/complaints`, `GET /api/complaints/my`, `GET /api/complaints`, `PATCH /api/complaints/:id/verify-ai` — Drinking water complaints & admin AI feedback verification
- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/admin/login` — Separate student & admin authentication
