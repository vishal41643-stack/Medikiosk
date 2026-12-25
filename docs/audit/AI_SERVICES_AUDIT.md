# MediSetu — AI Services Audit

**Audit Status:** `VERIFIED` via source inspection and local offline test execution (`479/480` unit tests passed, `1` live Sarvam test skipped).

---

## 1. Sarvam AI Speech-to-Text (ASR) Integration

- **Files:** `backend/ai/asr/{base.py, config.py, schemas.py, audio.py, sarvam_asr.py, mock_asr.py}` and `backend/app/api/asr.py`.
- **Verification Status:** `PARTIALLY VERIFIED`
  - **Offline unit tests:** `44 passed, 1 skipped` in `ai/asr/tests`.
  - **API mock test:** `test_api.py::test_asr_provider_can_be_mocked` **FAILS** (HTTP 502) because `app/api/asr.py:51` calls `SarvamASRProvider(api_key=api_key)`, passing a keyword argument that the test's zero-arg `FakeProvider` rejects (`TypeError`), and `asr.py:40` reads `dotenv_values(ENV_FILE)` before `os.getenv`.
  - **Live API calls:** `NEEDS TESTING` with real audio against Sarvam.
- **How It Works:**
  - Endpoint: `POST https://api.sarvam.ai/speech-to-text`
  - Auth header: `api-subscription-key: <SARVAM_API_KEY>`
  - Multipart form fields: `model="saaras:v3"`, `mode="transcribe"`, optional `language_code`, `file` (`audio/webm` from browser `MediaRecorder` or `.wav`, `.mp3`, `.mp4`, `.m4a`, `.ogg`, `.flac` up to 25 MB).
  - Timeout: `30.0s` using Python stdlib `urllib.request.urlopen`.
  - Fallback: Returns `MockASRProvider` when `SARVAM_API_KEY` is unset or starts with `mock`.
- **Input/Output Contract (`ASRResponse`):**
  - Input: Audio file (`<=25 MB`). Note: Sarvam REST endpoint is intended for audio `<30s`.
  - Output: `{text: str, language: str | None, confidence: float | None, provider: "sarvam"|"mock", request_id: str | None, duration_ms: int | None}`.
- **Resource Requirements:** Negligible local CPU/RAM (cloud REST API; <10 MB memory overhead per request, though `await file.read()` buffers uploads up to 25 MB in memory before writing temp file).

---

## 2. Text-to-Speech (Edge TTS)

- **Files:** `backend/ai/tts/{base.py, config.py, schemas.py, edge_tts.py, mock_tts.py}` and `backend/app/api/tts.py`.
- **Verification Status:** `PARTIALLY VERIFIED` (36/36 offline unit tests pass; live synthesis `NEEDS TESTING`).
- **Implementation:** Uses `edge-tts>=7.0.0` (`edge_tts.Communicate`) to synthesize MP3 audio for:
  - `en-IN`: `en-IN-NeerjaNeural` / `en-IN-PrabhatNeural`
  - `hi-IN`: `hi-IN-SwaraNeural` / `hi-IN-MadhurNeural`
  - `mr-IN`: `mr-IN-AarohiNeural` / `mr-IN-ManoharNeural`
  - `bn-IN`: `bn-IN-TanishaaNeural` / `bn-IN-BashkarNeural`
- **Limitations:**
  1. Unofficial, undocumented Microsoft Edge Read-Aloud protocol (documented in `edge_tts.py` docstring as prototype-grade, not a permanent SLA-backed API).
  2. Writes generated `.mp3` files to `tempfile.gettempdir()/medisetu_tts/` and serves via `FileResponse` without ever deleting old files (unbounded disk growth over time).

---

## 3. Document OCR & Clinical Entity Extraction (`Module B`)

