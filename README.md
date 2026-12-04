# SinaDiag — AI-Powered Clinical Decision Support Platform

**SinaDiag** is an AI-powered clinical decision-support platform prototype combining a **React / TypeScript** clinical web portal, a **FastAPI** REST backend with **SQLite** persistence and JWT/RBAC security, and an **end-to-end AI/ML pipeline** spanning tabular symptom classification, **EfficientNet-B3** chest X-ray classification, counterfactual **Explainable AI (XAI)**, bilingual **FR/EN NLP & TF-IDF semantic matching**, **RAG retrieval**, and **LLM / deterministic fallback synthesis**.

> **Research & Clinical Disclaimer:** SinaDiag is an independent experimental engineering prototype. Its ML metrics measure separation on synthetic tabular symptom patterns (`Training.csv`: `4,920` raw rows -> `304` unique patterns) and public chest X-ray benchmarks. **It is not a certified medical device and is not clinically validated.** All outputs require interpretation by a qualified physician.

---

## System Architecture

```mermaid
flowchart TB
    subgraph Client["Frontend & Mobile Clients"]
        Web["React 18 + TypeScript + Vite<br/>Tailwind CSS · Shadcn/Radix UI · Recharts"]
        Mobile["Flutter Client (mobile/)"]
    end

    subgraph API["FastAPI Backend (backend/main.py)"]
        Auth["Security Layer<br/>PBKDF2 · HS256 JWT · RBAC · Rate Limiter · Optional 2FA"]
        DB[("SQLite WAL DB<br/>Patients · Consultations · Examens · Rx · RDV · Audit")]
        NLP["ai_engine.py<br/>Bilingual FR/EN Regex + spaCy Lemma + TF-IDF Cosine"]
        ML["Symptom Classifier & XAI<br/>RandomForest (132 features -> 41 classes)<br/>Leave-One-Out Counterfactual Attribution"]
        Vision["PyTorch Vision Inference<br/>EfficientNet-B3 (NORMAL / PNEUMONIA)"]
        RAG["Clinical KB + Gateway<br/>TF-IDF RAG (41 Pathologies) -> Ollama / Gemini -> RAG Fallback"]
    end

    subgraph Notebooks["Reproducible AI Notebooks & Contracts (notebooks/)"]
        NB1["NB1: Tabular Benchmarking & SHAP"]
        NB2["NB2: EfficientNet-B3 & Grad-CAM"]
        NB3["NB3: Optuna HPO + Calibration"]
        NB4["NB4: Multilingual MiniLM + FAISS + LLM"]
        Schema["shared_feature_schema.json<br/>SHA-256 Verified Contract"]
    end

    Web -->|"REST / JWT (HTTPS/Nginx in Prod)"| Auth
    Mobile -->|"REST / JWT"| Auth
    Auth --> DB
    Auth --> NLP
    NLP -->|"Validated 132-feature binary vector"| ML
    ML --> RAG
    Auth -->|"JPG / PNG / WebP"| Vision
    Schema -->|"Schema Parity"| ML
    NB1 --> Schema
    NB3 --> Schema
    NB4 -->|"Consumes NB3 artifact"| Schema
    NB2 -->|"Trained weights (.pth)"| Vision
```

---

## Application Screenshots

Captured live against an isolated synthetic demo database, FastAPI backend (`uvicorn`), Vite React client, and PyTorch `EfficientNet-B3` vision checkpoint:

| View | Preview |
|---|---|
| **Authentication Portal** (`/login`) | ![Authentication Portal](docs/screenshots/01_login.png) |
| **Clinical Dashboard** (`/`) | ![Clinical Dashboard](docs/screenshots/02_dashboard.png) |
| **AI Consultation — NLP, Top-5 RF, Counterfactual XAI & RAG** (`/consultation`) | ![AI Consultation XAI and RAG](docs/screenshots/03_consultation_xai_rag.png) |
| **Medical Imaging — EfficientNet-B3 Inference** (`/scanner`) | ![Chest X-ray EfficientNet-B3 Scanner](docs/screenshots/04_scanner_vision.png) |
| **Clinical AI Assistant — NLP, TF-IDF Semantic Match & RAG Fallback** (`/assistant`) | ![Clinical Assistant NLP and RAG](docs/screenshots/05_assistant_nlp_rag.png) |
| **Mobile Responsive View** (`/consultation`) | <img src="docs/screenshots/06_mobile_responsive.png" alt="Mobile Responsive View" width="320" /> |

---

## Key Features

