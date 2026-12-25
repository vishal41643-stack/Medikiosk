# MediSetu — Complete API Inventory

**Audit Status:** `VERIFIED` against `backend/app/api/*.py`, `backend/app/main.py`, `services/ocr-service/app/main.py`, `services/semantic-service/app/main.py`, and `frontend/src/`.

---

## 1. Main Backend API (`backend/app/main.py`, Port `8000`)

### 1.1 Health & Root

| Method | Path | Auth | Request Schema | Response Schema | Frontend Consumer | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `GET` | `/` | None | — | `{"message": "MediSetu API is running", "status": "success"}` | None (health/smoke) | `VERIFIED` |
| `GET` | `/health` | None | — | `{"status": "healthy"}` | Docker healthcheck | `VERIFIED` |

### 1.2 Authentication (`/auth`)

| Method | Path | Auth | Request Schema | Response Schema | Frontend Consumer | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `POST` | `/auth/login` | None | `application/x-www-form-urlencoded`: `username` (int `doctor_id`), `password` | `{"access_token": str, "token_type": "bearer", "role": "physician"}` | `pages/doctor/Login.jsx` | `VERIFIED` |
| `POST` | `/auth/admin/login` | None | `application/x-www-form-urlencoded`: `username`, `password` | `{"access_token": str, "token_type": "bearer", "role": "admin"}` | None (API/admin/tests only) | `VERIFIED` |

### 1.3 Patients (`/patients`)

| Method | Path | Auth | Request Schema | Response Schema | Frontend Consumer | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `POST` | `/patients/` | None (bootstrap) | `PatientCreate`: `{name (2..100), age (0..150), gender, aadhaar (12 digits)}` | `PatientResponse`: `{id, name, age, gender, aadhaar, created_at}` | `services/patientService.js` ← `Identify.jsx` | `VERIFIED` |
| `GET` | `/patients/` | Admin JWT | — | `list[PatientResponse]` | None (Admin/tests) | `VERIFIED` |
| `GET` | `/patients/{patient_id}` | Patient Token (matching patient), Assigned Physician JWT, or Admin JWT | — | `PatientResponse` | None directly (embedded in `/review`) | `VERIFIED` |
| `PUT` | `/patients/{patient_id}` | Patient Token, Assigned Physician JWT, or Admin JWT | `PatientCreate` | `PatientResponse` | None | `VERIFIED` |
| `DELETE` | `/patients/{patient_id}` | Admin JWT | — | `{"message": "Patient deleted successfully"}` | None | `VERIFIED` |

### 1.4 Sessions (`/sessions`)

| Method | Path | Auth | Request Schema | Response Schema | Frontend Consumer | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `POST` | `/sessions/` | None (bootstrap) | `SessionCreate`: `{patient_id, doctor_id?}` | `SessionCreateResponse`: `{id, patient_id, doctor_id, status, created_at, patient_token, patient_token_expires_at}` | `services/sessionService.js` ← `Identify.jsx` | `VERIFIED` |
| `PUT` | `/sessions/{session_id}/assign-doctor` | Patient Token (exact session) or Admin JWT | Query param `mode`: `"ayush" \| "allopathy"` | `SessionResponse`: `{id, patient_id, doctor_id, status, created_at}` | `services/sessionService.js` ← `ModeSelection.jsx`, `Processing.jsx` | `VERIFIED` |
| `GET` | `/sessions/` | Physician JWT (own) or Admin JWT (all) | — | `list[SessionResponse]` | None (`/doctors/{id}/sessions` used instead) | `VERIFIED` |
| `GET` | `/sessions/{session_id}/doctor` | Patient Token (exact session) | — | `{id, name, specialization, department}` | `pages/patient/Confirmation.jsx` | `VERIFIED` |
| `GET` | `/sessions/{session_id}` | Patient Token, Assigned Physician JWT, or Admin JWT | — | `SessionResponse` | `services/sessionService.js:getSession` (defined, unused by pages) | `VERIFIED` |
| `PUT` | `/sessions/{session_id}` | Admin JWT | `SessionCreate` | `SessionResponse` | None | `VERIFIED` |
| `DELETE` | `/sessions/{session_id}` | Admin JWT (non-active only) | — | `{"message": "Session deleted successfully"}` | None | `VERIFIED` |

### 1.5 Consents (`/consents`)

| Method | Path | Auth | Request Schema | Response Schema | Frontend Consumer | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `POST` | `/consents/` | Patient Token (exact session) | `ConsentCreate`: `{session_id, capture_consent, sharing_consent, language?}` | `ConsentResponse`: `{id, session_id, capture_consent, sharing_consent, language, revoked, revoked_at, created_at}` | `services/consentService.js` ← `Consent.jsx` | `VERIFIED` |
| `GET` | `/consents/session/{session_id}` | Patient Token (exact session) | — | `ConsentResponse` | `services/consentService.js:getSessionConsent` (defined, unused) | `VERIFIED` |
| `PUT` | `/consents/session/{session_id}/revoke` | Patient Token (exact session) | — | `ConsentResponse` | `services/consentService.js:revokeConsent` (defined, unused) | `PARTIALLY VERIFIED` |

