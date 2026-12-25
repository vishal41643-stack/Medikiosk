# MediSetu — Existing & Target Architecture

**Audit Status:** `VERIFIED` (existing architecture inspected across `backend/`, `frontend/`, `services/`, and `docker-compose.yml`).

---

## 1. Existing Architecture (`version-2`)

### 1.1 High-Level Component Diagram

```text
+-----------------------------------+        HTTPS / CORS        +---------------------------------------+
|  React SPA (Vite + React Router)  | -------------------------> |   FastAPI Backend (backend/app)       |
|  - Patient Kiosk Flow             |   X-Patient-Session-Token  |   - 11 Routers (auth, patients,       |
|  - Doctor Clinical Review Portal  |   Authorization: Bearer    |     sessions, consents, responses,    |
|  - Hosted on Vercel               |                            |     conversation, asr, tts, documents,|
+-----------------------------------+                            |     summaries, doctors)               |
                                                                 |   - In-memory _managers dict          |
                                                                 |   - Local AI: Conversation, Summary,  |
                                                                 |     SarvamASR, EdgeTTS                |
                                                                 +----+-------------+-------------+------+
                                                                      |             |             |
                        +---------------------------------------------+             |             +--------------------------+
                        | SQLAlchemy (sync)                                         | HTTP (httpx)                           | HTTPS
                        v                                                           v                                        v
          +---------------------------+                       +-----------------------------------+        +---------------------------------+
          | SQLite (medikiosk.db)     |                       | Internal Microservices (Docker)   |        | External Cloud Services         |
          | (or PostgreSQL via        |                       | - ocr-service (:8001)             |        | - Sarvam AI STT API             |
          |  DATABASE_URL)            |                       |   PaddleOCR + OpenCV + PyMuPDF    |        |   api.sarvam.ai/speech-to-text  |
          +---------------------------+                       | - semantic-service (:8002)        |        | - Supabase Storage              |
                                                              |   PyTorch + MiniLM-L12-v2         |        |   bucket: medical-documents     |
                                                              +-----------------------------------+        | - Microsoft Edge TTS (unofficial|
                                                                                                           |   WebSocket endpoint)           |
                                                                                                           +---------------------------------+
```

### 1.2 Frontend / Backend Communication (`VERIFIED`)
- **Transport:** Browser `fetch` wrapper in `frontend/src/services/api.js` pointing to `VITE_API_BASE_URL` (default `http://localhost:8000`; `frontend/.env` currently targets `https://medikiosk-1ueh.onrender.com`).
- **CORS:** `backend/app/main.py` configures `CORSMiddleware` with `allow_origin_regex=r"^https?://.*"`, `allow_credentials=True`, `allow_methods=["*"]`, `allow_headers=["*"]`.
- **Authentication Headers:**
  - Patient kiosk routes send `X-Patient-Session-Token: <opaque_token>` (stored in `sessionStorage` under `patientSessionToken`).
  - Physician portal routes send `Authorization: Bearer <jwt>` (stored in `sessionStorage` under `doctorAccessToken`).
- **No direct frontend access to AI services:** The React frontend never talks directly to Sarvam AI, `ocr-service`, `semantic-service`, or Supabase; all requests go through the FastAPI backend.

### 1.3 AI Service Communication (`VERIFIED`)
1. **Sarvam AI ASR (`backend/app/api/asr.py` → `backend/ai/asr/sarvam_asr.py`):**
   - Synchronous `urllib.request.urlopen` POST multipart form to `https://api.sarvam.ai/speech-to-text` (`model=saaras:v3`, `mode=transcribe`, `timeout=30s`), header `api-subscription-key`.
   - Falls back to `MockASRProvider` if `SARVAM_API_KEY` is missing or starts with `mock`.
2. **Edge TTS (`backend/app/api/tts.py` → `backend/ai/tts/edge_tts.py`):**
   - Async call via `edge_tts.Communicate(sanitized_text, voice=...).save(temp_mp3)` and returned via `FileResponse(media_type="audio/mpeg")`.
3. **OCR Microservice (`backend/app/services/ocr_service.py` → `services/ocr-service`):**
   - Synchronous `httpx.Client(timeout=120.0)` multipart POST to `${OCR_SERVICE_URL}/process`.
   - On `ConnectError` or `TimeoutException`, falls back to in-process `ai.ocr.pipeline.process_document` if `ai.ocr` is importable (and PaddleOCR is installed).