### Full-Stack Software Engineering
- **Clinical Workspace Portal:** Dashboard KPIs computed from live SQLite records, Patient EMR management, Exams, Prescriptions (`Ordonnances`), Appointments (`Rendez-vous`), Statistics with CSV export, and Doctor Account / Profile management.
- **Authentication & Security:** PBKDF2 password hashing, signed HS256 JWT access/refresh tokens with server-side token revocation on logout, role-based access control (`Médecin`, `Médecin chef`), sliding-window IP rate limiting, and SMTP OTP email verification / 2FA support.
- **Production Readiness:** Multi-stage Nginx + Vite frontend Docker build (`Dockerfile.web`), Uvicorn FastAPI container (`backend/Dockerfile`), `docker-compose.yml` orchestration, and online SQLite WAL backup/restore endpoints.

### AI & ML Engineering
- **Symptom Prediction & Counterfactual XAI:** Random Forest classifier trained on deduplicated patterns (`132` canonical features -> `41` pathologies) with explicit SHA-256 schema validation (`_validate_ml_schema`) and live leave-one-out counterfactual delta attribution alongside global Gini feature importance.
- **Computer Vision Imaging (`/scanner`):** PyTorch **EfficientNet-B3** chest X-ray inference (`NORMAL` vs `PNEUMONIA`) trained in NB2 (`93.91%` test accuracy, `0.9763` ROC-AUC), honest unavailable fallback when weights are absent, plus clinician dataset contribution upload (`POST /api/dataset/upload`).
- **Bilingual NLP & Semantic Search (`/assistant`, `/consultation`):** Accent-tolerant French/English clinical term extraction combining curated phrase lookup, optional `spaCy` (`fr_core_news_sm`) lemmatization, and TF-IDF character n-gram cosine matching, plus `paraphrase-multilingual-MiniLM-L12-v2` exploration in NB4.
- **Grounded RAG & LLM Gateway:** TF-IDF (backend) and FAISS (NB4) retrieval across structured 41-disease clinical guidelines (exams & red flags), routed through `Ollama -> Google Gemini -> Grounded Deterministic RAG Fallback`, transparently labeling the active provider on each response.

---

## The Four AI Notebooks (`notebooks/`)

| Notebook | Scope | Core Techniques | Key Verified Results |
|---|---|---|---|
| [sinadiag_01_symptom_ml.ipynb](notebooks/sinadiag_01_symptom_ml.ipynb) | Tabular ML benchmark & leakage audit | Data deduplication (`4,920 -> 304`), Stratified 5-fold CV, RF/XGB/LGBM/SVM/MLP/LR, Voting ensemble, SHAP | Tuned LightGBM (`num_leaves=15, min_child_samples=3`): `0.9375 ± 0.0123` CV in `2.36s` (up from baseline `0.7499` / `1079.5s`); Ensemble CV `0.9836 ± 0.0147` |
| [sinadiag_02_vision_cnn.ipynb](notebooks/sinadiag_02_vision_cnn.ipynb) | Chest X-ray pneumonia classification | ResNet-50 vs **EfficientNet-B3**, `WeightedRandomSampler`, Grad-CAM, ROC-AUC/PR curves | `EfficientNet-B3`: `93.91%` test accuracy, `0.9763` ROC-AUC; exports `medical_vision_model_v1.pth` |
| [sinadiag_03_production_pipeline.ipynb](notebooks/sinadiag_03_production_pipeline.ipynb) | Optimization, calibration & fusion | Optuna TPE (50 trials), `CalibratedClassifierCV` (isotonic), symptom+vision weighted fusion | Optuna XGB best CV `0.9868`; exports `sinadiag_production/{model.pkl, model_xgb.pkl, feature_schema.json}` |
| [sinadiag_04_llm_nlp.ipynb](notebooks/sinadiag_04_llm_nlp.ipynb) | Bilingual clinical NLP, semantic search, RAG & LLM | Context/negation rules, `paraphrase-multilingual-MiniLM-L12-v2` (threshold `0.80`), FAISS FlatIP, Gemini REST + fallback | Loads verified NB3 `model.pkl`, `0.863` clean held-out NLP F1, `text2` RAG `H@5=1.00` on held-out queries, `62/62` KB URLs HTTP 200 |

Cross-component contracts and canonical 132-feature definitions live in [notebooks/shared_feature_schema.json](notebooks/shared_feature_schema.json) and [notebooks/integration_contract.json](notebooks/integration_contract.json).

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, Shadcn/Radix UI, TanStack Query, React Hook Form + Zod, Recharts, Vitest |
| **Backend** | Python 3.12+, FastAPI, Uvicorn, Pydantic v2, SQLite (WAL), HTTPX, PyJWT/PBKDF2 |
| **ML & Data** | scikit-learn, XGBoost, LightGBM, Optuna, SHAP, Pandas, NumPy, Joblib |
| **Vision & NLP** | PyTorch, Torchvision, `timm`, `spaCy`, `sentence-transformers`, `faiss-cpu`, `tf-idf` |
| **Infrastructure** | Docker, Docker Compose, Nginx, GitHub Actions CI |

