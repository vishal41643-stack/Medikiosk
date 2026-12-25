# MediKiosk Backend Migration Report

## 1. Executive Summary

This migration replaces the legacy FastAPI backend in `MediKiosk-Rebuild` with a modular **Node.js + Express.js (ES Modules)** API server backed by **PostgreSQL 16 via Prisma ORM**, restores product branding from **MediSetu -> MediKiosk**, integrates the existing React + Vite frontend with minimal surgical fixes, and preserves 100% of existing Python AI logic through a stateless FastAPI bridge (`ai-bridge/`).

Original source directories (`d:\medikiosk_alpha\medikiosk` and `d:\medikiosk_alpha\medikiosk-backup`) remain untouched. All Dockerfiles, `docker-compose.yml`, `.dockerignore`, and deployment configurations were left untouched as explicitly scoped.

---

## 2. Architecture Comparison

| Concern | Legacy FastAPI Architecture | New MediKiosk Node.js Architecture |
|---|---|---|
| API Runtime | Python FastAPI (`backend/app/`) | Node.js + Express ESM (`backend-node/src/`) |
| Database & ORM | SQLite / SQLAlchemy | PostgreSQL 16 + Prisma ORM (`prisma/schema.prisma`) |
| Validation | Pydantic schemas | Zod (`src/validators/*.js`, FastAPI-compatible `{ detail }` errors) |
| Auth & Passwords | PyJWT HS256 + `pwdlib` Argon2 + SHA-256 patient tokens | `jsonwebtoken` HS256 + `argon2` (`argon2id`) + SHA-256 patient tokens |
| Conversation State | Process-local Python dict `_managers: dict[int, DialogueManager]` (lost on restart) | **Persisted JSONB** (`sessions.dialogue_state`) in PostgreSQL via stateless `ai-bridge` snapshots |
| Red Flags Storage | Transient/in-summary only | Persisted normalized `red_flags` table + in clinical `summaries.content` JSONB |
| Audit Trail | None | Persistent `audit_logs` table (`actorType`, `actorId`, `action`, `entityType`, `sessionId`, `metadata`, `ipAddress`) |
| AI Integration | Mixed directly inside FastAPI routes | Centralized `src/services/ai/aiGateway.js` with timeouts, logging & health checks |
| Core Python AI | `backend/ai/{asr,tts,conversation,summary}` | **100% preserved untouched**; exposed cleanly via `ai-bridge/bridge_app/main.py` |

---

## 3. Database Schema Design (`backend-node/prisma/schema.prisma`)

Nine relational PostgreSQL tables with foreign keys, cascade rules, unique constraints, indexes, and native `JSONB` columns:

1. `patients` (`id`, `name`, `age`, `gender`, `aadhaar` unique, `created_at`)
2. `doctors` (`id`, `name`, `specialization`, `department`, `password_hash`, `role`, `is_active`, `created_at`)
3. `sessions` (`id`, `patient_id` FK, `doctor_id` FK, `status`, `session_token_hash`, `session_token_expires_at`, **`dialogue_state JSONB`**, `created_at`, `updated_at`)
4. `consents` (`id`, `session_id` unique FK, `capture_consent`, `sharing_consent`, `language`, `revoked`, `revoked_at`, `created_at`)
5. `responses` (`id`, `session_id` FK, `question`, `answer`, `input_type`, `language`, `created_at`)
6. `documents` (`id`, `patient_id` FK, `session_id` FK, `filename`, `document_type`, `file_path`, `processing_status`, `ocr_text`, **`extracted_data JSONB`**, `confidence`, `created_at`, `updated_at`)
7. `red_flags` (`id`, `session_id` FK, `flag_id`, `category`, `priority`, `matched_pattern`, `matched_fields` array, `matched_text`, `explanation`, `created_at`)
8. `summaries` (`id`, `session_id` unique FK, **`content JSONB`**, `status`, `reviewed_by_id` FK, `reviewed_at`, `created_at`, `updated_at`)
9. `audit_logs` (`id`, `actor_type`, `actor_id`, `action`, `entity_type`, `entity_id`, `session_id` FK, **`metadata JSONB`**, `ip_address`, `created_at`)

Initial Prisma SQL migration generated at `backend-node/prisma/migrations/0001_init/migration.sql`. Default doctors (`Dr. Rajesh Sharma` — General Medicine, `Dr. Ananya Verma` — AYUSH) seeded via `prisma/seed.js`.

---

## 4. Implemented Express Endpoints (Parity Preserved)

All `snake_case` payload keys and `{ detail }` error formats were preserved for frontend compatibility:

