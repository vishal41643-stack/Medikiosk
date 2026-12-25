# MediSetu — Database Audit & Proposed PostgreSQL Schema

**Audit Status:** `VERIFIED` against `backend/app/models/*.py`, `backend/app/db/database.py`, and `backend/medikiosk.db` (SQLite, 94,208 bytes).

---

## 1. Existing Database Audit

### 1.1 Database Engine & Lifecycle
- **Engine:** SQLAlchemy 2.x (`app/db/database.py`) using synchronous `create_engine(url, pool_pre_ping=True)`.
- **Active Local Configuration:** `DATABASE_URL="sqlite:///./medikiosk.db"` (`backend/.env`).
- **Docker Compose Configuration:** `DATABASE_URL=sqlite:////app/data/medikiosk.db` stored in volume `medikiosk-data`.
- **Migrations:** **NOT IMPLEMENTED.** Tables are created via `Base.metadata.create_all(bind=engine)` on FastAPI import. No Alembic or SQL migration history exists; altering columns requires manual DB recreation or custom scripts.
- **Seed Data:** `app/main.py:_seed_default_doctors()` inserts two default doctors on startup if missing (`Dr. Rajesh Sharma` / General Medicine; `Dr. Ananya Verma` / AYUSH) with hardcoded password `"doctor123"`.

### 1.2 Existing Tables, Columns, Constraints & Row Counts (`medikiosk.db`)

| Table | Rows in `medikiosk.db` | Columns & Types | Keys, Indexes & Constraints | Notes / Gaps |
| --- | --- | --- | --- | --- |
| `patients` | 2 | `id` (INT PK), `name` (VARCHAR NOT NULL), `age` (INT NOT NULL), `gender` (VARCHAR NOT NULL), `aadhaar` (VARCHAR(12) NOT NULL), `created_at` (DATETIME DEFAULT CURRENT_TIMESTAMP) | PK `id`; UNIQUE INDEX `ix_patients_aadhaar`; INDEX `ix_patients_id` | Aadhaar stored in plaintext; no `updated_at`; `SessionReview.jsx` references `patient.phone` which does not exist. |
| `doctors` | 1 | `id` (INT PK), `name` (VARCHAR NOT NULL), `specialization` (VARCHAR), `department` (VARCHAR), `password_hash` (VARCHAR NOT NULL), `role` (VARCHAR NOT NULL default `'physician'`), `is_active` (BOOLEAN NOT NULL default True), `created_at` (DATETIME) | PK `id`; INDEX `ix_doctors_id` | Only `id` is used for login (no unique email/username); default password `doctor123`. |
| `sessions` | 4 | `id` (INT PK), `patient_id` (INT FK NOT NULL), `doctor_id` (INT FK nullable), `status` (VARCHAR NOT NULL default `'active'`), `session_token_hash` (VARCHAR), `session_token_expires_at` (DATETIME), `created_at` (DATETIME) | PK `id`; FK `patient_id → patients.id`; FK `doctor_id → doctors.id`; UNIQUE INDEX `ix_sessions_session_token_hash`; INDEX `ix_sessions_id` | Missing indexes on `patient_id` and `doctor_id`; no `mode` (`allopathy`/`ayush`) or `complaint` column; no `dialogue_state` persistence (`_managers` is in-memory!). |
| `consents` | 2 | `id` (INT PK), `session_id` (INT FK NOT NULL), `capture_consent` (BOOLEAN NOT NULL), `sharing_consent` (BOOLEAN NOT NULL), `language` (VARCHAR), `revoked` (BOOLEAN NOT NULL), `revoked_at` (DATETIME), `created_at` (DATETIME) | PK `id`; FK `session_id → sessions.id` | Missing `UNIQUE (session_id)` constraint in DB (enforced only in application code). |
| `responses` | 5 | `id` (INT PK), `session_id` (INT FK NOT NULL), `question` (TEXT NOT NULL), `answer` (TEXT NOT NULL), `input_type` (VARCHAR NOT NULL), `language` (VARCHAR), `created_at` (DATETIME) | PK `id`; FK `session_id → sessions.id` | Missing `question_id` / `field_id` columns (so `summary_service.py` uses fragile substring matching on question text!). Missing index on `session_id`. |
| `documents` | 1 | `id` (INT PK), `patient_id` (INT FK NOT NULL), `session_id` (INT FK nullable), `filename` (VARCHAR NOT NULL), `document_type` (VARCHAR NOT NULL), `file_path` (VARCHAR NOT NULL), `processing_status` (VARCHAR NOT NULL default `'uploaded'`), `ocr_text` (TEXT), `extracted_data` (TEXT JSON string), `confidence` (FLOAT), `created_at` (DATETIME), `updated_at` (DATETIME) | PK `id`; FK `patient_id → patients.id`; FK `session_id → sessions.id` | `extracted_data` stored as raw `TEXT` instead of `JSONB`; missing indexes on `session_id` and `patient_id`; no `error_message` or `storage_provider` column. |
| `summaries` | 1 | `id` (INT PK), `session_id` (INT FK NOT NULL), `content` (TEXT NOT NULL JSON string), `status` (VARCHAR NOT NULL default `'draft'`), `created_at` (DATETIME), `updated_at` (DATETIME) | PK `id`; FK `session_id → sessions.id` | `content` stored as `TEXT` instead of `JSONB`; missing `UNIQUE (session_id)` constraint in DB; no `reviewed_by_doctor_id` / `reviewed_at` audit columns. |