---

## Installation & Quick Start

### 1. Prerequisites
- **Node.js 18+** & `npm`
- **Python 3.11+**
- Optional: Docker & Docker Compose v2 for containerized deployment

### 2. Backend Setup
```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# Optional: enable spaCy French lemmatization & Vision CNN inference
pip install torch torchvision timm pillow
python -m spacy download fr_core_news_sm

# Configure environment (fill JWT_SECRET with: openssl rand -hex 32)
cp .env.example .env

# Train & export canonical Random Forest + feature_schema.json
python train.py

# Create an initial clinician/admin account
python create_admin.py --email demo.doctor@sinadiag.local --first-name Nadia --last-name Mansouri

# Launch FastAPI
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

### 3. Frontend Setup
```bash
# From repository root
npm install
npm run dev
```
Open `http://localhost:8080`. See [docs/DEMO_GUIDE.md](docs/DEMO_GUIDE.md) for a step-by-step live walkthrough of every AI & clinical scenario, and [DEPLOYMENT.md](DEPLOYMENT.md) for Docker Compose production setup.

---

## Environment Variables (`backend/.env`)

| Variable | Required | Description |
|---|---|---|
| `JWT_SECRET` | Yes (prod) | Secret key for HS256 JWT signing (`openssl rand -hex 32`) |
| `CORS_ORIGINS` | Recommended | Comma-separated allowed frontend URLs |
| `SINADIAG_DATA_DIR` | Optional | Directory storing ML/Vision artifacts and uploads (default `backend/data`) |
| `SINADIAG_DB_PATH` | Optional | SQLite database file path |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` | Optional | SMTP credentials for OTP registration, password reset, and 2FA |
| `OLLAMA_URL`, `OLLAMA_MODEL` | Optional | Local Ollama URL (`http://localhost:11434`) & model (e.g. `mistral`) |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Optional | Google Gemini API key & model override (`gemini-2.5-flash` default); omit to use local RAG fallback |

---

## Model Artifact Requirements & Reproduction

Lightweight schemas, JSON evaluation reports, and reproducible tabular metadata live directly in Git (see [docs/ARTIFACT_MANIFEST.json](docs/ARTIFACT_MANIFEST.json) for full byte sizes and SHA-256 checksums). Large binary weight checkpoints are excluded from Git history (`.gitignore`) and packaged for **GitHub Releases**:

| Artifact Group | Files & Size | Distribution | How to Obtain / Reproduce |
|---|---|---|---|
| **Backend Tabular ML *(Required)*** | `backend/data/model.pkl` (`10.42 MB`), `symptoms.pkl`, `classes.pkl`, `feature_schema.json`, `metrics.json`, `evaluation_report.json` | Git + reproducible script | Included in Git and regenerated cleanly anytime via `cd backend && python train.py` from `backend/data/Training.csv` |
| **Backend Vision CNN *(Optional)*** | `backend/data/medical_vision_model_v1.pth` (`42.85 MB`), `medical_vision_classes.json` (`136 B`) | **GitHub Release** (`sinadiag-vision-efficientnet-b3-v1.tar.gz`, `39.64 MB`) | Extract release archive at repo root or train in [NB2](notebooks/sinadiag_02_vision_cnn.ipynb); app runs without `.pth` (`model_available: false`) |
| **NB3 Production Bundle *(NB4 Reproducibility)*** | `notebooks/sinadiag_production/{model.pkl,model_xgb.pkl}` (`46.66 MB`) + tracked JSON/pickle metadata (`9 KB`) | **GitHub Release** (`sinadiag-nb3-production-bundle-v1.tar.gz`, `2.84 MB`) | Extract release archive at repo root (after cloning, only the `.pkl` binaries are needed alongside tracked metadata) or regenerate via [NB3](notebooks/sinadiag_03_production_pipeline.ipynb) |
| **NB1 Model Export *(Redundant)*** | `notebooks/sinadiag_model_v3/` (`26 MB`) | Gitignored (local only) | Intermediate NB1 output (`model.pkl` is byte-identical to NB3); regenerate anytime via [NB1](notebooks/sinadiag_01_symptom_ml.ipynb) |
| **NB4 NLP & RAG Metadata** | JSON audit reports & vocabulary (`~680 KB`) + regenerable `disease_kb.index` / `figures/` | Metadata in Git; FAISS index & plots gitignored | FAISS index & PNG figures are reproduced automatically by running [NB4](notebooks/sinadiag_04_llm_nlp.ipynb) |