### 1.6 Clinical Conversation (`/conversation`)

| Method | Path | Auth | Request Schema | Response Schema | Frontend Consumer | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `POST` | `/conversation/start` | Patient Token (exact session) | `{session_id, complaint, language="en", mode="allopathy"}` | `{session_id, complaint, mode, question: {id, field_id, question, language, answer_type, options, priority} \| null, completed: bool}` | `services/conversationService.js` ← `Interview.jsx` | `VERIFIED` |
| `POST` | `/conversation/answer` | Patient Token (exact session) | `{session_id, field_id, answer, question_id?, input_type="touch"}` | `{next_question: {...} \| null, completed: bool, red_flag: {detected, category, matched_pattern, flag_id, priority, matched_fields, matched_text, explanation} \| null}` | `services/conversationService.js` ← `Interview.jsx` | `VERIFIED` |
| `GET` | `/conversation/{session_id}/next` | Patient Token (exact session) | — | `{question: {...} \| null, completed: bool}` | `services/conversationService.js:getNextConversationQuestion` (defined, unused) | `VERIFIED` |

### 1.7 Patient Responses (`/responses`)

| Method | Path | Auth | Request Schema | Response Schema | Frontend Consumer | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `POST` | `/responses/` | Patient Token + valid `capture_consent` & `!revoked` | `ResponseCreate`: `{session_id, question, answer, input_type, language?}` | `ResponseResponse`: `{id, session_id, question, answer, input_type, language, created_at}` | `services/responseService.js` ← `Interview.jsx` | `VERIFIED` |
| `GET` | `/responses/` | Admin JWT | — | `list[ResponseResponse]` | None | `VERIFIED` |
| `GET` | `/responses/{response_id}` | Assigned Physician JWT | — | `ResponseResponse` | None | `VERIFIED` |
| `PUT` | `/responses/{response_id}` | Assigned Physician JWT | `ResponseCreate` | `ResponseResponse` | None | `VERIFIED` |
| `DELETE` | `/responses/{response_id}` | Admin JWT | — | `{"message": "Response deleted successfully"}` | None | `VERIFIED` |

### 1.8 Speech Recognition & Synthesis (`/asr`, `/tts`)

| Method | Path | Auth | Request Schema | Response Schema | Frontend Consumer | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `POST` | `/asr/pre-session` | None (pre-session Identify screen) | `multipart/form-data`: `file` (`.wav`, `.mp3`, `.mp4`, `.m4a`, `.webm`, `.ogg`, `.flac`, <=25MB) | `ASRResponse`: `{text, language, confidence, provider, request_id, duration_ms}` | `components/kiosk/VoiceButton.jsx` (when `!sessionId`) | `PARTIALLY VERIFIED` |
| `POST` | `/asr/transcribe` | Patient Token (exact `session_id`) | Query `session_id: int`; `multipart/form-data`: `file` | `ASRResponse`: `{text, language, confidence, provider, request_id, duration_ms}` | `components/kiosk/VoiceButton.jsx` (when `sessionId` set) | `PARTIALLY VERIFIED` (mock test fails) |
| `POST` | `/tts/synthesize` | None | `TTSRequest`: `{text, language_code ("hi-IN"\|"en-IN"\|"mr-IN"\|"bn-IN"), voice?, gender?, output_format="mp3"}` | Binary `audio/mpeg` MP3 stream | `services/ttsService.js` ← `KioskTTS.jsx`, `Interview.jsx` | `PARTIALLY VERIFIED` |

### 1.9 Documents (`/documents`)

| Method | Path | Auth | Request Schema | Response Schema | Frontend Consumer | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `POST` | `/documents/` | Patient Token + valid `capture_consent` & `!revoked` | `multipart/form-data`: `patient_id`, `session_id`, `document_type` (`prescription\|lab_report\|discharge_summary\|other`), `file` (`.jpg`, `.jpeg`, `.png`, `.pdf`, <=20MB) | `DocumentResponse`: `{id, patient_id, session_id, filename, document_type, file_path, processing_status, ocr_text, extracted_data, confidence, created_at, updated_at}` | `services/documentService.js` ← `Documents.jsx` | `VERIFIED` (mocked storage) |
| `POST` | `/documents/{document_id}/process` | Patient Token or Assigned Physician JWT | — | `DocumentResponse` | `services/documentService.js` ← `Processing.jsx` | `BROKEN` (when calling `ocr-service`) |
| `GET` | `/documents/{document_id}/extracted` | Patient Token or Assigned Physician JWT | — | `{document_id, patient_id, session_id, filename, document_type, processing_status, confidence, extracted_data (parsed JSON)}` | None | `VERIFIED` (in `test_api.py`) |
| `GET` | `/documents/session/{session_id}/timeline` | Patient Token or Assigned Physician JWT | — | `{session_id, document_count, event_count, events: [...]}` | None directly | `VERIFIED` (in `test_api.py`) |
| `GET` | `/documents/` | Admin JWT | — | `list[DocumentResponse]` | None | `VERIFIED` |
| `GET` | `/documents/{document_id}/file` | Patient Token or Assigned Physician JWT | — | Raw file bytes (`Content-Disposition: inline`) | `pages/doctor/SessionReview.jsx:2188` (`window.open` omits token → **401 BROKEN**) | `BROKEN` (in UI) |
| `GET` | `/documents/{document_id}` | Patient Token or Assigned Physician JWT | — | `DocumentResponse` | None | `VERIFIED` |
| `DELETE` | `/documents/{document_id}` | Admin JWT | — | `{"message": "Document deleted successfully"}` | None | `VERIFIED` |