### 1.3 Critical Data-Model Gaps Identified
1. **No `audit_logs` table:** No immutable trail of physician access, summary edits/approvals, consent revocation, or failed auth attempts.
2. **No `red_flags` persistence table (or structured column):** Red flags are only returned live during `/conversation/answer` and recomputed on the fly inside `summary_service.py`.
3. **No conversation state persistence:** `DialogueManager` state (`complaint`, `mode`, `collected_fields`, `turns`) is held only in `_managers` RAM in `conversations.py`.
4. **Missing foreign key `ON DELETE` rules & missing FK indexes** on `sessions(patient_id)`, `sessions(doctor_id)`, `responses(session_id)`, `documents(session_id)`, `consents(session_id)`, `summaries(session_id)`.
5. **No `JSONB`:** Both `documents.extracted_data` and `summaries.content` are serialized JSON strings in `TEXT` columns.

---

## 2. Proposed PostgreSQL Schema (Phase 3 Design)

Designed as a **fresh PostgreSQL schema** (no old data migration unless requested) using **Prisma ORM** with PostgreSQL native `JSONB` for variable AI payloads and normalized relational tables for core clinical entities.

### 2.1 Candidate Entity Evaluation (Justification Based on Existing Workflows)
- **Included:** `patients`, `doctors`, `sessions`, `consents`, `responses`, `documents`, `summaries`, `red_flags`, `audit_logs`.
- **Merged / Represented via JSONB rather than excessive joins:**
  - `dialogue_state` (`JSONB` on `sessions`): stores active `DialogueManager` state (`complaint`, `mode`, `language`, `collected_fields`, `current_question_id`, `turns`) so the Node.js API is stateless.
  - `medical_history`, `symptoms`, `medications`, `allergies`, `clinical_summaries` sections: variable structured clinical arrays extracted by OCR or generated by deterministic summary merger are stored inside `documents.extracted_data` (`JSONB`) and `summaries.content` (`JSONB`), preserving exact compatibility with `ClinicalCaseSheet` and `SessionReview.jsx` / `EditSummary.jsx`.
- **Excluded:** Generic `users` table (separate `patients` and `doctors` tables preserve existing integer IDs, Aadhaar-based kiosk bootstrap, and doctor-ID login without breaking API contracts).

### 2.2 Proposed PostgreSQL DDL / Prisma Structure