### Installing Optional Release Weight Bundles

Once release assets are published on your GitHub repository's **Releases** page (`SHA256SUMS.txt` verified against [docs/ARTIFACT_MANIFEST.json](docs/ARTIFACT_MANIFEST.json)):

```bash
# Download sinadiag-vision-efficientnet-b3-v1.tar.gz and sinadiag-nb3-production-bundle-v1.tar.gz from GitHub Releases, then verify & extract at repository root:
shasum -a 256 -c SHA256SUMS.txt
tar -xzf sinadiag-vision-efficientnet-b3-v1.tar.gz
tar -xzf sinadiag-nb3-production-bundle-v1.tar.gz
```

*(Note: Both `.tar.gz` archives and `SHA256SUMS.txt` have been prepared and checksummed locally; no external GitHub Release has been published/uploaded yet.)*

---

## Verified Test Results

All automated test suites pass with **zero skipped or failing tests** on the current codebase (**`69` automated tests** total = `61` Python Pytest + `8` Frontend Vitest tests):

| Suite | Environment | Result | Scope |
|---|---|---|---|
| `pytest backend/tests/test_api.py` | Python 3.14 (`backend/.venv`) | **56 passed** (`5.15s`) | Auth, 2FA, RBAC, CRUD, `/api/predict`, XAI, RAG, schema validation, NB1/NB3 drop-in loading |
| `pytest backend/tests/test_schema_integration.py` | Python 3.13 (`seds_exam`) | **5 passed** (`2.39s`) | 132-feature SHA-256 parity across Training.csv/Backend/NB1/NB3/NB4, LightGBM metrics, Case 5 calibration, NB4 `0.80` threshold |
| `npm test` (`vitest run`) | Node / jsdom | **5 files, 8 tests passed** (`1.63s`) | API client auth handling, Login 2FA, Scanner states, Consultation NLP+XAI+RAG, Assistant AI |
| `npm run build` (`vite build`) | Vite 5.4 | **3,398 modules built** (`2.97s`) | Clean TypeScript + production bundle compilation |
| Real Vision E2E smoke test | FastAPI `TestClient` + PyTorch | **HTTP 200** | `GET /api/model/info` (`EfficientNet-B3`, `vision_model_ready: true`) & `POST /api/predict_image` |
| Headless Chrome E2E (`Selenium`) | Isolated demo DB + Vite + Uvicorn | **7 journeys passed** (`0` severe console errors) | Login, Dashboard, Consultation NLP+RF+XAI+RAG, Scanner EfficientNet-B3, Assistant TF-IDF+RAG fallback, `1440x900` & `390x844` responsive capture (`docs/screenshots/`) |

*(Note: NB4 mocked LLM scenarios (`unconfigured`, `configured_valid_json`, `configured_invalid_json`, `configured_timeout`, `configured_blocked`) all pass; live external Gemini API calls remain unexecuted locally when `GEMINI_API_KEY` is unset.)*

---

## Known Limitations & Scientific Honesty

1. **Synthetic Tabular Symptom Dataset:** `Training.csv` (`4,920` rows) contains `4,616` duplicate rows; only `304` unique symptom patterns exist (`5–10` per class), and `41/42` rows of `Testing.csv` repeat training rows verbatim. Metrics reflect pattern separation on this benchmark rather than real-world clinical accuracy.
2. **Classifier Calibration Notice:** Backend Random Forest scores represent uncalibrated tree vote shares (`predict_proba` mean across 200 trees); calibrated XGBoost probabilities are explored separately in NB3.
3. **Out-of-Distribution Multi-Condition Inputs:** Sparse or mixed symptom combinations (e.g., neurological + metabolic symptoms simultaneously) can weight rare disease templates heavily (documented in NB3 Case 5 audit).
4. **LLM Availability:** Live generative commentary requires user-supplied `GEMINI_API_KEY` or a running Ollama instance; otherwise SinaDiag defaults transparently to grounded RAG template summaries.

---

## Security & Privacy Considerations

- **No committed secrets or patient records:** `backend/.env`, `backend/data/*.db`, `backend/data/.jwt_secret`, `backend/data/users.json`, uploaded `avatars/`, and `backups/` are strictly excluded in `.gitignore`.
- **Input validation & upload hardening:** Image magic-byte verification (JPG/PNG/WebP), `10 MiB` upload limits, SQLite parameterized queries, password complexity checks, rate limiting, and HTTP security headers in `docker/nginx.conf`.
- **Strict clinical boundaries:** Unconfirmed semantic suggestions are kept separate from ML feature vectors in NB4, prompts treat free-text clinical notes as untrusted input, and all AI views enforce human-in-the-loop disclaimers.
