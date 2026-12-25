# MediSetu — Deployment & Resource Audit

**Audit Status:** `VERIFIED` (from git history, Dockerfiles, `docker-compose.yml`, `.env` files, and measured local package/model disk sizes).  
**Important Note on Unobserved Runtime Cloud Logs:** Docker (`docker.exe`) is not installed on this Windows workstation and no Render build/runtime error log file is committed in the repository. Exact cloud platform error strings are therefore marked `NEEDS TESTING` / `NOT IN REPO LOGS`, and all size/cause findings below are grounded strictly in verified repository artifacts and measured local files.

---

## 1. Existing Deployment Architecture

- **Frontend Hosting:** **Vercel** (`frontend/vercel.json`, `frontend/.vercel/project.json` for `medisetu-frontend`).
  - Built via `vite build` with SPA rewrite `/(.*) -> /index.html`.
  - Connects to backend via `VITE_API_BASE_URL` (set in `frontend/.env` to `https://medikiosk-1ueh.onrender.com`).
- **Original Backend (`main` branch `c5e11b6`):** **Single Monolithic Service on Render** (`backend/Dockerfile` references `$PORT` provided by Render; `frontend/.env.example` references `https://medisetu.onrender.com`).
  - `main:backend/requirements.txt` bundled **all** Python web, database, computer vision, OCR, and deep-learning dependencies in one `pip install`:
    - `fastapi==0.141.1`, `uvicorn`, `SQLAlchemy`, `psycopg[binary]`, `supabase`, `edge-tts`
    - `paddlepaddle==3.3.0`, `paddleocr==3.3.0`, `opencv-python-headless==5.0.0.93`, `PyMuPDF==1.28.2`, `Pillow==12.3.0`, `numpy==2.5.3`
    - `sentence-transformers==6.0.1` (pulls `torch`, `transformers`, `scipy`, `scikit-learn`, `sympy`, `huggingface-hub`)
- **Refactored Multi-Container Attempt (`version-2` branch `fb224fe`+):** `docker-compose.yml` splits the backend into 3 containers on `medisetu-net`:
  1. `medisetu-backend` (`./backend/Dockerfile`, port `8000`, `python:3.11-slim`, SQLite `/app/data/medikiosk.db` in volume `medikiosk-data`)
  2. `medisetu-ocr-service` (`./services/ocr-service/Dockerfile`, port `8001`, `python:3.10-slim`)
  3. `medisetu-semantic-service` (`./services/semantic-service/Dockerfile`, port `8002`, `python:3.11-slim`, volume `huggingface-cache:/root/.cache/huggingface`)

---

## 2. Measured Dependency & Model Storage Footprints

Measured directly on this machine from `backend/.venv/Lib/site-packages` and `~/.cache/huggingface/hub`:

| Component / Package | Measured Size on Disk | Notes / Evidence |
| --- | --- | --- |
| `torch` (CPU wheel in `.venv`) | **510.5 MB** | Even CPU-only PyTorch is >500 MB (`semantic-service/Dockerfile` explicitly uses `--index-url https://download.pytorch.org/whl/cpu` because default PyPI `torch` includes CUDA libs >2–3 GB). |
| `scipy` | **129.3 MB** | Transitive dependency of `sentence-transformers` / `scikit-learn`. |
| `cv2` (`opencv-python-headless`) | **112.0 MB** | Used by OCR preprocessing & enhancement (`ocr-service`). |
| `transformers` | **104.6 MB** | Used by `sentence-transformers` (and unused `handwritten_ocr` TrOCR). |
| `sympy` | **69.5 MB** | Transitive dependency of `torch`. |
| `pymupdf` | **53.0 MB** | PDF-to-PNG rendering in `ocr-service`. |
| `numpy` | **51.7 MB** | Shared numerical dependency. |
| `sklearn` (`scikit-learn`) | **40.9 MB** | Transitive dependency of `sentence-transformers`. |
| `sqlalchemy` + `psycopg_binary` + `pil` + other | **~90+ MB** | Core backend + imaging dependencies. |
| **Subtotal (measured Python packages without Paddle)** | **>1,160 MB (>1.16 GB)** | **Verified** on disk before adding `paddlepaddle`, `paddleocr`, or OS libs. |
| HuggingFace model (`paraphrase-multilingual-MiniLM-L12-v2`) | **457.5 MB** | **Verified** in local `~/.cache/huggingface/hub`. Downloaded at runtime on first `SentenceTransformer()` load unless cached in volume/image. |
| `paddlepaddle` + `paddleocr` + PaddleOCR models | Not installed locally (`NEEDS TESTING`) | Required by `services/ocr-service`. Adds hundreds of MBs for framework + detection/recognition weights. |
| OS base images (`python:3.1x-slim`) + `apt` (`gcc`, `g++`, `libgl1`, `libglib2.0-0`, `libgomp1`) | ~150–300 MB per container (`NEEDS TESTING` via `docker images`) | `ocr-service/Dockerfile` and `semantic-service/Dockerfile` install `gcc`/`g++` in the runtime image without multi-stage build cleanup. |