```sql
-- 1. Patients
CREATE TABLE patients (
    id            SERIAL PRIMARY KEY,
    name          VARCHAR(100) NOT NULL,
    age           INTEGER NOT NULL CHECK (age >= 0 AND age <= 150),
    gender        VARCHAR(32) NOT NULL,
    aadhaar       CHAR(12) NOT NULL UNIQUE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Doctors
CREATE TABLE doctors (
    id             SERIAL PRIMARY KEY,
    name           VARCHAR(150) NOT NULL,
    specialization VARCHAR(150),
    department     VARCHAR(100),
    password_hash  TEXT NOT NULL,
    role           VARCHAR(32) NOT NULL DEFAULT 'physician',
    is_active      BOOLEAN NOT NULL DEFAULT TRUE,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_doctors_dept_active ON doctors (department, is_active);

-- 3. Consultation Sessions (includes stateless dialogue_state JSONB)
CREATE TABLE sessions (
    id                       SERIAL PRIMARY KEY,
    patient_id               INTEGER NOT NULL REFERENCES patients(id) ON DELETE RESTRICT,
    doctor_id                INTEGER REFERENCES doctors(id) ON DELETE SET NULL,
    status                   VARCHAR(32) NOT NULL DEFAULT 'active'
                             CHECK (status IN ('active', 'completed', 'cancelled')),
    mode                     VARCHAR(32) CHECK (mode IN ('allopathy', 'ayush')),
    language                 VARCHAR(10) DEFAULT 'en',
    chief_complaint          VARCHAR(64),
    dialogue_state           JSONB,
    session_token_hash       CHAR(64) UNIQUE,
    session_token_expires_at TIMESTAMPTZ,
    created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at               TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_sessions_patient_id ON sessions (patient_id);
CREATE INDEX idx_sessions_doctor_id ON sessions (doctor_id);
CREATE INDEX idx_sessions_status ON sessions (status);

-- 4. Patient Consents (1:1 with session)
CREATE TABLE consents (
    id              SERIAL PRIMARY KEY,
    session_id      INTEGER NOT NULL UNIQUE REFERENCES sessions(id) ON DELETE CASCADE,
    capture_consent BOOLEAN NOT NULL DEFAULT FALSE,
    sharing_consent BOOLEAN NOT NULL DEFAULT FALSE,
    language        VARCHAR(16),
    revoked         BOOLEAN NOT NULL DEFAULT FALSE,
    revoked_at      TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Interview Responses
CREATE TABLE responses (
    id          SERIAL PRIMARY KEY,
    session_id  INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    question_id VARCHAR(128),
    field_id    VARCHAR(128),
    question    TEXT NOT NULL,
    answer      TEXT NOT NULL,
    input_type  VARCHAR(32) NOT NULL,
    language    VARCHAR(16),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_responses_session_id ON responses (session_id, id);

-- 6. Medical Documents & OCR Results
CREATE TABLE documents (
    id                SERIAL PRIMARY KEY,
    patient_id        INTEGER NOT NULL REFERENCES patients(id) ON DELETE RESTRICT,
    session_id        INTEGER REFERENCES sessions(id) ON DELETE CASCADE,
    filename          VARCHAR(255) NOT NULL,
    document_type     VARCHAR(64) NOT NULL
                      CHECK (document_type IN ('prescription', 'lab_report', 'discharge_summary', 'other')),
    file_path         TEXT NOT NULL,
    processing_status VARCHAR(32) NOT NULL DEFAULT 'uploaded'
                      CHECK (processing_status IN ('uploaded', 'processing', 'ocr_complete', 'extracted', 'completed', 'failed')),
    ocr_text          TEXT,
    extracted_data    JSONB,
    confidence        DOUBLE PRECISION,
    error_message     TEXT,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_documents_session_id ON documents (session_id);
CREATE INDEX idx_documents_patient_id ON documents (patient_id);
CREATE INDEX idx_documents_extracted_gin ON documents USING GIN (extracted_data);

-- 7. Red-Flag Screening Events (persisted triage alerts)
CREATE TABLE red_flags (
    id               SERIAL PRIMARY KEY,
    session_id       INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    response_id      INTEGER REFERENCES responses(id) ON DELETE SET NULL,
    flag_id          VARCHAR(100) NOT NULL,
    category         VARCHAR(100) NOT NULL,
    priority         VARCHAR(32) NOT NULL DEFAULT 'critical',
    detection_method VARCHAR(32) NOT NULL CHECK (detection_method IN ('rule', 'semantic')),
    similarity_score DOUBLE PRECISION,
    matched_pattern  TEXT,
    matched_text     TEXT,
    explanation      TEXT,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_red_flags_session_id ON red_flags (session_id);

-- 8. Clinical Summaries (1:1 with session, JSONB for ClinicalCaseSheet)
CREATE TABLE summaries (
    id                  SERIAL PRIMARY KEY,
    session_id          INTEGER NOT NULL UNIQUE REFERENCES sessions(id) ON DELETE CASCADE,
    content             JSONB NOT NULL,
    status              VARCHAR(32) NOT NULL DEFAULT 'draft'
                        CHECK (status IN ('draft', 'accepted', 'rejected')),
    reviewed_by_id      INTEGER REFERENCES doctors(id) ON DELETE SET NULL,
    reviewed_at         TIMESTAMPTZ,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Audit Logs (Security & Clinical Compliance)
CREATE TABLE audit_logs (
    id          BIGSERIAL PRIMARY KEY,
    actor_type  VARCHAR(32) NOT NULL CHECK (actor_type IN ('patient', 'physician', 'admin', 'system')),
    actor_id    VARCHAR(64),
    action      VARCHAR(100) NOT NULL,
    entity_type VARCHAR(64) NOT NULL,
    entity_id   VARCHAR(64),
    session_id  INTEGER REFERENCES sessions(id) ON DELETE SET NULL,
    metadata    JSONB,
    ip_address  INET,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_audit_logs_session ON audit_logs (session_id, created_at DESC);
CREATE INDEX idx_audit_logs_actor ON audit_logs (actor_type, actor_id, created_at DESC);
```

### 2.3 API Backward-Compatibility Note on `JSONB`
The existing React frontend (`SessionReview.jsx`, `EditSummary.jsx`) calls `JSON.parse(review.summary.content)` expecting a JSON **string** (or in `EditSummary.jsx:289`, handles both `string` and `object`), and `GET /documents/{id}` returns `extracted_data` as a JSON string while `GET /documents/{id}/extracted` returns parsed JSON. In Express repositories/serializers, storing `JSONB` in PostgreSQL while serializing `summary.content` as JSON string (or returning parsed JSON on `/extracted`) preserves **100% existing frontend contract compatibility** while unlocking PostgreSQL GIN indexing and queryability.