- **Files:**
  - Microservice: `services/ocr-service/{app/main.py, requirements.txt, Dockerfile}` + `services/ocr-service/ocr/{pipeline.py, ocr_engine.py, document_preprocessor.py, image_enhancer.py, document_classifier.py, clinical_entity_extractor.py, file_validator.py}`
  - Duplicate copy in backend: `backend/ai/ocr/...` (nearly identical copy; `backend/app/services/ocr_service.py` calls `OCR_SERVICE_URL/process` via `httpx` with `timeout=120.0`, falling back to `ai.ocr.pipeline.process_document` on `ConnectError`/`TimeoutException`).
  - Handwritten prototypes: `ocr/handwritten_ocr/{handwritten_ocr.py, trocr_lines.py, line_detector.py, preprocessing.py, quality_checker.py, text_cleaner.py}` (uses `microsoft/trocr-base-handwritten` + `torch` + `transformers`).
- **Verification Status:** `BROKEN` (in `ocr-service` container) / `NOT IMPLEMENTED` (handwritten TrOCR in API).
  - **Critical Bug (`BROKEN`):** `services/ocr-service/requirements.txt` pins `paddlepaddle==2.6.2` and `paddleocr>=2.7.0,<3.0.0`, whereas `ocr_engine.py` uses **PaddleOCR 3.x** APIs (`text_det_limit_side_len`, `text_det_thresh`, `text_recognition_batch_size`, `self.ocr.predict(prepared_path)`, and dict keys `rec_texts`, `rec_scores`, `rec_polys`). On `main` branch, `backend/requirements.txt` had `paddlepaddle==3.3.0` and `paddleocr==3.3.0`; the downgrade in `services/ocr-service/requirements.txt` breaks `OCREngine` at runtime.
  - **Missing `.venv` dependency:** `paddlepaddle` and `paddleocr` are not installed in `backend/.venv`.
  - **Missing test fixture:** `backend/tests/ocr/test_full_pipeline.py` requires `test_documents/medisetu_b2_medical_test.pdf`, which is not in the repository (`NEEDS TESTING` on real PDFs/images).
  - **`.webp` inconsistency:** `services/ocr-service/app/main.py:72` accepts `.webp`, but `document_preprocessor.py` only supports `.jpg`, `.jpeg`, `.png`, `.pdf` (`ValueError` at runtime).
  - **Disk leak:** `pipeline.py` writes intermediate PNGs to `prepared/` and `processed/` directories in CWD and never cleans them up.
  - **Handwritten TrOCR (`NOT IMPLEMENTED` in API):** `handwritten_ocr/` scripts are standalone CLI tools not wired into `pipeline.py`, and `torch`/`transformers` are not in `services/ocr-service/requirements.txt`.
- **Pipeline Architecture (Deterministic + PaddleOCR):**
  1. `prepare_document`: Renders PDF pages at `PDF_RENDER_SCALE = 1.5` via `PyMuPDF` (`pymupdf`).
  2. `enhance_image`: Crops white margins (`crop_to_content`), resizes (`MIN_SIDE=800`, `MAX_SIDE=1600`), adds 80px white border, applies CLAHE contrast enhancement + `fastNlMeansDenoisingColored`.
  3. `run_ocr` (Singleton `_engine` lazy-loaded on first `/process` call): Runs `PaddleOCR(lang="en", enable_mkldnn=False, ...)`, filters `confidence >= 0.30`, extracts bounding boxes (`x, y, width, height`), sorts top-to-bottom, left-to-right.
  4. `classify_document`: Deterministic keyword + regex structural scorer (`prescription`, `lab_report`, `discharge_summary`, `imaging_report`, `unknown`).
  5. `extract_clinical_entities`: Coordinate/layout-aware table & section parser reconstructing patient info, diagnoses, medications (`name, dosage, route, frequency, duration`), lab results (`name, value, unit, reference_range, status, abnormal, risk_flag`), procedures, and dates.
- **Dependencies & Resource Footprint:**
  - Measured local packages (excluding Paddle): `opencv-python-headless` (**112.0 MB**), `pymupdf` (**53.0 MB**), `numpy` (**51.7 MB**), `pil` (**15.5 MB**).
  - Plus `paddlepaddle` + `paddleocr` + PaddleOCR English detection/recognition model downloads on first initialization (not locally installed to measure exact MB; PaddlePaddle CPU wheel + PaddleOCR models are typically hundreds of MBs of disk and several hundred MBs of RAM when loaded).
  - **Model Loading Behavior:** Lazy singleton (`get_ocr_engine()`) initialized on the **first** `/process` HTTP request (not during `/health`), causing cold-start latency and RAM spike on first upload.