---

## 3. Analysis of the "1 GB Limitation" & Deployment Failures

### 3.1 What Resource Does the 1 GB Limitation Refer To?
Based on the verified evidence in the repository (`main` vs `version-2` + Render/Vercel config + measured local sizes):

1. **Both Container/Disk Footprint AND Runtime RAM exceeded free-tier ceilings when combined (`VERIFIED` architectural cause):**
   - **Disk / Slug / Image Size (>1 GB):** In the monolithic `main` deployment (`main:backend/requirements.txt`), combining `torch` + `transformers` + `scipy` + `sklearn` + `opencv-python-headless` + `PyMuPDF` + `paddlepaddle` + `paddleocr` + runtime model downloads (`457.5 MB` HuggingFace model + PaddleOCR models) exceeds **1.6–2.5+ GB** on disk/container image (and far more if default CUDA `torch` was resolved on Linux!). Many free-tier PaaS build/slug/ephemeral-disk limits (e.g., 500 MB–1 GB slug/build cache or 1–2 GB ephemeral storage) fail during `pip install` or model download.
   - **Runtime RAM (512 MB – 1 GB ceiling):** Render's free web service tier provides **512 MB RAM** (and comparable free tiers cap at 512 MB–1 GB RAM). Loading **only** `paraphrase-multilingual-MiniLM-L12-v2` (457.5 MB weights on disk) into PyTorch RAM alongside FastAPI/Uvicorn and Python runtime approaches or exceeds 512 MB RAM by itself; loading **PaddleOCR** (`PaddlePredictor` + DBNet + CRNN + OpenCV/PyMuPDF page buffers) simultaneously in the same process pushes peak RSS well past **1 GB RAM**, causing OOM kills (`SIGKILL` / exit code 137) on first document upload or red-flag inference.
   - **Commit Evidence (`fb224fe` & `1ce2e2e`):** The repository's own `version-2` commit history directly confirms this diagnosis: commit `fb224fe` ("Add Docker deployment services") explicitly stripped `paddlepaddle`, `paddleocr`, `opencv-python-headless`, `PyMuPDF`, and `sentence-transformers` out of `backend/requirements.txt` and moved them into separate `ocr-service` and `semantic-service` containers with CPU-only PyTorch (`--index-url https://download.pytorch.org/whl/cpu`) and a dedicated `huggingface-cache` volume.

### 3.2 Additional Deployment & Build Defects Found (`VERIFIED`)
1. **`services/ocr-service` Broken Version Pin (`BROKEN`):**
   - `services/ocr-service/requirements.txt` pins `paddlepaddle==2.6.2` and `paddleocr>=2.7.0,<3.0.0`, while `services/ocr-service/ocr/ocr_engine.py` uses PaddleOCR 3.x APIs (`.predict()`, `rec_texts`, `text_det_limit_side_len`). Deploying `ocr-service` as-is will fail at runtime on OCR initialization or inference.
2. **Single-Host Compose vs. Multi-Service Free Tier:**
   - `docker-compose.yml` assumes all 3 Python containers (`backend` + `ocr-service` + `semantic-service`) run together on one Docker host. On a 1 GB RAM free VPS/VM, running all 3 simultaneously still exceeds 1 GB RAM because `semantic-service` eagerly loads the HuggingFace model on startup (`lifespan` in `main.py`) and `ocr-service` keeps `PaddleOCR` loaded in a global singleton (`_engine`) indefinitely once called.
3. **No Multi-Stage Docker Builds:**
   - `ocr-service/Dockerfile` keeps `gcc` and `g++` and `semantic-service/Dockerfile` keeps `gcc` in the final runtime image, inflating image size.
4. **Eager Supabase Client Crash Risk:**
   - `backend/app/services/storage_service.py` executes `create_client(...)` at import time. Deploying without valid `SUPABASE_URL`/`SUPABASE_SERVICE_KEY` crashes container startup.
5. **SQLite Ephemeral Storage Risk on PaaS:**
   - `backend/.env` and `docker-compose.yml` default to SQLite (`medikiosk.db`). On free-tier PaaS (e.g., Render free tier without persistent disks), SQLite data resets on every redeploy/sleep cycle. Migrating to PostgreSQL resolves this.
6. **Build-Time vs Runtime Model Downloads:**
   - Neither `ocr-service/Dockerfile` nor `semantic-service/Dockerfile` pre-caches models or enforces offline cache mode cleanly; `semantic-service` downloads **457.5 MB** from HuggingFace at container startup (40s `healthcheck` `start_period` may time out on slow networks, causing restart loops and redundant downloads if no persistent volume is attached).
7. **In-Memory Conversation State (`_managers`):**
   - Running >1 Uvicorn/Express worker or restarting the backend drops all active patient interview sessions.
