# MediKiosk Verification & Testing Report

All verification commands below were executed directly inside `d:\medikiosk_alpha\MediKiosk-Rebuild` after the final code edits.

---

## 1. Summary of Executed Automated Suites

| Suite / Check | Command & Location | Result | Notes & Scope |
|---|---|---|---|
| **Node.js Backend (Vitest + Supertest)** | `npm test` in `backend-node/` | **7 passed** (2 files) in 3.81s | Uses in-memory Prisma test double (`tests/helpers/mockPrisma.js`), mocked fetch AI gateway, and in-memory storage mock. Live PostgreSQL was not connected (see Section 2). |
| **Python AI Bridge (`pytest`)** | `python -m pytest -v` in `ai-bridge/` | **6 passed** in 41.34s | Tests `bridge_app.main` via FastAPI `TestClient` against real `backend/ai/` modules (`allopathy`, `ayush`, red-flag detection, deterministic summary/timeline, mock WAV ASR, monkeypatched `EdgeTTSProvider`). Semantic microservice network lookup logged warning `[Errno 11001]` because `semantic-service` container is not running locally; deterministic red-flag detection succeeded. |
| **Preserved AI: ASR Tests** | `pytest ai/asr/tests` in `backend/` | **44 passed, 1 skipped** in 0.32s | Unchanged original test suite. 1 skipped test is the optional live Sarvam test requiring `SARVAM_API_KEY`. |
| **Preserved AI: Conversation Tests** | `pytest ai/conversation/tests` in `backend/` | **368 passed** in 36.26s | Unchanged original test suite. |
| **Preserved AI: Summary Tests** | `pytest ai/summary/tests` in `backend/` | **31 passed** in 0.23s | Unchanged original test suite. |
| **Preserved AI: TTS Tests** | `pytest ai/tts/tests` in `backend/` | **36 passed** in 1.19s | Unchanged original test suite. |
| **Prisma Schema Validation** | `npx prisma validate` in `backend-node/` | **Exit 0** (with `DATABASE_URL` env var) | Exits 1 with P1012 when `DATABASE_URL` is unset (no `.env` secrets committed). |
| **React Frontend Build (`vite build`)** | `npm run build` in `frontend/` | **Exit 0** (74 modules, 342ms) | Produces `frontend/dist/index.html`, JS (`385.33 kB`), and CSS (`94.82 kB`). |
| **Frontend Branding Scan** | Python walk of `frontend/` (excl. `node_modules`, `dist`, `package-lock.json`) | **0 remaining `MediSetu` matches** | `medisetu-logo.png` renamed to `medikiosk-logo.png`. |
| **Git Disconnection Check** | `.git` existence check in `MediKiosk-Rebuild` | **`False`** | No `.git` directory or GitHub remotes exist. |

---

## 2. Test Coverage Breakdown (`backend-node/tests/`)

1. **`tests/aiServices.test.js` (5 tests — PASSED):**
   - Server-side `SARVAM_API_KEY` header transmission (`api-subscription-key`) and `saaras:v3` STT call normalization.
   - Offline fallback to `ai-bridge/asr/transcribe` (`MockASRProvider`) when key is `"mock*"` or missing.
   - Timeout handling converting aborted AI requests into HTTP `503 ServiceUnavailableError`.
   - OCR payload normalization & upstream error status mapping (`502 BadGatewayError`).
   - Semantic red-flag prediction parsing and multi-service `/health` aggregation.

2. **`tests/apiWorkflow.test.js` (2 integration tests — PASSED):**
   - Complete end-to-end clinical flow: `/` & `/health` branding -> Aadhaar registration & idempotent lookup -> session creation & SHA-256 patient token -> cross-patient `403` isolation -> doctor assignment (`?mode=allopathy`) -> pre-consent capture rejection (`403`) -> consent recording -> ASR upload -> TTS MP3 synthesis -> stateless conversation start & red-flag detection with `dialogueState` and `redFlags` persistence -> document upload -> OCR processing -> `/extracted` JSON -> `/session/:id/timeline` -> deterministic `/summaries/session/:id/generate` -> physician JWT login -> cross-doctor case review `403` isolation -> physician case review & authenticated `GET /documents/:id/file` PDF stream (and unauthenticated `401` block) -> summary status transition to `accepted` -> consent revocation blocking subsequent `POST /responses/` (`403`) -> admin JWT patient listing -> `auditLogs` verification.
   - OCR failure resilience test: upstream OCR `503` marks `document.processingStatus = "failed"` and returns `503`.

---

## 3. Capabilities Requiring Live External Credentials / Running Services (Not Executed Live)

The following end-to-end paths could not be executed against live external services in this isolated local environment and require configuration by the project owner:

1. **Live PostgreSQL 16 Migration & Queries (`npx prisma migrate deploy` / `node prisma/seed.js`):**
   - PostgreSQL 16 is running locally on `localhost:5432` (`pg_isready` succeeds), but requires owner credentials in `backend-node/.env`.
2. **Live Sarvam AI Saaras v3 Transcription:** Requires a non-mock `SARVAM_API_KEY`.
3. **Live Edge TTS Network Synthesis:** `edge-tts` synthesis tests use mocked providers; live speech generation requires internet access to Microsoft Edge TTS endpoints.
4. **Live PaddleOCR Microservice (`services/ocr-service`):** Port `8001` service was not started during offline verification.
5. **Live Semantic Red-Flag Microservice (`services/semantic-service`):** Port `8002` SentenceTransformer service was not started during offline verification.
6. **Live Supabase Storage Upload/Download:** Document binary tests used an in-memory storage mock; production object storage requires `SUPABASE_URL` and `SUPABASE_SERVICE_KEY`.
