# MediSetu — Project Status Audit

**Audit Date:** 2026-12-09  
**Repository Root:** `d:\medikiosk_alpha\medikiosk`  
**Active Branch Audited:** `version-2` (`7a95acd4c13bef87c0181557292f4222acaac96c`)  
**Other Branches Present:** `main` (`c5e11b6`), `origin/feature-ai` (`ca96901` — 12 unmerged early commits superseded by `main`/`version-2` refactors), `origin/feature-ai-integration` (`e45a9d0`), `origin/module-c-integration` (`0dcbcd2`), `origin/ocr-module` (`17a0879`).  
**Constraint:** Read-only audit; no existing project files modified.

---

## 1. What the Project Currently Does

MediSetu (recently renamed from MediKiosk in commit `7a95acd`) is an AI-assisted clinical intake and pre-consultation workflow platform with two user-facing portals:

1. **Patient Kiosk Flow (`/`, `/identify`, `/consent`, `/mode`, `/interview`, `/documents`, `/processing`, `/confirmation`)**
   - Supports 4 languages: English (`en`), Hindi (`hi`), Bengali (`bn`), and Marathi (`mr`).
   - Captures patient demographics + 12-digit Aadhaar (mock identity bootstrap), creates a consultation session with a short-lived opaque token, records DPDP-style capture/sharing consent, lets the patient choose consultation mode (`allopathy` or `ayush`), conducts an adaptive multilingual clinical interview (touch, text, or voice via Sarvam AI ASR, with Edge TTS audio output and real-time red-flag safety alerting), uploads medical documents (prescriptions, lab reports, discharge summaries) to Supabase Storage, triggers OCR + clinical entity extraction, generates a deterministic clinical summary, and routes the session to an active physician in the chosen department.
2. **Physician Clinical Review Portal (`/doctor/login`, `/doctor`, `/doctor/session/:sessionId`, `/doctor/sessions/:sessionId/edit-summary`)**
   - Authenticates physicians with JWTs (`doctor_id` + password), lists assigned sessions, displays patient demographics, structured clinical summaries, red-flag evidence, extracted document findings (medications, labs, diagnoses, procedures), and raw interview responses, and allows the physician to edit, accept, or reject the summary.

---

## 2. Feature Implementation Matrix