### 1.10 Summaries (`/summaries`)

| Method | Path | Auth | Request Schema | Response Schema | Frontend Consumer | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `POST` | `/summaries/session/{session_id}/generate` | Patient Token or Assigned Physician JWT | — | `SummaryResponse`: `{id, session_id, content (JSON string of ClinicalCaseSheet), status ("draft"), created_at, updated_at}` | `pages/patient/Processing.jsx` | `VERIFIED` |
| `POST` | `/summaries/` | Patient Token or Assigned Physician JWT | `SummaryCreate`: `{session_id, content}` | `SummaryResponse` | None | `VERIFIED` |
| `GET` | `/summaries/` | Admin JWT | — | `list[SummaryResponse]` | None | `VERIFIED` |
| `GET` | `/summaries/{summary_id}` | Patient Token or Assigned Physician JWT | — | `SummaryResponse` | None | `VERIFIED` |
| `PUT` | `/summaries/{summary_id}` | Assigned Physician JWT | `SummaryUpdate`: `{content?, status? ("draft"\|"accepted"\|"rejected")}` | `SummaryResponse` | `SessionReview.jsx` (accept/reject/inline edit), `EditSummary.jsx` (save content) | `VERIFIED` |
| `DELETE` | `/summaries/{summary_id}` | Admin JWT | — | `{"message": "Summary deleted successfully"}` | None | `VERIFIED` |

### 1.11 Doctors (`/doctors`)

| Method | Path | Auth | Request Schema | Response Schema | Frontend Consumer | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `POST` | `/doctors/` | Admin JWT | `DoctorCreate`: `{name, password (min 8), specialization?, department?}` | `DoctorResponse`: `{id, name, specialization, department, role, is_active, created_at}` | None (admin/tests) | `VERIFIED` |
| `GET` | `/doctors/` | Admin JWT | — | `list[DoctorResponse]` | None | `VERIFIED` |
| `GET` | `/doctors/{doctor_id}` | Physician JWT (`current_doctor.id == doctor_id`) | — | `DoctorResponse` | `pages/doctor/Dashboard.jsx` | `VERIFIED` |
| `PUT` | `/doctors/{doctor_id}` | Admin JWT | `DoctorCreate` | `DoctorResponse` | None | `VERIFIED` |
| `DELETE` | `/doctors/{doctor_id}` | Admin JWT | — | `{"message": "Doctor deleted successfully"}` | None | `VERIFIED` |
| `GET` | `/doctors/{doctor_id}/sessions` | Physician JWT (`current_doctor.id == doctor_id`) | — | `list[SessionResponse]` | `pages/doctor/Dashboard.jsx` | `VERIFIED` |
| `GET` | `/doctors/{doctor_id}/sessions/{session_id}/review` | Physician JWT (`current_doctor.id == doctor_id` + assigned) | — | `DoctorReviewResponse`: `{session, patient, responses, documents, summary}` | `Dashboard.jsx`, `SessionReview.jsx`, `EditSummary.jsx` | `VERIFIED` |

---

## 2. Internal Microservice APIs

### 2.1 OCR Microservice (`services/ocr-service/app/main.py`, Port `8001`)

| Method | Path | Auth | Request | Response | Consumer | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `GET` | `/` | None | — | `{"service": "ocr-service", "status": "running", "version": "1.0.0"}` | — | `VERIFIED` |
| `GET` | `/health` | None | — | `{"status": "healthy", "service": "ocr-service"}` | Docker healthcheck | `VERIFIED` |
| `POST` | `/process` | None (internal network) | `multipart/form-data`: `file` | `{status, source_file, file_type, page_count, successful_pages, confidence, text, document_type, classification_confidence, clinical_entities, pages}` | `backend/app/services/ocr_service.py` | `BROKEN` (PaddleOCR 2.x/3.x mismatch) |

### 2.2 Semantic AI Microservice (`services/semantic-service/app/main.py`, Port `8002`)

| Method | Path | Auth | Request | Response | Consumer | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `GET` | `/` | None | — | `{"service": "semantic-service", "status": "running", "version": "1.0.0"}` | — | `VERIFIED` |
| `GET` | `/health` | None | — | `{"status": "healthy" \| "degraded", "service": "semantic-service", "model_loaded": bool}` | Docker healthcheck | `VERIFIED` |
| `POST` | `/predict` | None (internal network) | `{"text": str (1..2000)}` | `{"detected": bool, "category": str \| null, "score": float \| null, "matched_text": str \| null, "explanation": str \| null}` | `backend/ai/conversation/red_flags.py` | `NEEDS TESTING` (container HTTP path; underlying `detector.py` verified via unit tests) |