4. **Semantic Red-Flag Service (`backend/ai/conversation/red_flags.py` → `services/semantic-service`):**
   - Layer 1 runs deterministic regex/phrase rules locally (`RED_FLAG_PATTERNS` + negation/third-person filters).
   - Layer 2 (only when Layer 1 does not match and text passes narrative/negation guards) calls synchronous `httpx.Client(timeout=4.0)` POST to `${SEMANTIC_SERVICE_URL}/predict` with `{"text": text}`.
   - On failure or unset `SEMANTIC_SERVICE_URL`, falls back to local `SentenceTransformer` (`_get_semantic_detector()`) if `sentence-transformers` is installed, or returns `None`.
   - **Important Runtime Behavior:** `summary_service.py` re-runs `RedFlagDetector().detect(answer)` for every stored `Response` during summary generation (`POST /summaries/session/{id}/generate`).

### 1.4 File Processing Flow (`VERIFIED`)
1. `Documents.jsx` posts `multipart/form-data` (`patient_id`, `session_id`, `document_type`, `file`) to `POST /documents/`.
2. `documents.py` validates `X-Patient-Session-Token`, checks `capture_consent && !revoked`, writes upload to a temp file, validates extension/size via `ai.ocr.file_validator.validate_file` (`.jpg`, `.jpeg`, `.png`, `.pdf`, max 20 MB), deletes temp validation file, generates `patients/{patient_id}/sessions/{session_id}/{32-hex}{ext}`, uploads bytes to Supabase Storage (`medical-documents`), and inserts a `Document` row (`processing_status="uploaded"`).
3. `Processing.jsx` loops through uploaded document IDs and calls `POST /documents/{id}/process`.
4. `ocr_service.py` downloads bytes from Supabase to a local temp file, sets `processing_status="processing"`, posts the file to `OCR_SERVICE_URL/process`, saves `ocr_text`, `extracted_data` (JSON string), `confidence`, and sets `processing_status="completed"` (or `"failed"` on exception).
5. `Processing.jsx` calls `POST /summaries/session/{id}/generate`, then `PUT /sessions/{id}/assign-doctor?mode=...`, then navigates to `/confirmation`.

### 1.5 Database Architecture (`VERIFIED`)
- SQLAlchemy ORM (`backend/app/db/database.py`) using `Base.metadata.create_all(bind=engine)` at startup (no Alembic or SQL migration scripts exist).
- Currently configured in `backend/.env` as `sqlite:///./medikiosk.db`.
- `backend/requirements.txt` includes `psycopg[binary]>=3.2.0` so `DATABASE_URL` can point to PostgreSQL, though no PostgreSQL-specific types (`JSONB`), migrations, or connection pool tuning exist.

### 1.6 Deployment Architecture (`VERIFIED`)
- **Frontend:** Deployed on Vercel (`frontend/vercel.json` SPA rewrite, `frontend/.vercel/project.json` project `medisetu-frontend`), pointing `VITE_API_BASE_URL` to `https://medikiosk-1ueh.onrender.com`.
- **Backend (original `main` branch):** Single Python service on Render (`$PORT`), containing FastAPI + PaddleOCR + PyTorch + sentence-transformers in one `requirements.txt`.
- **Backend (`version-2` branch):** Docker Compose (`docker-compose.yml`) splits into 3 containers on bridge network `medisetu-net`: `backend` (`:8000`), `ocr-service` (`:8001`), and `semantic-service` (`:8002`) with named volumes `medikiosk-data` and `huggingface-cache`.

---

## 2. Target Architecture Design (Phase 2)

### 2.1 Logical Architecture

```text
+-----------------------------------+
|  React Frontend (Preserved)       |
|  - Existing routes & UX           |
|  - Minor bugfix: authenticated    |
|    document preview fetch/blob    |
+-----------------+-----------------+
                  | HTTPS (REST + JSON / FormData)
                  v
+-------------------------------------------------------------------+
|  Node.js + Express Backend (backend-node/)                        |
|  - Auth & RBAC Middleware (Doctor JWT, Admin JWT, Patient Token)  |
|  - Input Validation (Zod) & Centralized Error Handling            |
|  - Rate Limiting, Helmet, CORS, Structured Logging (Pino)         |
|  - Deterministic Clinical Conversation Engine & Summary Merger      |
|    (or thin HTTP/module parity preserving exact clinical contracts)|
|  - AI Integration Layer (ai/ gateway):                            |
|      * Timeouts, safe retries, circuit/health checks,             |
|        key isolation, response normalization                      |
+---+--------------------+--------------------+---------------------+
    |                    |                    |
    | Prisma / pg        | HTTPS (API key     | Internal Private HTTP
    | (Transactions)     |  server-side only) | (Docker network / private URL)
    v                    v                    +----------------------+
+---------------+   +----------------+        |                      |
| PostgreSQL 16 |   | External APIs  |        v                      v
| - Normalized  |   | - Sarvam AI    |  +--------------+    +------------------+
|   tables +    |   |   STT REST API |  | Python OCR   |    | Python Semantic  |
|   JSONB       |   | - Edge TTS /   |  | Service      |    | Analysis Service |
| - Audit logs  |   |   TTS provider |  | (PaddleOCR   |    | (PyTorch CPU +   |
| - Migrations  |   | - Supabase /   |  |  3.x / PyMuPDF|   |  MiniLM-L12-v2)  |
+---------------+   |   local/S3     |  +--------------+    +------------------+
                    |   storage      |
                    +----------------+
```

