# MediKiosk

**MediKiosk** is a multilingual, AI-assisted pre-consultation clinical intake and physician review platform built on a **100% pure Node.js + Express + PostgreSQL (Prisma ORM)** backend and a **React + Vite** frontend.

Patients complete guided, voice- or touch-based symptom intake and upload medical reports in their preferred Indian language before seeing a doctor. Physicians receive a structured, unverified clinical case sheet with provenance tracking, chronological report timelines, and emergency red-flag alerts for review and approval.

> **Clinical Safety Disclaimer:** AI outputs strictly assist pre-consultation intake and structured documentation. MediKiosk does not diagnose, prescribe, or replace qualified clinicians. All summaries remain marked unverified (`physician_verified: false`) until reviewed and accepted by a licensed physician.

---

## Architecture Overview

```mermaid
flowchart LR
    P["Patient Kiosk / Doctor Portal\n(React + Vite — Vercel)"]
    API["Express REST API\n(Node.js 20 ESM — Render)"]
    DB[("PostgreSQL 16\n(Prisma ORM)")]
    ST[("Supabase Storage\n(medical-documents)")]
    SARVAM["Sarvam AI\n(saaras:v3 STT)"]
    TTS["Edge TTS\n(Chunk Streaming)"]
    GEMINI["Gemini API\n(Vision OCR + Embeddings)"]

    P -->|"HTTPS + JWT / Session Token"| API
    API --> DB
    API --> ST
    API --> SARVAM
    API --> TTS
    API --> GEMINI
```

Everything runs inside a **single lightweight Node.js backend** (`<512 MB RAM` ready) designed for fast startup, low memory overhead, and straightforward cloud deployment.

---

## Key Features

### Multilingual Patient Kiosk Flow
- **4 Indian languages** (`English`, `Hindi`, `Bengali`, `Marathi`) + Hinglish support.
- **8-step guided flow:** Welcome → Identify (Aadhaar/details, voice/touch) → Informed Consent → Consultation Mode Selection → Adaptive Interview → Document Upload → Processing → Confirmation.
- **Voice & Touch Input:** Live speech-to-text via **Sarvam AI `saaras:v3`** (with deterministic offline mock fallback) and **chunk-streamed Edge TTS** (`node-edge-tts`) with Indian-locale male/female voices and debounced spoken controls.

### Adaptive Clinical Conversation Engine
- **2 consultation modes:** **Allopathy** and **AYUSH** (Dashavidha Pariksha, Ahara, Vihara, General History).
- **5 chief complaints** (`fever`, `chest_pain`, `cough`, `headache`, `abdominal_pain`) + **7 shared general history fields** + **20 multilingual AYUSH questions**.
- Deterministic conditional branching (e.g., skipping redundant duration after explicit onset for persistent complaints; cough dry/productive sputum branching).
- Stateless per-request design with **persistent PostgreSQL `JSONB` `dialogue_state`**.

### 2-Layer Emergency Red-Flag Detection
- **Layer 1 (Deterministic Rules):** Fast multilingual phrase matching (`en`, `hi`, `bn`, `mr`, Hinglish) with Unicode-aware word boundaries and occurrence-aware negation / third-person / narrative guards.
- **Layer 2 (Semantic Safety):** **Gemini Embeddings** cosine similarity across **6 critical triage categories** (`severe_breathing_difficulty`, `loss_of_consciousness`, `severe_chest_pain`, `severe_bleeding`, `sudden_weakness_or_paralysis`, `gastrointestinal_bleeding`) with **132 cached multilingual anchor vectors**. Relevance and negation checks run **before** any API call.

### Document Intelligence & Deterministic Case Sheet
- **Gemini Vision OCR:** Extracts raw text, document classification (`prescription`, `lab_report`, `discharge_summary`, `imaging_report`, `unknown`), and structured entities (`patient_info`, `diagnoses`, `medications`, `laboratory_results`, `procedures`, `dates`) from printed or handwritten PDFs/images.
- **Chronological Medical Timeline:** Parses **10 clinical date formats** and sorts completed reports chronologically (unknown dates placed last).
- **Deterministic Summary Merger:** Combines interview responses, OCR entities, and timeline with source provenance, conflict detection (`needs_review`), and explicit physician verification status.

### Physician Review Portal
- Secure doctor login, dashboard of assigned patient sessions, complete case review (responses, red flags, timeline, authenticated document preview via Bearer JWT blob fetch), and summary editing/approval (`draft` → `accepted` / `rejected`).

---

## Security Highlights