- **Health:** `GET /`, `GET /health`
- **Auth (`/auth`):** `POST /auth/login` (OAuth2 form fields `username`/`password`), `POST /auth/admin/login`
- **Patients (`/patients`):** `POST /` (Aadhaar lookup/create), `GET /` (Admin), `GET /:patientId` (Patient/Admin/Assigned active physician), `PUT /:patientId`, `DELETE /:patientId` (Admin)
- **Sessions (`/sessions`):** `POST /`, `PUT /:sessionId/assign-doctor?mode=ayush|allopathy`, `GET /`, `GET /:sessionId/doctor`, `GET /:sessionId`, `PUT /:sessionId` (Admin), `DELETE /:sessionId` (Admin, blocks active sessions)
- **Consent (`/consents`):** `POST /`, `GET /session/:sessionId`, `PUT /session/:sessionId/revoke`
- **Doctors (`/doctors`):** Admin CRUD (`/`, `/:doctorId`), Physician self profile (`GET /:doctorId`), sessions (`GET /:doctorId/sessions`), complete case review (`GET /:doctorId/sessions/:sessionId/review`)
- **Responses (`/responses`):** `POST /` (enforces non-revoked capture consent), `GET /` (Admin), `GET /:responseId` & `PUT /:responseId` (Assigned physician), `DELETE /:responseId` (Admin)
- **Documents (`/documents`):** `POST /` (Multer <=20MB + Supabase Storage + consent check), `POST /:documentId/process` (OCR service), `GET /:documentId/extracted` (parsed JSON), `GET /session/:sessionId/timeline`, `GET /` (Admin), `GET /:documentId/file` (authenticated binary stream), `GET /:documentId`, `DELETE /:documentId`
- **Conversation (`/conversation`):** `POST /start`, `POST /answer`, `GET /:sessionId/next` (PostgreSQL JSONB-backed stateless dialogue state via `ai-bridge`)
- **ASR (`/asr`):** `POST /pre-session`, `POST /transcribe` (Sarvam Saaras v3 server-side or MockASR bridge fallback)
- **TTS (`/tts`):** `POST /synthesize` (`EdgeTTSProvider` via `ai-bridge`, returns `audio/mpeg`)
- **Summaries (`/summaries`):** `POST /session/:sessionId/generate` (deterministic `ai-bridge` case sheet), `POST /`, `GET /` (Admin), `GET /:summaryId`, `PUT /:summaryId` (Assigned physician `draft`/`accepted`/`rejected`), `DELETE /:summaryId`

---

## 5. AI Preservation & Bridge Design

- `backend/ai/` (`asr`, `tts`, `conversation`, `summary`), `services/ocr-service/`, and `services/semantic-service/` were **NOT modified**.
- `ai-bridge/bridge_app/main.py` runs as an internal FastAPI microservice importing `backend/ai/` and `app/services/summary_service.py` / `timeline_service.py` with an in-memory DB query shim so deterministic case-sheet generation, red-flag rules, AYUSH/Allopathy adaptive questioning, TTS, and Mock ASR run identically without FastAPI database coupling.
- `backend-node/src/services/ai/aiGateway.js` centralizes calls to Sarvam STT, `ai-bridge`, `ocr-service`, and `semantic-service`, keeping all API keys (`SARVAM_API_KEY`, `SUPABASE_SERVICE_KEY`) strictly on the server.

---

## 6. Frontend Integration & Branding Restoration

Surgical fixes and branding updates applied in `frontend/`:
1. **Authenticated Report Preview Fix (`frontend/src/pages/doctor/SessionReview.jsx`):** Updated `View Report →` to fetch `/documents/:id/file` with `Authorization: Bearer <token>` and open the returned `Blob` URL rather than calling unauthenticated `window.open(...)` (which previously returned 401).
2. **Sign-out Token Cleanup (`frontend/src/pages/doctor/EditSummary.jsx`):** Added `clearDoctorAccessToken()` call on sign-out.
3. **Branding (`MediSetu` -> `MediKiosk`):** Renamed public logo to `frontend/public/medikiosk-logo.png`, updated `index.html` (`<title>MediKiosk</title>`), `package.json` (`medikiosk-frontend`), `.env.example`, `KioskShell.jsx`, `api.js`, doctor pages (`Login.jsx`, `Dashboard.jsx`, `SessionReview.jsx`, `EditSummary.jsx`), CSS comments, and all 4 translation bundles (`en.json`, `hi.json`, `bn.json`, `mr.json`).

---

## 7. Known Limitations & Owner Actions Required

1. **PostgreSQL Credentials:** PostgreSQL 16 is running locally on `localhost:5432` (`pg_isready` succeeds) and requires owner credentials in `backend-node/.env` (`DATABASE_URL`) before running `npx prisma migrate deploy` and `node prisma/seed.js` against the live DB.
2. **External AI Runtime Prerequisites:**
   - Live speech recognition requires a valid `SARVAM_API_KEY` in `backend-node/.env` (otherwise falls back to `MockASRProvider` via `ai-bridge`).
   - OCR extraction requires `services/ocr-service` (PaddleOCR) running at `OCR_SERVICE_URL`.
   - Semantic red-flag scoring requires `services/semantic-service` (`SentenceTransformer`) running at `SEMANTIC_SERVICE_URL`.
   - Document storage/download requires valid `SUPABASE_URL` and `SUPABASE_SERVICE_KEY`.
3. **Out-of-Scope Items Unchanged:** Dockerfiles, `docker-compose.yml`, `.dockerignore`, and hosting settings remain untouched for the dedicated containerization/deployment phase.
