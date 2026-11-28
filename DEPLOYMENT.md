# SinaDiag — Production Deployment Guide

This guide describes how to configure, build, secure, and run the **SinaDiag** clinical platform (FastAPI backend, React/Vite web frontend, SQLite persistence, and Flutter mobile client) in production.

---

## 1. Prerequisites

- Docker Engine & Docker Compose v2 (recommended), **or**:
  - Python 3.11+ (`backend/`)
  - Node.js 20+ & npm (`./`)
  - Flutter 3.29+ (`mobile/` — for Android/iOS builds)
- A domain name + TLS/HTTPS reverse proxy (Caddy, Nginx + Certbot, or Traefik) in front of Docker ports.
- SMTP credentials for OTP registration verification, password reset, and email 2FA.

---

## 2. Environment Configuration

Copy the backend environment template and fill in strong values:

```bash
cp backend/.env.example backend/.env
```

Required / recommended variables in `backend/.env`:

```env
# Generate with: openssl rand -hex 32
JWT_SECRET=<64-hex-characters-minimum>

# Comma-separated frontend origins allowed for CORS
CORS_ORIGINS=https://sinadiag.example.com

# Persistent paths (Docker sets these automatically inside /app/data)
SINADIAG_DATA_DIR=/app/data
SINADIAG_DB_PATH=/app/data/sinadiag.db

# Outbound SMTP (required for registration OTP, password reset, and 2FA emails)
SMTP_HOST=smtp.example.com
SMTP_PORT=465
SMTP_USER=noreply@example.com
SMTP_PASSWORD=<app-password>
```

> **Security**: Never commit `backend/.env`, `backend/data/*.db`, or `backend/data/.jwt_secret`. All are excluded in `.gitignore`.

---

## 3. ML & Vision Model Preparation

### A. Symptom Prediction Model (`RF-v2.0`)
Before building containers (or when refreshing the model):

```bash
cd backend
./.venv/bin/python train.py
```

This audits `data/Training.csv`, checks for duplicate-row leakage, runs deduplicated 5-fold Stratified CV, verifies reproducibility, and generates `data/model.pkl`, `data/symptoms.pkl`, `data/classes.pkl`, `data/metrics.json`, and `data/evaluation_report.json`.

### B. Medical Vision CNN (Optional)
See [VISION_SETUP.md](backend/VISION_SETUP.md) for dataset folder layout, PyTorch installation, and `train_vision.py`. Until trained weights (`medical_vision_model_v1.pth`) and class index (`medical_vision_classes.json`) are placed inside `backend/data/`, `POST /api/predict_image` stays honestly marked `"model_available": false` and validates/accepts images without fabricating clinical predictions.

---

## 4. Docker Compose Production Stack

Start the backend API (`:8000`) and Nginx-served web application (`:8080`, proxying `/api/*`, `/avatars/*`, `/health` to the backend):

```bash
docker compose up -d --build
```

Verify health:

```bash
curl -fsS http://127.0.0.1:8080/health
```

> **Single-worker design**: `backend/Dockerfile` intentionally runs Uvicorn with `--workers 1` to keep in-memory sliding-window rate limiters consistent and prevent SQLite write lock contention. Terminate HTTPS cleanly on your host reverse proxy forwarding to `127.0.0.1:8080`.

---

## 5. Create Initial Admin Account ("Médecin chef")

Run the administrative provisioning script against the active database:

```bash
docker compose exec backend python create_admin.py
```

Or locally:

```bash
cd backend && ./.venv/bin/python create_admin.py
```

---

## 6. Database Backups & Restore

SQLite runs in WAL mode (`sinadiag.db`). Create safe online backups using either:
- **UI**: Admin → Gestion Comptes → Backup (`POST /api/admin/backup`)
- **CLI**:
  ```bash
  docker compose exec backend python -c \
    "import database; print(database.backup_database(data_dir='/app/data'))"
  ```

Store backups off-host via encrypted cron snapshots. Restore only while the backend container is stopped.

---

## 7. Mobile App Production Build

Set the production HTTPS API base URL at build time using `--dart-define`:

```bash
cd mobile
flutter pub get
flutter analyze
flutter test

# Android Release APK / App Bundle
flutter build apk --release --dart-define=SINADIAG_API_URL=https://api.example.com
# iOS Archive (macOS + Xcode required)
flutter build ios --release --dart-define=SINADIAG_API_URL=https://api.example.com
```

Doctors can also override the server URL inside **Paramètres → URL du serveur** for staging environments.