---

## 4. Semantic Analysis & Risk-Screening Service

- **Files:**
  - Microservice: `services/semantic-service/{app/main.py, app/detector.py, requirements.txt, Dockerfile}`
  - Backend mirror & caller: `backend/ai/conversation/{semantic_red_flags.py, red_flags.py}`
- **Verification Status:** `VERIFIED` (algorithm & local tests: 368/368 pass in `ai/conversation/tests`) / `NEEDS TESTING` (HTTP container endpoint `/predict`).
- **Model & Logic:**
  - Model: `sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2`
  - Threshold: `SEMANTIC_RED_FLAG_THRESHOLD = 0.70` (cosine similarity on normalized embeddings).
  - 6 Critical Triage Categories: `severe_breathing_difficulty`, `loss_of_consciousness`, `severe_chest_pain`, `severe_bleeding`, `sudden_weakness_or_paralysis`, `gastrointestinal_bleeding`.
  - Safety Pipeline:
    1. Layer 1 (`red_flags.py`): Exact multilingual phrase matching (English, Hinglish, Hindi Devanagari, Bengali, Marathi) with occurrence-aware negation & third-person/narrative context filters.
    2. Layer 2 (`detector.py` / `semantic_red_flags.py`): Only invoked if Layer 1 does not match. Checks category relevance anchors (`_has_category_relevance`, requiring e.g. blood + GI context for GI bleeding), rejects explicit category negations (`_is_explicit_category_negation` unless positive emergency override matches), then computes max cosine similarity against precomputed multilingual anchor sentences.
- **Model Loading Behavior:**
  - In `services/semantic-service/app/main.py`, `lifespan` eagerly loads `SemanticRedFlagDetector()` and precomputes anchor embeddings **at container startup** (`/health` returns `degraded` with `model_loaded: false` if loading fails).
  - In `backend/ai/conversation/red_flags.py`, it calls `${SEMANTIC_SERVICE_URL}/predict` (4.0s timeout). If `SEMANTIC_SERVICE_URL` is unreachable/unset, it falls back to lazy in-process loading (`@lru_cache`), which loads PyTorch + the model inside the main backend!
- **Measured Local Storage & Dependencies:**
  - HuggingFace model cache on local disk (`models--sentence-transformers--paraphrase-multilingual-MiniLM-L12-v2`): **457.5 MB**.
  - Python packages in `backend/.venv`: `torch` (**510.5 MB**), `scipy` (**129.3 MB**), `transformers` (**104.6 MB**), `sympy` (**69.5 MB**), `numpy` (**51.7 MB**), `sklearn` (**40.9 MB**) = **>906 MB** of Python packages alone (even with CPU-only `torch`!).
- **Input/Output Contract:**
  - Input: `POST /predict` `{"text": str (1..2000 chars)}`
  - Output: `{"detected": bool, "category": str | null, "score": float | null, "matched_text": str | null, "explanation": str | null}`

---

## 5. Deterministic Conversation, Adaptive Questioning & Clinical Summary

- **Files:** `backend/ai/conversation/*.py` and `backend/ai/summary/*.py`.
- **Verification Status:** `VERIFIED` (`368/368` conversation tests + `31/31` summary tests pass).
- **Capabilities:**
  - 5 chief complaints (`fever`, `chest_pain`, `cough`, `headache`, `abdominal_pain`), 4 languages (`en`, `hi`, `bn`, `mr`), plus `AyushMode` (Dashavidha Pariksha, Ahara, Vihara, General History).
  - Deterministic adaptive branching (e.g., skipping redundant `duration` when `onset` establishes duration; branching `cough` sputum questions).
  - Deterministic `merge_sources()` + `build_case_sheet()` merging interview responses, OCR entities, and timeline while tracking provenance, flagging conflicts (`NEEDS_REVIEW`), and marking every section `UNVERIFIED` (`physician_verified: false`).
- **Clinical Safety Compliance:** Neither conversation nor summary modules diagnose, prescribe, or claim medical conclusions; all outputs are unverified triage/history aids pending physician review.
- **Not Implemented:** LLM/Qwen narrative summary layer mentioned in `summary_service.py` docstring (`NOT IMPLEMENTED`).