| Feature / Workflow | Status | Actual Implementation & Evidence |
| --- | --- | --- |
| **Multilingual UI & Kiosk Shell (en, hi, bn, mr)** | **VERIFIED** | `frontend/src/i18n/index.js`, `languages.js`, `locales/{en,hi,bn,mr}.json`. Static code inspection confirms full translations and language selection in `Welcome.jsx`. Runtime frontend build/UI not executed in browser (`NEEDS TESTING` end-to-end). |
| **Patient Bootstrap & Aadhaar Lookup** | **VERIFIED** | `POST /patients/` (`backend/app/api/patients.py`) creates or returns an existing patient by 12-digit Aadhaar. Tested in `backend/tests/test_api.py` (91/92 tests pass). |
| **ABDM / ABHA Real Identity Verification** | **NOT IMPLEMENTED** | Explicitly noted in `patients.py` lines 234–235: *"Actual ABDM/ABHA identity verification is not implemented here; this remains the project's demo/mock identity flow."* |
| **Consultation Session & Opaque Patient Token Auth** | **VERIFIED** | `POST /sessions/` (`backend/app/api/sessions.py`) generates a 32-byte `secrets.token_urlsafe` token, stores only its SHA-256 hash (`session_token_hash`) with 60-minute expiry (`session_token_expires_at`), and verifies via `X-Patient-Session-Token`. Tested in `test_api.py`. |
| **Patient Consent Capture & Enforcement** | **VERIFIED** | `POST /consents/` and `GET /consents/session/{id}` (`backend/app/api/consent.py`). `responses.py` and `documents.py` enforce `capture_consent == True` and `revoked == False`. Tested in `test_api.py`. |
| **Patient Consent Revocation UI** | **PARTIALLY VERIFIED** | Backend `PUT /consents/session/{id}/revoke` and `consentService.js:revokeConsent()` exist and pass backend tests (`test_api.py`), but no React page/component invokes `revokeConsent()`. |
| **Physician & Admin JWT Auth + RBAC** | **VERIFIED** | `POST /auth/login` (Argon2 via `pwdlib`), `POST /auth/admin/login` (env credentials), HS256 JWTs (`60m` TTL) in `backend/app/api/auth.py`. `_seed_default_doctors()` in `main.py` seeds 2 default physicians (`General Medicine`, `AYUSH`). Tested in `test_api.py`. |
| **Consultation Mode Routing (`allopathy` / `ayush`)** | **VERIFIED** | `PUT /sessions/{id}/assign-doctor?mode=...` routes `allopathy` → `General Medicine` and `ayush` → `AYUSH`. Called from both `ModeSelection.jsx` and `Processing.jsx`. |
| **Adaptive Clinical Interview (Allopathy & AYUSH)** | **VERIFIED** | `backend/ai/conversation/` (`ontology.py`, `question_bank.py`, `dialogue_state.py`, `adaptive_questioning.py`, `ayush_mode.py`, `dialogue_manager.py`) + `backend/app/api/conversations.py`. **368/368** tests in `ai/conversation/tests` pass. **Caveat:** `_managers` in `conversations.py` is in-memory only (state lost on restart or multi-worker). |
| **Voice Input (Sarvam AI ASR + Mock Fallback)** | **PARTIALLY VERIFIED** | `VoiceButton.jsx` records `audio/webm` via `MediaRecorder` and calls `/asr/pre-session` or `/asr/transcribe`. `backend/ai/asr/sarvam_asr.py` calls `https://api.sarvam.ai/speech-to-text` (`saaras:v3`). **44/44** offline unit tests pass (1 live test skipped). **Defect:** `test_api.py::test_asr_provider_can_be_mocked` **FAILS** because `asr.py:51` passes `api_key=...` to `SarvamASRProvider(api_key=api_key)`, breaking the test's `FakeProvider()` double and because `asr.py` prioritizes `dotenv_values(ENV_FILE)` over `os.getenv`. Live Sarvam transcription `NEEDS TESTING` against real audio. |
| **Text-to-Speech (Edge TTS)** | **PARTIALLY VERIFIED** | `POST /tts/synthesize` wraps `edge-tts` (`backend/ai/tts/edge_tts.py`) for `hi-IN`, `en-IN`, `mr-IN`, `bn-IN`. **36/36** offline unit tests pass. Unofficial Microsoft Edge protocol; requires internet; temp MP3 files in `/tmp/medisetu_tts` are never deleted after streaming. |
| **Hybrid Red-Flag Screening (Rules + Semantic)** | **VERIFIED** (Local/Offline) / **NEEDS TESTING** (HTTP Service) | `RedFlagDetector` in `backend/ai/conversation/red_flags.py` runs deterministic multilingual patterns + negation/third-person guards first, then falls back to `SEMANTIC_SERVICE_URL/predict` (4s timeout) or local `SentenceTransformer` (`paraphrase-multilingual-MiniLM-L12-v2`). Tested in `ai/conversation/tests` (368 passed). |
| **Document Upload & Supabase Storage** | **PARTIALLY VERIFIED** | `POST /documents/` validates file (`file_validator.py`) and uploads to Supabase bucket `medical-documents` (`storage_service.py`). Tested in `test_api.py` with monkeypatched storage. **Defect:** `storage_service.py` calls `create_client()` at module import time, causing startup failure if Supabase credentials are missing/invalid. |
| **Document OCR & Clinical Entity Extraction** | **BROKEN** (in `ocr-service` container) / **PARTIALLY VERIFIED** (codebase) | `backend/app/services/ocr_service.py` calls `OCR_SERVICE_URL/process` (120s timeout) with fallback to local `ai.ocr.pipeline.process_document`. **Critical Defect:** `services/ocr-service/requirements.txt` pins `paddlepaddle==2.6.2` and `paddleocr>=2.7.0,<3.0.0`, while `ocr_engine.py` uses PaddleOCR 3.x APIs (`self.ocr.predict(...)`, `text_det_limit_side_len`, `rec_texts`, `rec_scores`, `rec_polys`). Additionally, `paddlepaddle`/`paddleocr` are not installed in `backend/.venv`, and `backend/tests/ocr/test_full_pipeline.py` references a missing `test_documents/medisetu_b2_medical_test.pdf`. |
| **Handwritten OCR (TrOCR)** | **NOT IMPLEMENTED** (in API pipeline) | Standalone CLI prototypes exist in `handwritten_ocr/` (`handwritten_ocr.py`, `trocr_lines.py`, `line_detector.py`) using `microsoft/trocr-base-handwritten`, but they are not imported by `pipeline.py` or any API endpoint, and `torch`/`transformers` are absent from `services/ocr-service/requirements.txt`. |
| **Medical Timeline** | **PARTIALLY VERIFIED** | `GET /documents/session/{id}/timeline` (`timeline_service.py`) extracts dates from `Document.extracted_data`. Tested via `summary_service` integration in `test_api.py`; frontend does not call the timeline endpoint directly (renders `sections.timeline` from `summary.content`). |
| **Deterministic Clinical Summary & Merger** | **VERIFIED** | `POST /summaries/session/{id}/generate` (`summary_service.py` + `ai/summary/`) merges persisted `responses`, completed `documents`, and timeline into `ClinicalCaseSheet` JSON with provenance and conflict tracking. **31/31** unit tests in `ai/summary/tests` pass and `test_api.py` verifies persistence/review. |
| **LLM / Qwen Narrative Summary Generation** | **NOT IMPLEMENTED** | Referenced in `summary_service.py` docstring (*"for the later physician-readable/Qwen generation layer"*), but no LLM client, prompt, or endpoint exists anywhere in the repository. |
| **Doctor Dashboard & Case Review** | **PARTIALLY VERIFIED** | `Dashboard.jsx`, `SessionReview.jsx`, `EditSummary.jsx` implement login, session list, summary editing, and accept/reject (`PUT /summaries/{id}`). **Defects:** (1) `SessionReview.jsx:2188` opens `GET /documents/{id}/file` via `window.open(...)` without a Bearer JWT, which always fails with HTTP 401; (2) `EditSummary.jsx:568` sign-out does not clear `doctorAccessToken`; (3) `SessionReview.jsx:1571` renders `patient?.phone`, which does not exist in `Patient` model/schema; (4) `Dashboard.jsx` renders `Patient #{id}` instead of fetched `patient.name` and performs N+1 requests. |
| **Docker & Multi-Service Compose Deployment** | **BROKEN / NEEDS TESTING** | `docker-compose.yml` defines `backend`, `ocr-service`, `semantic-service`, but Docker is not installed locally (`docker.exe` absent), `ocr-service` has the PaddleOCR 2.x/3.x API mismatch, and `.webp` upload handling is inconsistent across `app/main.py` vs `document_preprocessor.py`. |

