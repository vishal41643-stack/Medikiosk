# MediSetu — Migration Plan

**Audit Status:** `VERIFIED` (derived from complete Phase 1 inspection).

---

## 1. Existing Architecture vs. Proposed Architecture

| Dimension | Existing (`version-2`) | Proposed Target Architecture |
| --- | --- | --- |
| **Frontend** | React + Vite + React Router (`frontend/`) | **Preserved** (only minimal targeted fix for authenticated document preview in `SessionReview.jsx` and `EditSummary.jsx` sign-out token clear; all API contracts preserved). |
| **Backend API** | Python FastAPI (`backend/app/`) | **Node.js + Express.js** (`backend-node/`, JavaScript ESM + Zod validation + Pino structured logging). |
| **Database** | SQLite (`medikiosk.db`) via SQLAlchemy `create_all()`, no migrations, JSON stored as `TEXT` | **PostgreSQL 16** via **Prisma ORM** (`prisma migrate`), native `JSONB` for `extracted_data`, `summaries.content`, and `sessions.dialogue_state`, plus `red_flags` and `audit_logs` tables. |
| **Conversation State** | In-memory Python dict `_managers` (lost on restart / >1 worker) | **Persisted in PostgreSQL** (`sessions.dialogue_state` JSONB + `responses` table), making Express stateless. |
| **AI — Speech (ASR)** | Python `SarvamASRProvider` (`urllib`) inside FastAPI | Node.js `sarvam` service module (`fetch` / `undici` + `FormData`, timeout, key protection, `MockASRProvider` parity). |
| **AI — TTS** | Python `edge-tts` inside FastAPI (leaks `/tmp` MP3s) | Node.js TTS service module (preserving `/tts/synthesize` contract, streaming or cleaning up temp audio). |
| **AI — OCR (`Module B`)** | Broken `services/ocr-service` (PaddleOCR 2.x/3.x mismatch) + duplicate `backend/ai/ocr` | **Dedicated Python OCR Microservice** (`services/ocr-service` fixed to consistent PaddleOCR version, temp file cleanup, `.webp` conversion or rejection parity), invoked by Node.js AI Integration Layer over private HTTP. |
| **AI — Semantic Red Flags** | `services/semantic-service` (PyTorch CPU + MiniLM-L12-v2, eager startup load) | **Dedicated Python Semantic Microservice** (`services/semantic-service`), invoked by Node.js AI Integration Layer (`4s` timeout, circuit/availability handling, safe fallback to deterministic rules). |
| **Clinical Logic (Ontology, Adaptive Questioning, Red-Flag Rules, Summary Merger)** | Python modules in `backend/ai/conversation` & `backend/ai/summary` | Ported 1:1 with exact data contracts, thresholds, multilingual question banks (`en`, `hi`, `bn`, `mr`, `ayush`), negation guards, and deterministic merger/provenance rules into `backend-node/` (verified against the exact test vectors from the 435+ existing Python AI tests). |
| **Containerization & Deployment** | 3-container Compose with SQLite and unpruned images | Multi-stage optimized Dockerfiles + Compose (`backend-node`, `postgres`, `ocr-service`, `semantic-service`) + documented low-cost & scalable cloud deployment topologies. |

---

## 2. Features That Must Be Preserved (100% Parity Checklist)

1. **Patient Kiosk Flow:**
   - Language selection (`en`, `hi`, `bn`, `mr`), TTS tap-to-speak & question auto-read (`POST /tts/synthesize`).
   - Patient identification (`POST /patients/` by 12-digit Aadhaar) + voice input (`POST /asr/pre-session`).
   - Session creation returning opaque `patient_token` (`POST /sessions/`, SHA-256 hashed, 60-min expiry).
   - Consent capture & enforcement (`POST /consents/`, `GET /consents/session/{id}`, `PUT /consents/session/{id}/revoke`).
   - Consultation mode routing (`PUT /sessions/{id}/assign-doctor?mode=allopathy|ayush`, seeded active physicians).
   - Adaptive clinical interview (`POST /conversation/start`, `POST /conversation/answer`, `GET /conversation/{id}/next`) across all 5 chief complaints (`fever`, `chest_pain`, `cough`, `headache`, `abdominal_pain`) and `ayush` mode, with inactivity/auto-advance & skip support.
   - Voice transcription during interview (`POST /asr/transcribe?session_id=...`).
   - Hybrid red-flag screening (deterministic multilingual patterns + negation/third-person guards + semantic similarity threshold `0.70`), surfacing triage alerts without claiming medical diagnosis.
   - Document upload (`POST /documents/`), validation, Supabase Storage integration, OCR processing (`POST /documents/{id}/process`), extracted data retrieval (`GET /documents/{id}/extracted`), and medical timeline (`GET /documents/session/{id}/timeline`).
   - Deterministic clinical summary generation (`POST /summaries/session/{id}/generate`) preserving `ClinicalCaseSheet` shape, provenance, conflicts, and `UNVERIFIED` / `draft` status.
2. **Physician Review Portal:**
   - Doctor login (`POST /auth/login`) & Admin login (`POST /auth/admin/login`) with HS256 JWTs and Argon2 password verification.
   - Doctor profile, assigned sessions, full case review (`GET /doctors/{id}`, `/doctors/{id}/sessions`, `/doctors/{id}/sessions/{sid}/review`).
   - Summary editing, acceptance, and rejection (`PUT /summaries/{id}`), plus response viewing/editing (`PUT /responses/{id}`).
   - Admin CRUD endpoints (`/patients`, `/doctors`, `/sessions`, `/responses`, `/documents`, `/summaries`).