- **Authentication & RBAC:** Argon2id password hashing, JWT (`physician` / `admin`), opaque SHA-256 hashed short-lived patient session tokens (`X-Patient-Session-Token`), and strict cross-patient / cross-doctor ownership checks.
- **Consent Enforcement:** Non-revoked capture consent required before recording answers or uploading medical documents; revoking consent immediately blocks further capture.
- **API Hardening:** `helmet` security headers (including HSTS), `app.set("trust proxy", 1)` for HTTPS reverse proxies, disabled `x-powered-by`, strict CORS allowlist in production, and **3-tier rate limiting** (`express-rate-limit`):
  - Auth routes: **30 req / 15 min**
  - AI routes: **60 req / min**
  - General API: **300 req / min**
- **Upload & Validation Safety:** Strict Zod request schemas with structured `{ detail }` error responses, **magic-byte file signature verification** (`%PDF-`, JPEG `FF D8 FF`, PNG header), `20 MB` document / `25 MB` audio / `2 MB` JSON limits, and `X-Content-Type-Options: nosniff`.
- **PII/PHI-Safe Observability:** Persistent `audit_logs` table and **Pino structured log redaction** (`authorization`, `x-patient-session-token`, `cookie`, `set-cookie`, `password`, `aadhaar`, `token`, API keys, and `ocrText` / `ocr_text`).
- **Production Fail-Fast Guards:** When `NODE_ENV=production`, startup enforces a strong random `JWT_SECRET_KEY` (32+ chars), non-default `ADMIN_PASSWORD` (8+ chars), and explicit `CORS_ORIGINS` (blocks `"*"`).
- **Server-Side Key Isolation:** All AI and storage keys (`SARVAM_API_KEY`, `GEMINI_API_KEY`, `SUPABASE_SERVICE_KEY`) remain strictly on the backend and are never exposed to the frontend or placed in URL query strings.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React, Vite, React Router, custom i18n (`en`, `hi`, `bn`, `mr`) |
| **Backend** | Node.js 20+ (ESM), Express, Zod, Helmet, Pino, Multer, `express-rate-limit` |
| **Database & Storage** | PostgreSQL 16, Prisma ORM (9 relational tables + `JSONB`), Supabase Storage |
| **AI & Speech** | Sarvam AI (`saaras:v3` STT), `node-edge-tts` (chunk-streamed TTS), Gemini Vision & Embeddings |
| **Security & Auth** | Argon2 (`argon2id`), JSON Web Tokens (`HS256`), SHA-256 token hashing, magic-byte checks |
| **Testing** | Vitest, Supertest (in-memory Prisma double & mocked AI providers) |

---

## Project Structure

```text
medikiosk_node/
├── frontend/                           # React + Vite SPA (Vercel)
│   ├── public/medikiosk-logo.png
│   └── src/
│       ├── components/                 # kiosk/ (Shell, TTS, VoiceButton, RedFlagOverlay) & patient/
│       ├── context/KioskContext.jsx
│       ├── i18n/locales/               # en.json, hi.json, bn.json, mr.json
│       ├── pages/patient/              # 8-step kiosk flow
│       ├── pages/doctor/               # Login, Dashboard, SessionReview, EditSummary
│       └── services/                   # api.js + 7 resource API clients
├── backend-node/                       # Express + Prisma + Integrated AI (Render)
│   ├── Dockerfile & .dockerignore
│   ├── prisma/                         # schema.prisma (9 tables), migrations/, seed.js
│   ├── src/
│   │   ├── config/                     # env.js, logger.js, prisma.js
│   │   ├── middleware/                 # auth.js, validate.js, rateLimit.js, errorHandler.js
│   │   ├── routes/                     # 12 Express routers
│   │   ├── controllers/                # 11 controllers
│   │   ├── repositories/               # 9 Prisma repositories
│   │   ├── validators/                 # 10 Zod schemas
│   │   ├── utils/                      # crypto.js, errors.js, serializers.js
│   │   └── services/
│   │       ├── storageService.js       # Supabase Storage wrapper
│   │       └── ai/                     # aiGateway, asr, sarvam, tts, conversation, summary, ocr, semantic
│   └── tests/                          # aiServices, inProcessAi, apiWorkflow
├── docs/                               # Architecture, system design & testing documentation
├── docker-compose.yml                  # Single-container backend deployment
└── README.md
```

---

## Database Schema (9 PostgreSQL Tables)

1. `patients` — demographics & unique Aadhaar identifier
2. `doctors` — credentials (`argon2id`), role (`physician` / `admin`), department, active flag
3. `sessions` — patient/doctor links, mode, language, status, hashed token, expiry, `dialogue_state` (`JSONB`)
4. `consents` — capture/sharing consent, language, revocation timestamp
5. `responses` — interview Q&A pairs, input type, language
6. `documents` — Supabase storage path, OCR status, raw text, `extracted_data` (`JSONB`), confidence
7. `red_flags` — normalized critical safety flags per session
8. `summaries` — deterministic clinical case sheet (`JSONB`), review status, reviewer metadata
9. `audit_logs` — actor, action, entity, session, metadata (`JSONB`), client IP