---

## 3. Broken / Failing / Unverified Findings Summary

1. **BROKEN — `test_asr_provider_can_be_mocked` in `backend/tests/test_api.py`:** Fails (HTTP 502) because `app/api/asr.py:51` instantiates `SarvamASRProvider(api_key=api_key)` while the test monkeypatches `SarvamASRProvider` with a zero-arg `FakeProvider`.
2. **BROKEN — `services/ocr-service` PaddleOCR version mismatch:** `services/ocr-service/requirements.txt` pins `paddleocr>=2.7.0,<3.0.0`, which is incompatible with `ocr_engine.py`'s PaddleOCR 3.x constructor kwargs and `.predict()` dict output (`rec_texts`/`rec_scores`/`rec_polys`).
3. **BROKEN — Doctor "View Report" button (`SessionReview.jsx:2188`):** `window.open("${apiBase}/documents/${document.id}/file")` omits the `Authorization: Bearer <token>` header required by `GET /documents/{document_id}/file`, yielding HTTP 401.
4. **BROKEN — `.webp` document mismatch:** `services/ocr-service/app/main.py:72` explicitly allows `.webp`, but `document_preprocessor.py:7` only accepts `{".jpg", ".jpeg", ".png"}` and `.pdf`, and `file_validator.py` rejects `.webp`.
5. **PARTIALLY VERIFIED / FRAGILE — `conversations.py` in-memory `_managers`:** Active interview state lives only in a Python process dict (`_managers[session_id]`). Any server restart, crash, or multi-worker deployment breaks mid-interview `/conversation/answer` and `/conversation/{id}/next` calls with HTTP 404.
6. **PARTIALLY VERIFIED / FRAGILE — `storage_service.py` eager initialization:** `create_client(settings.supabase_url, settings.supabase_service_key)` runs at module import time; empty or malformed env vars prevent the entire FastAPI app from booting.
7. **PARTIALLY VERIFIED — Temp file leaks:** `ocr/pipeline.py` writes `prepared/` and `processed/` directories in CWD without cleanup; `edge_tts.py` writes MP3 files to `/tmp/medisetu_tts/` without cleanup after `FileResponse`.
8. **UNVERIFIED (`NEEDS TESTING`) — Live external integrations & full UI:** Live Sarvam STT API, live Supabase Storage upload/download, live Edge TTS network synthesis, live `ocr-service` + `semantic-service` HTTP calls, and React frontend runtime/build (`vite build`).