### 2.2 Architecture Decisions & Justifications

1. **JavaScript vs. TypeScript (`backend-node/`):**
   - **Recommendation:** **JavaScript (ESM / Node 20+)** initially, as requested, with JSDoc type annotations and strict **Zod** runtime schemas at API and AI service boundaries.
   - **Justification:** The existing React frontend (`src/**/*.jsx`, `.js`) is plain JavaScript with no TypeScript build pipeline, and the user explicitly requested *"JavaScript initially, unless the existing codebase or technical requirements strongly justify TypeScript"*. Using JavaScript + Zod + Prisma Client (which generates full `.d.ts` IDE intellisense even in JS projects) eliminates build-step complexity while maintaining strict runtime payload validation.
2. **PostgreSQL Access: `pg` vs. `Prisma`:**
   - **Recommendation:** **Prisma ORM** (`@prisma/client` + `prisma` CLI) with `pg` adapter / native PostgreSQL driver.
   - **Justification:** MediSetu has 10+ relational clinical tables with strict foreign keys, unique constraints, role-scoped queries, transactional writes (e.g., document upload + audit log, summary generation + red-flag persistence), and needs repeatable schema migrations (`prisma migrate deploy`) that replace SQLAlchemy's `create_all()`. Prisma gives declarative schema management, native `Json` (`JSONB` in PostgreSQL) support, safe parameterized queries preventing SQL injection, and straightforward `$transaction` support, while allowing `$queryRaw` if custom SQL is ever needed.
3. **Python OCR & Semantic Services: Keep Separate vs. Combine?**
   - **Recommendation:** **Keep OCR and Semantic Analysis as SEPARATE Python microservices** (never inside the Node.js container, and not merged into one Python container).
   - **Justification (verified from codebase & measured footprints):**
     - **Dependency isolation:** `semantic-service` requires `torch` (~510 MB) + `transformers` (~105 MB) + `sentence-transformers` + `huggingface` model (~458 MB). `ocr-service` requires `paddlepaddle` + `paddleocr` + `opencv-python-headless` (~112 MB) + `PyMuPDF` (~53 MB) + system libs (`libgl1`, `libglib2.0-0`, `libgomp1`). Combining them creates a >1.5–2 GB image and >1 GB RAM footprint.
     - **Different scaling & lifecycle:** `semantic-service` is invoked synchronously on short text strings (<2000 chars, ~20–50 ms inference once loaded) with a 4s timeout; `ocr-service` performs CPU/RAM-heavy PDF rendering and image processing (up to 120s timeout) and only runs when documents are uploaded.
     - **Independent deployment on free/low-cost tiers:** Keeping them separate lets `backend-node` + PostgreSQL run on a small 256–512 MB Node host while offloading `ocr-service` and `semantic-service` to dedicated containers, on-demand workers, or separate free/low-cost compute tiers (e.g., Hugging Face Spaces / separate Render/Railway services / local host).
4. **AI Integration Layer in Node.js (`backend-node/src/services/ai/`):**
   - Centralizes HTTP clients (`undici` / `fetch` with `AbortSignal.timeout`), request validation (Zod), response normalization, structured logging (correlation IDs, latency, status — **never logging PII/PHI or API keys**), health probes (`/health` aggregation), and safe retry policies:
     - **Idempotent reads/health/inference** (`semantic-service /predict`, `tts`): bounded 1 retry on transient network/502/503 errors.
     - **Non-idempotent or heavy uploads** (`ocr-service /process`, `sarvam /speech-to-text`): **no automatic blind retries** on 4xx/timeout to avoid duplicating heavy OCR CPU work or double-billing external STT calls; only retry on immediate connection-refused before upload if safe.
5. **Conversation State Persistence (Fixing the `_managers` Bug):**
   - Move active dialogue state out of process memory (`_managers`) into PostgreSQL (`consultation_sessions` / `dialogue_state` JSONB column or `conversation_turns` table) so Express remains completely stateless across restarts and horizontal replicas.
6. **Deterministic Clinical Logic Preservation:**
   - Preserve the exact ontology fields, question bank (`en`, `hi`, `bn`, `mr`), AYUSH mode questions, adaptive branching rules, red-flag patterns/negation guards, clinical entity extraction, and summary merger provenance/conflict rules without silently altering thresholds (`SEMANTIC_RED_FLAG_THRESHOLD = 0.70`) or medical disclaimers.