---

## API Routes Overview

| Prefix | Endpoints |
|---|---|
| `/` & `/health` | Service status, DB connectivity & AI provider health breakdown |
| `/auth` | `POST /auth/login` (physician), `POST /auth/admin/login` |
| `/patients` | Registration/dedup by Aadhaar, admin listing, authorized read/update/delete |
| `/sessions` | Create session, assign doctor (`?mode=ayush\|allopathy`), status & token management |
| `/consents` | Record, fetch, and revoke session consent |
| `/doctors` | Admin CRUD, self profile, assigned sessions, full case review |
| `/responses` | Consent-gated Q&A capture & assigned physician review |
| `/conversation` | `POST /start`, `POST /answer`, `GET /:sessionId/next` |
| `/asr` | `POST /pre-session`, `POST /transcribe` |
| `/tts` | `POST /synthesize` (chunk-streamed `audio/mpeg`) |
| `/documents` | Upload, process OCR, extracted JSON, session timeline, authenticated binary file stream |
| `/summaries` | Deterministic generation, CRUD, physician accept/reject workflow |

---

## Local Setup & Running

### 1. Prerequisites
- Node.js **20+**
- PostgreSQL **16+**
- Supabase project with a private Storage bucket named `medical-documents`
- API keys: `GEMINI_API_KEY` (Google AI Studio) and optional `SARVAM_API_KEY` (`mock` works offline)

### 2. Backend (`backend-node/`)
```bash
cd backend-node
cp .env.example .env
# Edit .env with DATABASE_URL, JWT_SECRET_KEY, ADMIN_PASSWORD, GEMINI_API_KEY, SARVAM_API_KEY, SUPABASE_*

npm install
npx prisma generate
npx prisma migrate deploy
node prisma/seed.js
npm run dev   # listens on http://localhost:8000
```

Health check: `GET http://localhost:8000/health`

### 3. Frontend (`frontend/`)
```bash
cd frontend
cp .env.example .env
# Ensure VITE_API_BASE_URL=http://localhost:8000

npm install
npm run dev   # opens on http://localhost:5173
```

- **Patient Kiosk:** `http://localhost:5173`
- **Doctor Portal:** `http://localhost:5173/doctor/login`

---

## Environment Variables (`backend-node/.env`)

| Variable | Required | Description |
|---|---|---|
| `NODE_ENV` | Yes | `development` / `production` |
| `PORT` | No | Server port (default `8000`) |
| `DATABASE_URL` | Yes | PostgreSQL connection URI |
| `JWT_SECRET_KEY` | Yes | Random secret (**32+ chars** in production) |
| `ADMIN_USERNAME` / `ADMIN_PASSWORD` | Yes | Admin credentials (non-default, **8+ chars** in production) |
| `CORS_ORIGINS` | Yes | Allowed frontend origin(s); cannot be `*` in production |
| `GEMINI_API_KEY` | For OCR & Layer-2 | Server-side key for Gemini Vision OCR & Embeddings |
| `GEMINI_VISION_MODEL` | No | Default: `gemini-2.0-flash` |
| `GEMINI_EMBEDDING_MODEL` | No | Default: `text-embedding-004` |
| `SEMANTIC_RED_FLAG_THRESHOLD` | No | Cosine similarity threshold (default `0.72`) |
| `SARVAM_API_KEY` | Optional | Live Sarvam STT key (`mock` uses offline fallback) |
| `SUPABASE_URL` | For uploads | Supabase project URL |
| `SUPABASE_SERVICE_KEY` | For uploads | Supabase service role key (server-side only) |
| `SUPABASE_BUCKET` | No | Default: `medical-documents` |

---

## Testing

```bash
# Backend unit, AI parity, security & end-to-end workflow tests (3 suites, 16/16 passing)
cd backend-node && npm test

# Frontend production build check
cd frontend && npm run build
```

---

## Deployment

### Backend → Render
- **Root Directory:** `backend-node`
- **Build Command:** `npm install && npx prisma generate`
- **Start Command:** `npx prisma migrate deploy && node src/server.js`
- Add all production environment variables in Render Dashboard (`NODE_ENV=production`, explicit `CORS_ORIGINS=https://<your-vercel-app>.vercel.app`, strong `JWT_SECRET_KEY` & `ADMIN_PASSWORD`). Render provisions free automatic HTTPS.

### Frontend → Vercel
- **Root Directory:** `frontend`
- **Environment Variable:** `VITE_API_BASE_URL=https://<your-render-service>.onrender.com`
- Vercel provisions free automatic HTTPS with SPA routing (`vercel.json`).

### Docker (Alternative)
```bash
docker compose up --build
```