---

## 4. Current Technology Stack (Verified from Manifests & Code)

| Layer | Technology | Version / Details |
| --- | --- | --- |
| **Frontend** | React + Vite + React Router DOM | `react` (`latest`), `react-dom` (`latest`), `react-router-dom@^7.18.3`, `vite` (`latest`); custom i18n (`en`, `hi`, `bn`, `mr`), plain CSS; deployed on Vercel (`vercel.json`) |
| **Backend API** | Python + FastAPI + Uvicorn | `fastapi>=0.115.0` (venv `0.141.1`), `uvicorn[standard]>=0.30.0`, `pydantic>=2.10.0`, `httpx>=0.26.0,<0.29.0` |
| **Database & ORM** | SQLite (active local) + SQLAlchemy | `SQLAlchemy>=2.0.30`, `psycopg[binary]>=3.2.0`; local `backend/medikiosk.db` (`sqlite:///./medikiosk.db`) |
| **Auth & Security** | PyJWT + pwdlib (Argon2) + SHA-256 | `PyJWT>=2.9.0` (HS256, 60m), `pwdlib[argon2]>=0.2.0`, SHA-256 hashed 32-byte opaque patient session tokens |
| **Object Storage** | Supabase Storage | `supabase>=2.13.0` (`medical-documents` bucket) |
| **Speech Recognition (ASR)** | Sarvam AI REST API + MockASR | `https://api.sarvam.ai/speech-to-text`, model `saaras:v3`, `mode=transcribe` |
| **Text-to-Speech (TTS)** | `edge-tts` | `edge-tts>=7.0.0` (unofficial Edge Read Aloud client; `hi-IN`, `en-IN`, `mr-IN`, `bn-IN`) |
| **Document OCR Service** | FastAPI + PaddleOCR + OpenCV + PyMuPDF | `paddlepaddle==2.6.2`, `paddleocr>=2.7.0,<3.0.0` (mismatched with 3.x code), `opencv-python-headless`, `PyMuPDF` |
| **Semantic Red-Flag Service** | FastAPI + PyTorch + sentence-transformers | `sentence-transformers==3.4.1` (venv `6.0.1`), `transformers>=4.40.0`, CPU-only `torch`, model `sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2` |
| **Test Suite** | Pytest + FastAPI TestClient | `pytest` (`9.1.1` in `.venv`): 44+368+31+36 = 479 AI unit tests pass (1 skipped); 91/92 `test_api.py` tests pass |