---

## 3. Migration Sequence (Phased, Non-Destructive)

- **Phase 1 (Complete):** Read-only audit + 7 documentation deliverables in `docs/audit/`.
- **Phase 2 & 3 (Design Complete):** Target Express architecture (`ARCHITECTURE.md`) and PostgreSQL/Prisma schema (`DATABASE_AUDIT.md`).
- **Phase 4 (New Backend in `backend-node/`):**
  1. Scaffold `backend-node/` (ESM Express app, config/env validation, Pino logger, centralized error handler, Zod middleware, Helmet, CORS, rate limiting).
  2. Initialize Prisma + PostgreSQL schema (`prisma/schema.prisma`) + initial migration + idempotent default doctor seed.
  3. Implement Auth (`auth`, Argon2id, JWT, opaque `X-Patient-Session-Token`) + RBAC + Audit Logging middleware.
  4. Implement core CRUD & workflow routes (`/patients`, `/sessions`, `/consents`, `/doctors`, `/responses`) preserving exact schemas & HTTP status codes.
  5. Port deterministic conversation engine (`ontology`, `questionBank`, `ayushMode`, `adaptiveQuestioning`, `redFlags` Layer 1) + persist `dialogue_state` in PostgreSQL.
  6. Port deterministic clinical timeline & summary merger (`ClinicalCaseSheet`) + `/summaries` routes.
- **Phase 5 (AI Integration Layer & Python Microservices):**
  1. Build `backend-node/src/services/ai/` (Sarvam ASR + MockASR, Edge TTS / TTS abstraction, OCR client, Semantic client) with timeouts, safe retries, health checks, and key protection.
  2. Fix `services/ocr-service` PaddleOCR version mismatch (`paddleocr` 3.x alignment vs `2.x` API fix, `.webp` support/rejection consistency, temp dir cleanup) without rewriting OCR algorithms.
  3. Optimize `services/semantic-service` (lazy vs eager load option, HF cache preloading/offline config, memory bounds).
  4. Minimal frontend bugfixes (`SessionReview.jsx` authenticated `/documents/:id/file` blob fetch, `EditSummary.jsx` token clear on sign-out).
- **Phase 6 & 7 (Dockerization & Deployment Optimization):**
  1. Multi-stage `Dockerfile`s for `backend-node`, `ocr-service`, `semantic-service` + `docker-compose.yml` with `postgres:16-alpine`.
  2. Document Deployment Guide comparing free-tier limits and providing Architecture A (Minimum-Cost Demo) & Architecture B (Scalable Production).
- **Phase 8 (Testing & Verification):**
  1. Run unit & integration test suites in `backend-node/tests/` against PostgreSQL.
  2. Verify full end-to-end patient + doctor workflow + AI failure fallback handling + Docker Compose build/health checks.
  3. Produce final Testing Report, Migration Report, and updated `README.md`.

---

## 4. Migration Risks & Mitigations

| Risk | Severity | Mitigation |
| --- | --- | --- |
| **Clinical logic drift when porting Python AI (`conversation`, `summary`, `red_flags`) to Node.js** | High | Extract canonical test vectors from the 479 passing Python AI tests and assert 100% output parity in Node.js unit/integration tests. |
| **Breaking React frontend expectations on field names / error shapes (`{detail: "..."}`)** | High | Preserve exact FastAPI JSON field names (`snake_case`) and FastAPI-compatible `{detail: "..."}` error responses in Express centralized error handler. |
| **`services/ocr-service` PaddleOCR 2.x/3.x mismatch causes runtime OCR failure** | High | Pin and test matching `paddlepaddle`/`paddleocr` versions in `services/ocr-service` and validate against real medical sample images/PDFs. |
| **Free-tier RAM/storage exhaustion (PyTorch 510 MB + MiniLM 458 MB + PaddleOCR)** | High | Keep `ocr-service` and `semantic-service` isolated from `backend-node`, use multi-stage Docker builds, CPU-only wheels, and separate deployment/on-demand startup strategies. |
| **Sarvam AI or Edge TTS network failures during live demo** | Medium | Implement explicit timeouts, structured error mapping (`502` without leaking secrets), `MockASRProvider` fallback when configured, and clean TTS error handling. |
| **Original codebase corruption** | High | Never modify `backend/` or `main` branch; develop new backend in isolated `backend-node/` directory (or dedicated migration branch). |

---

## 5. Testing Requirements & Rollback Strategy

- **Testing Requirements:**
  - Auth (doctor JWT, admin JWT, patient opaque token, expiry, cross-patient/cross-doctor isolation `401`/`403`).
  - Patient registration, duplicate Aadhaar idempotency, consent creation & revocation blocking responses/uploads.
  - Allopathy & AYUSH adaptive interview progression, duration deduplication, deterministic + semantic red-flag screening, and persistence across simulated server restart.
  - Document upload (Supabase/storage adapter), OCR microservice integration & fallback/error handling, timeline, summary generation, physician edit/accept/reject, and audit log creation.
  - Frontend Vite build and end-to-end integration against `backend-node`.
- **Rollback Strategy:**
  - The original FastAPI `backend/` and `medikiosk.db` remain completely untouched in the repository.
  - Switching traffic back requires only pointing `VITE_API_BASE_URL` / reverse proxy back to FastAPI `:8000` (and keeping `docker-compose` profile or original `backend/` runnable as fallback).
