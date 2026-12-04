FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    SINADIAG_DATA_DIR=/app/data

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY main.py database.py security.py ai_engine.py train.py train_vision.py create_admin.py ./
COPY data/Training.csv data/Testing.csv data/model.pkl data/symptoms.pkl data/classes.pkl data/feature_schema.json data/metrics.json data/evaluation_report.json ./data/

RUN addgroup --system sinadiag && adduser --system --ingroup sinadiag sinadiag \
    && mkdir -p /app/data/avatars /app/data/backups /app/data/dataset/radios \
    && chown -R sinadiag:sinadiag /app

USER sinadiag

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD curl -fsS http://127.0.0.1:8000/health || exit 1

# 1 async worker preserves consistent in-memory rate limiting and avoids SQLite write contention
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "1"]
