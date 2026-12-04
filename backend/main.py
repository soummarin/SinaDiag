"""
SinaDiag AI & Medical API (v3.1)
- SQLite relational persistence with foreign keys, constraints, and monotonic IDs
- Signed HS256 JWT authentication, PBKDF2 password hashing, RBAC, and rate limiting
- Scikit-Learn Random Forest symptom diagnosis + persisted consultation history
- Honest medical imaging endpoint & dataset collection compatible with train_vision.py
- LLM/NLP layer: spaCy symptom extraction + Ollama/Gemini chat endpoints
"""

from collections import Counter, defaultdict
from datetime import datetime, timezone
import json
import logging
import os
import pickle
import re
import secrets
import smtplib
import time
import uuid
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from typing import Any, Dict, List, Optional

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from fastapi.staticfiles import StaticFiles
import numpy as np
from pydantic import BaseModel, Field, field_validator, ValidationError
from starlette.concurrency import run_in_threadpool

from ai_engine import (
    FR_SYMPTOM_MAP,
    check_ollama_available,
    explain_rf_prediction,
    extract_symptoms_from_text,
    generate_llm_or_rag_reply,
    get_disease_rag_context,
    get_rag_index,
    is_spacy_available,
)

from database import (
    DEFAULT_DATA_DIR,
    DEFAULT_USER_NOTIFICATION_PREFS,
    create_sqlite_backup,
    get_conn,
    init_db,
    log_audit,
    next_id,
    row_to_consultation,
    row_to_examen,
    row_to_ordonnance,
    row_to_patient,
    row_to_rendezvous,
    row_to_user,
    utc_now_iso,
)
from security import (
    MAX_MEDICAL_IMAGE_BYTES,
    create_access_token,
    decode_access_token,
    decode_and_validate_avatar_data_url,
    detect_image_format,
    hash_otp_code,
    hash_password,
    is_admin_role,
    is_safe_identifier,
    is_valid_email,
    normalize_text,
    rate_limiter,
    sanitize_label_folder,
    verify_password,
)

# ─── Environment & Logging ────────────────────────────────────────────────────

BASE_DIR = os.path.dirname(__file__)
load_dotenv(os.path.join(BASE_DIR, ".env"))

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("sinadiag")

DATA_DIR = os.getenv("SINADIAG_DATA_DIR") or DEFAULT_DATA_DIR
os.makedirs(DATA_DIR, exist_ok=True)

AVATARS_DIR = os.path.join(DATA_DIR, "avatars")
os.makedirs(AVATARS_DIR, exist_ok=True)

BACKUPS_DIR = os.path.join(DATA_DIR, "backups")
os.makedirs(BACKUPS_DIR, exist_ok=True)

init_db(data_dir=DATA_DIR)

# ─── App & Middleware ─────────────────────────────────────────────────────────

app = FastAPI(
    title="SinaDiag AI & Medical API",
    description="Backend sécurisé pour SinaDiag – Random Forest ML + SQLite + Auth JWT.",
    version="3.0.0",
)

_default_origins = (
    "http://localhost:8080,http://127.0.0.1:8080,"
    "http://localhost:5173,http://127.0.0.1:5173,"
    "http://localhost:3000,http://127.0.0.1:3000"
)
ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", _default_origins).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept"],
)


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), geolocation=(), microphone=()"
    return response


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(status_code=500, content={"detail": "Erreur interne du serveur."})


app.mount("/avatars", StaticFiles(directory=AVATARS_DIR), name="avatars")

# ─── ML Model Loading ─────────────────────────────────────────────────────────

MODEL_PATH = os.path.join(DATA_DIR, "model.pkl")
SYMPTOMS_PATH = os.path.join(DATA_DIR, "symptoms.pkl")
CLASSES_PATH = os.path.join(DATA_DIR, "classes.pkl")
SCHEMA_PATH = os.path.join(DATA_DIR, "feature_schema.json")
METRICS_PATH = os.path.join(DATA_DIR, "metrics.json")

ml_model: Any = None
symptom_cols: List[str] = []
disease_classes: List[str] = []
model_metrics: Dict[str, Any] = {}
schema_sha256: Optional[str] = None


def _validate_ml_schema(
    loaded_model: Any,
    loaded_symptoms: List[str],
    loaded_classes: List[str],
    data_dir: str = DATA_DIR,
) -> Optional[str]:
    """Verify 132-feature ordering, uniqueness, class bijection, and feature_schema.json SHA-256."""
    import hashlib

    if not isinstance(loaded_symptoms, list) or not loaded_symptoms:
        raise ValueError("symptoms.pkl must be a non-empty ordered list.")
    if len(loaded_symptoms) != len(set(loaded_symptoms)):
        raise ValueError("Duplicate symptom columns detected in symptoms.pkl.")
    n_in = getattr(loaded_model, "n_features_in_", None)
    if n_in is not None and int(n_in) != len(loaded_symptoms):
        raise ValueError(f"Model n_features_in_={n_in} != len(symptoms.pkl)={len(loaded_symptoms)}.")
    feat_names_in = getattr(loaded_model, "feature_names_in_", None)
    if feat_names_in is not None and list(feat_names_in) != loaded_symptoms:
        raise ValueError("Model feature_names_in_ does not match symptoms.pkl order/names.")
    raw_model_classes = list(getattr(loaded_model, "classes_", []))
    if raw_model_classes and all(isinstance(c, (int, np.integer)) for c in raw_model_classes):
        if not loaded_classes or len(loaded_classes) < max(int(c) for c in raw_model_classes) + 1:
            raise ValueError("Integer model classes_ require compatible classes.pkl label list/encoder.")
    elif loaded_classes and set(map(str, raw_model_classes)) != set(map(str, loaded_classes)):
        raise ValueError("Model classes_ do not match classes.pkl.")

    computed_sha = hashlib.sha256(json.dumps(loaded_symptoms).encode("utf-8")).hexdigest()
    schema_file = os.path.join(data_dir, "feature_schema.json")
    if os.path.exists(schema_file):
        with open(schema_file, "r", encoding="utf-8") as sf:
            schema_doc = json.load(sf)
        expected_cols = schema_doc.get("feature_columns_in_model_order")
        expected_sha = schema_doc.get("feature_schema_sha256")
        if expected_cols and list(expected_cols) != loaded_symptoms:
            raise ValueError("symptoms.pkl mismatches feature_schema.json column order/names.")
        if expected_sha and expected_sha != computed_sha:
            raise ValueError(f"Feature schema SHA-256 mismatch: {computed_sha} != {expected_sha}.")
    return computed_sha


def _load_ml() -> None:
    global ml_model, symptom_cols, disease_classes, model_metrics, schema_sha256
    if os.path.exists(MODEL_PATH) and os.path.exists(SYMPTOMS_PATH):
        with open(MODEL_PATH, "rb") as f:
            loaded_model = pickle.load(f)
        with open(SYMPTOMS_PATH, "rb") as f:
            loaded_symptoms = pickle.load(f)
        loaded_classes: List[str] = []
        if os.path.exists(CLASSES_PATH):
            with open(CLASSES_PATH, "rb") as f:
                raw_cls = pickle.load(f)
                loaded_classes = (
                    [str(c) for c in raw_cls.classes_]
                    if hasattr(raw_cls, "classes_")
                    else [str(c) for c in raw_cls]
                )
        sha = _validate_ml_schema(loaded_model, loaded_symptoms, loaded_classes, DATA_DIR)
        ml_model = loaded_model
        symptom_cols = loaded_symptoms
        disease_classes = loaded_classes or [str(c) for c in getattr(loaded_model, "classes_", [])]
        schema_sha256 = sha
        if os.path.exists(METRICS_PATH):
            try:
                with open(METRICS_PATH, "r", encoding="utf-8") as f:
                    model_metrics = json.load(f)
            except Exception:
                model_metrics = {}
        logger.info(
            "ML model loaded: %d symptoms, %d diseases (schema_sha256=%s)",
            len(symptom_cols),
            len(disease_classes),
            (schema_sha256 or "")[:12],
        )
    else:
        logger.warning("ML model artifacts not found in %s. Run train.py first.", DATA_DIR)


_load_ml()

# ─── Email Helper ─────────────────────────────────────────────────────────────


def send_email(to_email: str, subject: str, body: str) -> None:
    """Send an email via SMTP_SSL. Raises HTTPException(503) if SMTP is not configured."""
    smtp_host = os.getenv("SMTP_HOST", "smtp.gmail.com")
    smtp_port = int(os.getenv("SMTP_PORT", "465"))
    smtp_user = os.getenv("SMTP_USER")
    smtp_password = os.getenv("SMTP_PASSWORD")

    if (
        not smtp_user
        or not smtp_password
        or smtp_user in {"votre_email@gmail.com", "your-email@example.com"}
    ):
        logger.warning("SMTP credentials missing; cannot send email to %s", to_email)
        raise HTTPException(
            status_code=503,
            detail="Le service d'envoi d'e-mails (SMTP) n'est pas configuré sur le serveur.",
        )

    msg = MIMEMultipart()
    msg["From"] = smtp_user
    msg["To"] = to_email
    msg["Subject"] = subject
    msg.attach(MIMEText(body, "plain", "utf-8"))

    try:
        with smtplib.SMTP_SSL(smtp_host, smtp_port, timeout=10) as server:
            server.login(smtp_user, smtp_password)
            server.send_message(msg)
    except Exception as exc:
        logger.error("SMTP error sending to %s: %s", to_email, exc)
        raise HTTPException(
            status_code=502,
            detail="Erreur lors de l'envoi de l'e-mail. Vérifiez la configuration SMTP.",
        ) from exc


# ─── Auth Dependencies ────────────────────────────────────────────────────────

bearer_scheme = HTTPBearer(auto_error=False)


def _client_ip(request: Request) -> str:
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def _enforce_rate_limit(request: Request, bucket: str, max_requests: int, window_seconds: int) -> None:
    if not rate_limiter.check(_client_ip(request), bucket, max_requests, window_seconds):
        raise HTTPException(
            status_code=429,
            detail="Trop de tentatives. Veuillez patienter avant de réessayer.",
        )


async def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
) -> Dict[str, Any]:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(status_code=401, detail="Authentification requise.")
    try:
        payload = decode_access_token(credentials.credentials, data_dir=DATA_DIR)
    except ValueError as exc:
        raise HTTPException(status_code=401, detail=str(exc)) from exc

    user_id = payload["sub"]
    jti = payload.get("jti")
    with get_conn() as conn:
        if jti:
            revoked = conn.execute("SELECT 1 FROM revoked_tokens WHERE jti = ?", (jti,)).fetchone()
            if revoked is not None:
                raise HTTPException(status_code=401, detail="Session révoquée. Veuillez vous reconnecter.")
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    if row is None:
        raise HTTPException(status_code=401, detail="Utilisateur introuvable.")
    user = row_to_user(row)
    if not user["is_active"]:
        raise HTTPException(status_code=403, detail="Ce compte a été désactivé.")
    return user


async def require_admin(current_user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    if not current_user.get("is_admin"):
        raise HTTPException(
            status_code=403,
            detail="Accès refusé. Privilèges administrateur (Médecin chef) requis.",
        )
    return current_user


# ─── Pydantic Schemas ─────────────────────────────────────────────────────────

class UserRegistration(BaseModel):
    firstName: str = ""
    lastName: str = ""
    full_name: str = ""
    email: str
    password: str
    role: str = "Médecin"

    @field_validator("email")
    @classmethod
    def check_email(cls, v: str) -> str:
        if not is_valid_email(v):
            raise ValueError("Adresse e-mail invalide.")
        return v.strip()

    @field_validator("password")
    @classmethod
    def check_password(cls, v: str) -> str:
        if len(v or "") < 8:
            raise ValueError("Le mot de passe doit contenir au moins 8 caractères.")
        return v


class UserLogin(BaseModel):
    email: str
    password: str


class VerifyCodeBase(BaseModel):
    email: str
    code: str


class ResetPasswordRequest(BaseModel):
    email: str
    code: str
    newPassword: str

    @field_validator("newPassword")
    @classmethod
    def check_new_password(cls, v: str) -> str:
        if len(v or "") < 8:
            raise ValueError("Le mot de passe doit contenir au moins 8 caractères.")
        return v


class UpdateProfileRequest(BaseModel):
    user_id: Optional[str] = None
    firstName: Optional[str] = None
    lastName: Optional[str] = None
    full_name: Optional[str] = None
    role: Optional[str] = None
    avatar_url: Optional[str] = None
    two_fa_enabled: Optional[bool] = None
    notification_preferences: Optional[Dict[str, bool]] = None


class NotificationPreferencesPayload(BaseModel):
    email_alerts: Optional[bool] = None
    result_notifications: Optional[bool] = None
    appointment_reminders: Optional[bool] = None
    product_updates: Optional[bool] = None


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str

    @field_validator("new_password")
    @classmethod
    def check_new_password(cls, v: str) -> str:
        if len(v or "") < 8:
            raise ValueError("Le nouveau mot de passe doit contenir au moins 8 caractères.")
        return v


class VerifyDeleteRequest(BaseModel):
    user_id: str
    password: str


class AdminCreateUserRequest(BaseModel):
    firstName: str
    lastName: str
    email: str
    password: str
    role: str = "Médecin"
    is_admin: bool = False

    @field_validator("email")
    @classmethod
    def check_email(cls, v: str) -> str:
        if not is_valid_email(v):
            raise ValueError("Adresse e-mail invalide.")
        return v.strip()

    @field_validator("password")
    @classmethod
    def check_password(cls, v: str) -> str:
        if len(v or "") < 8:
            raise ValueError("Le mot de passe doit contenir au moins 8 caractères.")
        return v


class AdminUpdateUserRequest(BaseModel):
    firstName: Optional[str] = None
    lastName: Optional[str] = None
    role: Optional[str] = None
    is_admin: Optional[bool] = None
    is_active: Optional[bool] = None


class PatientPayload(BaseModel):
    nom: str = Field(..., min_length=1, max_length=120)
    prenom: str = Field(default="", max_length=120)
    age: Optional[int] = Field(default=None, ge=0, le=150)
    type: str = Field(default="etudiant")
    faculte: Optional[str] = None
    faculté: Optional[str] = None
    niveau: Optional[str] = None
    departement: Optional[str] = None
    département: Optional[str] = None
    grade: Optional[str] = None
    service: Optional[str] = None
    poste: Optional[str] = None
    derniereConsultation: Optional[str] = None
    statut: str = "Actif"
    email: Optional[str] = ""
    telephone: Optional[str] = ""
    cin: Optional[str] = ""
    sexe: Optional[str] = ""
    dateNaissance: Optional[str] = None
    adresse: Optional[str] = ""
    antecedentsMedicaux: Optional[str] = ""
    allergies: Optional[str] = ""
    medicamentsActuels: Optional[str] = ""
    contactUrgence: Optional[str] = ""
    assuranceMedicale: Optional[str] = ""
    diagnostic: Optional[str] = ""
    doctor_id: Optional[str] = None


class PatientUpdatePayload(BaseModel):
    nom: Optional[str] = Field(default=None, min_length=1, max_length=120)
    prenom: Optional[str] = None
    age: Optional[int] = Field(default=None, ge=0, le=150)
    type: Optional[str] = None
    faculte: Optional[str] = None
    faculté: Optional[str] = None
    niveau: Optional[str] = None
    departement: Optional[str] = None
    département: Optional[str] = None
    grade: Optional[str] = None
    service: Optional[str] = None
    poste: Optional[str] = None
    derniereConsultation: Optional[str] = None
    statut: Optional[str] = None
    email: Optional[str] = None
    telephone: Optional[str] = None
    cin: Optional[str] = None
    sexe: Optional[str] = None
    dateNaissance: Optional[str] = None
    adresse: Optional[str] = None
    antecedentsMedicaux: Optional[str] = None
    allergies: Optional[str] = None
    medicamentsActuels: Optional[str] = None
    contactUrgence: Optional[str] = None
    assuranceMedicale: Optional[str] = None
    diagnostic: Optional[str] = None


class PredictRequest(BaseModel):
    symptoms: List[str] = Field(..., min_length=1)


class ConsultationCreateRequest(BaseModel):
    patient_id: Optional[str] = None
    patient_name: str = Field(..., min_length=1, max_length=180)
    symptoms: List[str] = Field(default_factory=list)
    predictions: List[Dict[str, Any]] = Field(default_factory=list)
    predicted_disease: str = Field(..., min_length=1, max_length=200)
    confidence: float = Field(..., ge=0.0, le=100.0)
    model_version: str = "RF-v2.0"
    notes: Optional[str] = ""


class ConsultationUpdateRequest(BaseModel):
    patient_id: Optional[str] = None
    patient_name: Optional[str] = Field(default=None, min_length=1, max_length=180)
    symptoms: Optional[List[str]] = None
    predictions: Optional[List[Dict[str, Any]]] = None
    predicted_disease: Optional[str] = Field(default=None, min_length=1, max_length=200)
    confidence: Optional[float] = Field(default=None, ge=0.0, le=100.0)
    notes: Optional[str] = None


class ExamenPayload(BaseModel):
    patient: str = Field(..., min_length=1)
    patientId: Optional[str] = ""
    type: str = Field(..., min_length=1)
    categorie: str = Field(..., min_length=1)
    date: str = Field(..., min_length=1)
    medecin: str = Field(..., min_length=1)
    diagnostic: str = Field(..., min_length=1)
    orientation: str = Field(..., min_length=1)
    urgence: str = "Normal"
    statut: str = "En attente"


class MedicamentItem(BaseModel):
    nom: str = Field(..., min_length=1)
    posologie: str = ""
    duree: str = ""


class OrdonnancePayload(BaseModel):
    patient: str = Field(..., min_length=1)
    patientId: Optional[str] = ""
    medecin: str = Field(..., min_length=1)
    date: str = Field(..., min_length=1)
    duree: Optional[str] = ""
    statut: str = "Active"
    diagnostic: str = Field(..., min_length=1)
    instructions: Optional[str] = ""
    medicaments: List[MedicamentItem] = Field(default_factory=list)


class RendezVousPayload(BaseModel):
    patient: str = Field(..., min_length=1)
    patientId: Optional[str] = ""
    type: str = Field(..., min_length=1)
    date: str = Field(..., min_length=1)
    heure: str = Field(..., min_length=1)
    duree: str = "30 min"
    medecin: str = Field(..., min_length=1)
    cabinet: Optional[str] = ""
    motif: str = Field(..., min_length=1)
    telephone: Optional[str] = ""
    email: Optional[str] = ""
    notes: Optional[str] = ""
    statut: str = "Programmé"


class SendOrdonnanceRequest(BaseModel):
    recipient_email: Optional[str] = None


# ─── OTP Helper ───────────────────────────────────────────────────────────────

def _store_otp(
    email: str,
    purpose: str,
    code: str,
    ttl_seconds: int = 600,
    payload: Optional[Dict[str, Any]] = None,
) -> None:
    now = time.time()
    code_h = hash_otp_code(email, purpose, code, data_dir=DATA_DIR)
    with get_conn() as conn:
        conn.execute(
            """
            INSERT INTO verification_codes (email, purpose, code_hash, payload_json, attempts, max_attempts, expires_at, created_at)
            VALUES (?, ?, ?, ?, 0, 5, ?, ?)
            ON CONFLICT(email, purpose) DO UPDATE SET
                code_hash = excluded.code_hash,
                payload_json = excluded.payload_json,
                attempts = 0,
                expires_at = excluded.expires_at,
                created_at = excluded.created_at
            """,
            (
                email.strip().lower(),
                purpose,
                code_h,
                json.dumps(payload, ensure_ascii=False) if payload is not None else None,
                now + ttl_seconds,
                now,
            ),
        )


def _verify_otp(
    email: str,
    purpose: str,
    code: str,
    consume: bool = True,
    extend_ttl: Optional[int] = None,
) -> Optional[Dict[str, Any]]:
    email_lower = email.strip().lower()
    expected_hash = hash_otp_code(email_lower, purpose, code, data_dir=DATA_DIR)
    with get_conn() as conn:
        row = conn.execute(
            "SELECT * FROM verification_codes WHERE email = ? AND purpose = ?",
            (email_lower, purpose),
        ).fetchone()
        if row is None:
            raise HTTPException(status_code=400, detail="Aucun code en cours ou code expiré.")
        if time.time() > float(row["expires_at"]):
            conn.execute(
                "DELETE FROM verification_codes WHERE email = ? AND purpose = ?",
                (email_lower, purpose),
            )
            raise HTTPException(status_code=400, detail="Le code a expiré. Veuillez en demander un nouveau.")
        if int(row["attempts"]) >= int(row["max_attempts"]):
            conn.execute(
                "DELETE FROM verification_codes WHERE email = ? AND purpose = ?",
                (email_lower, purpose),
            )
            raise HTTPException(status_code=429, detail="Trop de tentatives erronées. Code invalidé.")

        if row["code_hash"] != expected_hash:
            new_attempts = int(row["attempts"]) + 1
            if new_attempts >= int(row["max_attempts"]):
                conn.execute(
                    "DELETE FROM verification_codes WHERE email = ? AND purpose = ?",
                    (email_lower, purpose),
                )
                raise HTTPException(status_code=429, detail="Trop de tentatives erronées. Code invalidé.")
            conn.execute(
                "UPDATE verification_codes SET attempts = ? WHERE email = ? AND purpose = ?",
                (new_attempts, email_lower, purpose),
            )
            raise HTTPException(status_code=400, detail="Code incorrect.")

        payload = json.loads(row["payload_json"]) if row["payload_json"] else None
        if consume:
            conn.execute(
                "DELETE FROM verification_codes WHERE email = ? AND purpose = ?",
                (email_lower, purpose),
            )
        elif extend_ttl is not None:
            conn.execute(
                "UPDATE verification_codes SET expires_at = ? WHERE email = ? AND purpose = ?",
                (time.time() + extend_ttl, email_lower, purpose),
            )
        return payload


# ─── Auth Endpoints ───────────────────────────────────────────────────────────

@app.post("/api/auth/register")
async def register_user(user_data: UserRegistration, request: Request):
    _enforce_rate_limit(request, "register", max_requests=5, window_seconds=60)
    email_lower = user_data.email.lower()
    with get_conn() as conn:
        existing = conn.execute("SELECT id FROM users WHERE email = ?", (email_lower,)).fetchone()
        if existing:
            raise HTTPException(status_code=400, detail="Un utilisateur avec cet e-mail existe déjà.")

    first = user_data.firstName.strip()
    last = user_data.lastName.strip()
    full = user_data.full_name.strip() or f"{first} {last}".strip()
    if not full:
        raise HTTPException(status_code=400, detail="Nom complet requis.")
    if not first and " " in full:
        first, last = full.split(" ", 1)

    # Prevent self-assignment of administrative role during public registration
    requested_role = user_data.role.strip() or "Médecin"
    safe_role = "Médecin" if is_admin_role(requested_role) else requested_role

    pending_payload = {
        "firstName": first,
        "lastName": last,
        "full_name": full,
        "email": user_data.email.strip(),
        "role": safe_role,
        "password_hash": hash_password(user_data.password),
    }
    code = f"{secrets.randbelow(900_000) + 100_000}"
    _store_otp(email_lower, "register", code, ttl_seconds=600, payload=pending_payload)

    body = (
        f"Bonjour {first or full},\n\n"
        f"Bienvenue sur SinaDiag ! Pour valider la création de votre compte, "
        f"veuillez utiliser le code de vérification suivant :\n\n"
        f"{code}\n\n"
        f"Ce code expirera dans 10 minutes.\n\n"
        f"L'équipe SinaDiag."
    )
    await run_in_threadpool(send_email, user_data.email.strip(), "Vérification de votre compte SinaDiag", body)
    return {"message": "Code de vérification envoyé."}


@app.post("/api/auth/verify-registration")
async def verify_registration(req: VerifyCodeBase, request: Request):
    _enforce_rate_limit(request, "verify_reg", max_requests=10, window_seconds=60)
    if not is_valid_email(req.email):
        raise HTTPException(status_code=400, detail="Adresse e-mail invalide.")
    payload = _verify_otp(req.email, "register", req.code, consume=True)
    if not payload:
        raise HTTPException(status_code=400, detail="Données d'inscription introuvables.")

    now = utc_now_iso()
    with get_conn() as conn:
        if conn.execute("SELECT id FROM users WHERE email = ?", (payload["email"].lower(),)).fetchone():
            raise HTTPException(status_code=400, detail="Un utilisateur avec cet e-mail existe déjà.")
        uid = next_id(conn, "U")
        conn.execute(
            """
            INSERT INTO users (
                id, first_name, last_name, full_name, email, password_hash,
                role, is_admin, is_active, two_fa_enabled, created_at, updated_at, last_login_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 1, 0, ?, ?, ?)
            """,
            (
                uid,
                payload["firstName"],
                payload["lastName"],
                payload["full_name"],
                payload["email"],
                payload["password_hash"],
                payload["role"],
                now,
                now,
                now,
            ),
        )
        row = conn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()
        log_audit(conn, uid, "USER_REGISTERED", "user", uid)

    safe_user = row_to_user(row)
    token = create_access_token(safe_user["id"], safe_user["role"], is_admin=False, data_dir=DATA_DIR)
    return {"message": "Utilisateur créé avec succès", "user": safe_user, "token": token}


@app.post("/api/auth/login")
async def login_user(login_data: UserLogin, request: Request):
    _enforce_rate_limit(request, "login", max_requests=10, window_seconds=60)
    email_clean = login_data.email.strip().lower()
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM users WHERE email = ?", (email_clean,)).fetchone()
        if row is None or not verify_password(login_data.password, row["password_hash"]):
            raise HTTPException(status_code=401, detail="Email ou mot de passe incorrect.")
        if not bool(row["is_active"]):
            raise HTTPException(status_code=403, detail="Votre compte est bloqué. Contactez un administrateur.")

        user = row_to_user(row)
        if user["two_fa_enabled"]:
            code = f"{secrets.randbelow(900_000) + 100_000}"
            _store_otp(user["email"], "two_fa", code, ttl_seconds=300, payload={"user_id": user["id"]})
            body = (
                f"Bonjour {user['firstName'] or user['full_name']},\n\n"
                f"Votre code d'authentification à deux facteurs (2FA) SinaDiag est :\n\n"
                f"{code}\n\n"
                f"Ce code expire dans 5 minutes.\n\nL'équipe SinaDiag."
            )
            await run_in_threadpool(send_email, user["email"], "Code de connexion 2FA SinaDiag", body)
            return {
                "requires_2fa": True,
                "email": user["email"],
                "message": "Code de vérification 2FA envoyé par e-mail.",
            }

        conn.execute("UPDATE users SET last_login_at = ? WHERE id = ?", (utc_now_iso(), user["id"]))
        log_audit(conn, user["id"], "USER_LOGIN", "user", user["id"])

    token = create_access_token(
        user["id"], user["role"], is_admin=user["is_admin"], data_dir=DATA_DIR
    )
    return {"requires_2fa": False, "token": token, "user": user}


@app.post("/api/auth/verify-2fa")
async def verify_two_fa(req: VerifyCodeBase, request: Request):
    _enforce_rate_limit(request, "verify_2fa", max_requests=10, window_seconds=60)
    payload = _verify_otp(req.email, "two_fa", req.code, consume=True)
    user_id = (payload or {}).get("user_id")
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        if row is None or not bool(row["is_active"]):
            raise HTTPException(status_code=401, detail="Utilisateur invalide ou bloqué.")
        conn.execute("UPDATE users SET last_login_at = ? WHERE id = ?", (utc_now_iso(), user_id))
        log_audit(conn, user_id, "USER_LOGIN_2FA", "user", user_id)
    user = row_to_user(row)
    token = create_access_token(
        user["id"], user["role"], is_admin=user["is_admin"], data_dir=DATA_DIR
    )
    return {"token": token, "user": user}


@app.get("/api/auth/me")
async def get_me(current_user: Dict[str, Any] = Depends(get_current_user)):
    return {"user": current_user}


@app.post("/api/auth/refresh")
async def refresh_token(current_user: Dict[str, Any] = Depends(get_current_user)):
    token = create_access_token(
        current_user["id"],
        current_user["role"],
        is_admin=current_user["is_admin"],
        data_dir=DATA_DIR,
    )
    return {"token": token, "user": current_user}


@app.post("/api/auth/logout")
async def logout_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
):
    if credentials and credentials.scheme.lower() == "bearer":
        try:
            payload = decode_access_token(credentials.credentials, data_dir=DATA_DIR)
            jti = payload.get("jti")
            exp = float(payload.get("exp") or (time.time() + 86_400))
            if jti:
                with get_conn() as conn:
                    conn.execute("DELETE FROM revoked_tokens WHERE expires_at < ?", (time.time(),))
                    conn.execute(
                        "INSERT OR REPLACE INTO revoked_tokens (jti, expires_at) VALUES (?, ?)",
                        (jti, exp),
                    )
                    log_audit(conn, payload.get("sub"), "USER_LOGOUT", "user", payload.get("sub"))
        except ValueError:
            pass
    return {"message": "Déconnexion réussie."}


@app.get("/api/auth/preferences")
async def get_notification_preferences(current_user: Dict[str, Any] = Depends(get_current_user)):
    return {"notification_preferences": current_user["notification_preferences"]}


@app.put("/api/auth/preferences")
async def update_notification_preferences(
    req: NotificationPreferencesPayload,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    current_prefs = dict(DEFAULT_USER_NOTIFICATION_PREFS)
    current_prefs.update(current_user.get("notification_preferences") or {})
    updates = req.model_dump(exclude_none=True)
    for k, v in updates.items():
        if k in DEFAULT_USER_NOTIFICATION_PREFS:
            current_prefs[k] = bool(v)

    with get_conn() as conn:
        conn.execute(
            "UPDATE users SET notification_prefs_json = ?, updated_at = ? WHERE id = ?",
            (json.dumps(current_prefs, ensure_ascii=False), utc_now_iso(), current_user["id"]),
        )
        log_audit(conn, current_user["id"], "PREFERENCES_UPDATED", "user", current_user["id"])

    return {"message": "Préférences mises à jour.", "notification_preferences": current_prefs}


@app.put("/api/auth/profile")
async def update_profile(
    req: UpdateProfileRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    target_id = req.user_id or current_user["id"]
    if not is_safe_identifier(target_id):
        raise HTTPException(status_code=400, detail="Identifiant utilisateur invalide.")
    if target_id != current_user["id"] and not current_user["is_admin"]:
        raise HTTPException(status_code=403, detail="Modification d'un autre profil interdite.")

    with get_conn() as conn:
        row = conn.execute("SELECT * FROM users WHERE id = ?", (target_id,)).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Utilisateur non trouvé.")

        first_name = req.firstName.strip() if req.firstName is not None else row["first_name"]
        last_name = req.lastName.strip() if req.lastName is not None else row["last_name"]
        if req.full_name is not None and req.full_name.strip():
            full_name = req.full_name.strip()
            if req.firstName is None and req.lastName is None and " " in full_name:
                first_name, last_name = full_name.split(" ", 1)
        elif req.firstName is not None or req.lastName is not None:
            full_name = f"{first_name} {last_name}".strip()
        else:
            full_name = row["full_name"]

        role = row["role"]
        is_admin_flag = int(row["is_admin"])
        if req.role is not None and req.role.strip():
            requested = req.role.strip()
            if is_admin_role(requested) and not current_user["is_admin"]:
                raise HTTPException(status_code=403, detail="Attribution du rôle administrateur refusée.")
            role = requested
            if current_user["is_admin"]:
                is_admin_flag = 1 if is_admin_role(requested) else int(row["is_admin"])

        avatar_url = row["avatar_url"]
        if req.avatar_url is not None:
            if req.avatar_url == "":
                avatar_url = None
            elif req.avatar_url.startswith("data:image/"):
                try:
                    raw_img, ext = decode_and_validate_avatar_data_url(req.avatar_url)
                except ValueError as exc:
                    raise HTTPException(status_code=400, detail=str(exc)) from exc
                file_path = os.path.join(AVATARS_DIR, f"{target_id}.{ext}")
                with open(file_path, "wb") as f:
                    f.write(raw_img)
                avatar_url = f"/avatars/{target_id}.{ext}?v={int(time.time())}"
            elif req.avatar_url.startswith("/avatars/"):
                avatar_url = req.avatar_url
            else:
                raise HTTPException(status_code=400, detail="URL d'avatar non autorisée.")

        two_fa = int(req.two_fa_enabled) if req.two_fa_enabled is not None else int(row["two_fa_enabled"])
        notif_json = row["notification_prefs_json"] if "notification_prefs_json" in row.keys() else None
        if req.notification_preferences is not None:
            merged_prefs = dict(DEFAULT_USER_NOTIFICATION_PREFS)
            if notif_json:
                try:
                    merged_prefs.update(json.loads(notif_json))
                except Exception:
                    pass
            for k, v in req.notification_preferences.items():
                if k in DEFAULT_USER_NOTIFICATION_PREFS:
                    merged_prefs[k] = bool(v)
            notif_json = json.dumps(merged_prefs, ensure_ascii=False)

        conn.execute(
            """
            UPDATE users
            SET first_name = ?, last_name = ?, full_name = ?, role = ?, is_admin = ?,
                avatar_url = ?, two_fa_enabled = ?, notification_prefs_json = ?, updated_at = ?
            WHERE id = ?
            """,
            (
                first_name,
                last_name,
                full_name,
                role,
                is_admin_flag,
                avatar_url,
                two_fa,
                notif_json,
                utc_now_iso(),
                target_id,
            ),
        )
        updated = conn.execute("SELECT * FROM users WHERE id = ?", (target_id,)).fetchone()
        log_audit(conn, current_user["id"], "PROFILE_UPDATED", "user", target_id)

    return {"message": "Profil mis à jour", "user": row_to_user(updated)}


@app.post("/api/auth/change-password")
async def change_password(
    req: ChangePasswordRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM users WHERE id = ?", (current_user["id"],)).fetchone()
        if row is None or not verify_password(req.current_password, row["password_hash"]):
            raise HTTPException(status_code=400, detail="Mot de passe actuel incorrect.")
        conn.execute(
            "UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?",
            (hash_password(req.new_password), utc_now_iso(), current_user["id"]),
        )
        log_audit(conn, current_user["id"], "PASSWORD_CHANGED", "user", current_user["id"])
    return {"message": "Mot de passe modifié avec succès."}


@app.post("/api/auth/account/verify-delete")
async def verify_delete(
    req: VerifyDeleteRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    if req.user_id != current_user["id"] and not current_user["is_admin"]:
        raise HTTPException(status_code=403, detail="Action non autorisée.")
    with get_conn() as conn:
        row = conn.execute("SELECT password_hash FROM users WHERE id = ?", (req.user_id,)).fetchone()
    if row is None:
        return {"valid": False}
    return {"valid": verify_password(req.password, row["password_hash"])}


@app.delete("/api/auth/account/{user_id}")
async def delete_account(
    user_id: str,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    if user_id != current_user["id"] and not current_user["is_admin"]:
        raise HTTPException(status_code=403, detail="Suppression d'un autre compte interdite.")
    with get_conn() as conn:
        cur = conn.execute("DELETE FROM users WHERE id = ?", (user_id,))
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Utilisateur non trouvé.")
        log_audit(conn, current_user["id"], "ACCOUNT_DELETED", "user", user_id)
    return {"message": "Compte supprimé avec succès."}


@app.post("/api/auth/forgot-password")
async def forgot_password(req: Dict[str, str], request: Request):
    _enforce_rate_limit(request, "forgot_password", max_requests=5, window_seconds=60)
    email = (req.get("email") or "").strip()
    if not is_valid_email(email):
        raise HTTPException(status_code=400, detail="Adresse e-mail invalide.")
    email_lower = email.lower()
    with get_conn() as conn:
        row = conn.execute("SELECT email FROM users WHERE email = ?", (email_lower,)).fetchone()
    if row is None:
        return {"message": "Si l'adresse correspond à un compte, un code a été envoyé."}

    code = f"{secrets.randbelow(900_000) + 100_000}"
    _store_otp(email_lower, "reset", code, ttl_seconds=600)
    body = (
        "Bonjour,\n\n"
        "Vous avez demandé la réinitialisation de votre mot de passe SinaDiag.\n"
        f"Voici votre code de vérification à 6 chiffres :\n\n{code}\n\n"
        "Ce code expire dans 10 minutes.\n\nL'équipe SinaDiag."
    )
    await run_in_threadpool(send_email, email, "Récupération de votre compte SinaDiag", body)
    return {"message": "Code de vérification envoyé avec succès."}


@app.post("/api/auth/verify-code")
async def verify_code(req: VerifyCodeBase, request: Request):
    _enforce_rate_limit(request, "verify_reset", max_requests=10, window_seconds=60)
    _verify_otp(req.email, "reset", req.code, consume=False, extend_ttl=300)
    return {"message": "Code vérifié avec succès."}


@app.post("/api/auth/reset-password")
async def reset_password(req: ResetPasswordRequest, request: Request):
    _enforce_rate_limit(request, "reset_password", max_requests=5, window_seconds=60)
    _verify_otp(req.email, "reset", req.code, consume=True)
    email_lower = req.email.strip().lower()
    with get_conn() as conn:
        row = conn.execute("SELECT id FROM users WHERE email = ?", (email_lower,)).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Utilisateur introuvable.")
        conn.execute(
            "UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?",
            (hash_password(req.newPassword), utc_now_iso(), row["id"]),
        )
        log_audit(conn, row["id"], "PASSWORD_RESET", "user", row["id"])
    return {"message": "Mot de passe réinitialisé avec succès."}


# ─── Admin / Account Management Endpoints ─────────────────────────────────────

@app.get("/api/auth/users")
async def list_users(admin_user: Dict[str, Any] = Depends(require_admin)):
    with get_conn() as conn:
        rows = conn.execute("SELECT * FROM users ORDER BY created_at ASC").fetchall()
    return [row_to_user(r) for r in rows]


@app.post("/api/auth/users", status_code=201)
async def admin_create_user(
    req: AdminCreateUserRequest,
    admin_user: Dict[str, Any] = Depends(require_admin),
):
    now = utc_now_iso()
    email_lower = req.email.lower()
    with get_conn() as conn:
        if conn.execute("SELECT id FROM users WHERE email = ?", (email_lower,)).fetchone():
            raise HTTPException(status_code=400, detail="Un utilisateur avec cet e-mail existe déjà.")
        uid = next_id(conn, "U")
        full = f"{req.firstName.strip()} {req.lastName.strip()}".strip()
        is_adm = 1 if (req.is_admin or is_admin_role(req.role)) else 0
        conn.execute(
            """
            INSERT INTO users (
                id, first_name, last_name, full_name, email, password_hash,
                role, is_admin, is_active, two_fa_enabled, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?, ?)
            """,
            (
                uid,
                req.firstName.strip(),
                req.lastName.strip(),
                full,
                req.email.strip(),
                hash_password(req.password),
                req.role.strip(),
                is_adm,
                now,
                now,
            ),
        )
        row = conn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()
        log_audit(conn, admin_user["id"], "ADMIN_CREATE_USER", "user", uid)
    return row_to_user(row)


@app.put("/api/auth/users/{user_id}")
async def admin_update_user(
    user_id: str,
    req: AdminUpdateUserRequest,
    admin_user: Dict[str, Any] = Depends(require_admin),
):
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Utilisateur introuvable.")
        first = req.firstName.strip() if req.firstName is not None else row["first_name"]
        last = req.lastName.strip() if req.lastName is not None else row["last_name"]
        full = f"{first} {last}".strip() or row["full_name"]
        role = req.role.strip() if req.role is not None else row["role"]
        is_adm = int(req.is_admin) if req.is_admin is not None else (1 if is_admin_role(role) else int(row["is_admin"]))
        is_act = int(req.is_active) if req.is_active is not None else int(row["is_active"])
        if user_id == admin_user["id"] and not is_act:
            raise HTTPException(status_code=400, detail="Vous ne pouvez pas bloquer votre propre compte.")
        conn.execute(
            """
            UPDATE users
            SET first_name = ?, last_name = ?, full_name = ?, role = ?, is_admin = ?, is_active = ?, updated_at = ?
            WHERE id = ?
            """,
            (first, last, full, role, is_adm, is_act, utc_now_iso(), user_id),
        )
        updated = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        log_audit(conn, admin_user["id"], "ADMIN_UPDATE_USER", "user", user_id)
    return row_to_user(updated)


@app.patch("/api/auth/users/{user_id}/status")
async def admin_toggle_user_status(
    user_id: str,
    admin_user: Dict[str, Any] = Depends(require_admin),
):
    if user_id == admin_user["id"]:
        raise HTTPException(status_code=400, detail="Vous ne pouvez pas modifier votre propre statut.")
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Utilisateur introuvable.")
        new_active = 0 if int(row["is_active"]) else 1
        conn.execute(
            "UPDATE users SET is_active = ?, updated_at = ? WHERE id = ?",
            (new_active, utc_now_iso(), user_id),
        )
        updated = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        log_audit(conn, admin_user["id"], "ADMIN_TOGGLE_STATUS", "user", user_id, {"is_active": bool(new_active)})
    return row_to_user(updated)


@app.delete("/api/auth/users/{user_id}")
async def admin_delete_user(
    user_id: str,
    admin_user: Dict[str, Any] = Depends(require_admin),
):
    if user_id == admin_user["id"]:
        raise HTTPException(status_code=400, detail="Vous ne pouvez pas supprimer votre propre compte.")
    with get_conn() as conn:
        cur = conn.execute("DELETE FROM users WHERE id = ?", (user_id,))
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Utilisateur introuvable.")
        log_audit(conn, admin_user["id"], "ADMIN_DELETE_USER", "user", user_id)
    return {"message": "Utilisateur supprimé avec succès."}


@app.get("/api/admin/settings")
async def get_system_settings(admin_user: Dict[str, Any] = Depends(require_admin)):
    with get_conn() as conn:
        rows = conn.execute("SELECT key, value_json FROM system_settings").fetchall()
    return {r["key"]: json.loads(r["value_json"]) for r in rows}


@app.put("/api/admin/settings")
async def update_system_settings(
    payload: Dict[str, Any],
    admin_user: Dict[str, Any] = Depends(require_admin),
):
    allowed_keys = {"notifications", "security", "permissions", "database"}
    now = utc_now_iso()
    with get_conn() as conn:
        for key, value in payload.items():
            if key not in allowed_keys or not isinstance(value, dict):
                raise HTTPException(status_code=400, detail=f"Section de paramètres invalide: {key}")
            conn.execute(
                """
                INSERT INTO system_settings (key, value_json, updated_at) VALUES (?, ?, ?)
                ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at
                """,
                (key, json.dumps(value, ensure_ascii=False), now),
            )
        log_audit(conn, admin_user["id"], "SETTINGS_UPDATED", "system_settings", "all")
        rows = conn.execute("SELECT key, value_json FROM system_settings").fetchall()
    return {r["key"]: json.loads(r["value_json"]) for r in rows}


@app.post("/api/admin/backup")
async def trigger_backup(admin_user: Dict[str, Any] = Depends(require_admin)):
    dest_path = create_sqlite_backup(BACKUPS_DIR)
    now = utc_now_iso()
    size_bytes = os.path.getsize(dest_path)
    with get_conn() as conn:
        row = conn.execute("SELECT value_json FROM system_settings WHERE key = 'database'").fetchone()
        db_settings = json.loads(row["value_json"]) if row else {}
        db_settings["lastBackup"] = now
        conn.execute(
            "INSERT OR REPLACE INTO system_settings (key, value_json, updated_at) VALUES ('database', ?, ?)",
            (json.dumps(db_settings, ensure_ascii=False), now),
        )
        log_audit(conn, admin_user["id"], "DATABASE_BACKUP", "database", os.path.basename(dest_path))
    return {
        "message": "Sauvegarde effectuée avec succès.",
        "filename": os.path.basename(dest_path),
        "size_bytes": size_bytes,
        "timestamp": now,
    }


@app.get("/api/admin/export")
async def export_all_data(admin_user: Dict[str, Any] = Depends(require_admin)):
    with get_conn() as conn:
        users = [row_to_user(r) for r in conn.execute("SELECT * FROM users").fetchall()]
        patients = [row_to_patient(r) for r in conn.execute("SELECT * FROM patients").fetchall()]
        consultations = [row_to_consultation(r) for r in conn.execute("SELECT * FROM consultations").fetchall()]
        examens = [row_to_examen(r) for r in conn.execute("SELECT * FROM examens").fetchall()]
        ordonnances = [row_to_ordonnance(r) for r in conn.execute("SELECT * FROM ordonnances").fetchall()]
        rendezvous = [row_to_rendezvous(r) for r in conn.execute("SELECT * FROM rendezvous").fetchall()]
        log_audit(conn, admin_user["id"], "DATA_EXPORTED", "database", "json")
    return {
        "exported_at": utc_now_iso(),
        "users": users,
        "patients": patients,
        "consultations": consultations,
        "examens": examens,
        "ordonnances": ordonnances,
        "rendezvous": rendezvous,
    }


@app.get("/api/admin/audit-logs")
async def list_audit_logs(
    limit: int = 50,
    admin_user: Dict[str, Any] = Depends(require_admin),
):
    safe_limit = max(1, min(limit, 200))
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT * FROM audit_logs ORDER BY id DESC LIMIT ?", (safe_limit,)
        ).fetchall()
    return [
        {
            "id": r["id"],
            "user_id": r["user_id"],
            "action": r["action"],
            "target_type": r["target_type"],
            "target_id": r["target_id"],
            "details": json.loads(r["details_json"] or "{}"),
            "created_at": r["created_at"],
        }
        for r in rows
    ]


# ─── Access Control Helpers for Clinical Records ──────────────────────────────

def _can_access_patient(patient_row: Any, user: Dict[str, Any], write: bool = False) -> bool:
    if user.get("is_admin"):
        return True
    doc_id = patient_row["doctor_id"]
    if doc_id == user["id"]:
        return True
    if doc_id is None and not write:
        return True
    if doc_id is None and write:
        return True  # Allow authenticated doctor to update/claim shared seed record cleanly
    return False


def _compute_age(date_naissance: Optional[str]) -> Optional[int]:
    if not date_naissance:
        return None
    try:
        dob = datetime.strptime(date_naissance[:10], "%Y-%m-%d").date()
        today = datetime.now(timezone.utc).date()
        age = today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))
        return max(0, min(150, age))
    except ValueError:
        return None


def _normalize_patient_type(raw_type: Optional[str]) -> str:
    norm = normalize_text(raw_type or "etudiant")
    if norm in {"etudiant", "enseignant", "ats"}:
        return norm
    return raw_type.strip().lower() if raw_type else "etudiant"


def _validate_patient_ref(conn, patient_id: Optional[str], current_user: Dict[str, Any]) -> Optional[str]:
    pid = (patient_id or "").strip()
    if not pid:
        return None
    row = conn.execute("SELECT * FROM patients WHERE id = ?", (pid,)).fetchone()
    if row is None:
        raise HTTPException(status_code=400, detail=f"Patient référencé introuvable ({pid}).")
    if not _can_access_patient(row, current_user, write=False):
        raise HTTPException(status_code=403, detail="Accès non autorisé à ce dossier patient.")
    return pid


# ─── Patients CRUD ────────────────────────────────────────────────────────────

@app.get("/api/patients")
async def get_patients(
    doctor_id: Optional[str] = None,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    with get_conn() as conn:
        if current_user["is_admin"] and doctor_id:
            rows = conn.execute(
                "SELECT * FROM patients WHERE doctor_id = ? OR doctor_id IS NULL ORDER BY created_at DESC",
                (doctor_id,),
            ).fetchall()
        elif current_user["is_admin"] and not doctor_id:
            rows = conn.execute("SELECT * FROM patients ORDER BY created_at DESC").fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM patients WHERE doctor_id = ? OR doctor_id IS NULL ORDER BY created_at DESC",
                (current_user["id"],),
            ).fetchall()
    return [row_to_patient(r) for r in rows]


@app.get("/api/patients/{patient_id}")
async def get_patient(
    patient_id: str,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM patients WHERE id = ?", (patient_id,)).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Patient non trouvé.")
    if not _can_access_patient(row, current_user, write=False):
        raise HTTPException(status_code=403, detail="Accès non autorisé.")
    return row_to_patient(row)


@app.get("/api/patients/{patient_id}/dossier")
async def get_patient_dossier(
    patient_id: str,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """Return full patient record plus linked consultations, examens, ordonnances, and rendezvous."""
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM patients WHERE id = ?", (patient_id,)).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Patient non trouvé.")
        if not _can_access_patient(row, current_user, write=False):
            raise HTTPException(status_code=403, detail="Accès non autorisé.")

        consultations = [
            row_to_consultation(r)
            for r in conn.execute(
                "SELECT * FROM consultations WHERE patient_id = ? ORDER BY created_at DESC",
                (patient_id,),
            ).fetchall()
        ]
        examens = [
            row_to_examen(r)
            for r in conn.execute(
                "SELECT * FROM examens WHERE patient_id = ? ORDER BY date DESC, created_at DESC",
                (patient_id,),
            ).fetchall()
        ]
        ordonnances = [
            row_to_ordonnance(r)
            for r in conn.execute(
                "SELECT * FROM ordonnances WHERE patient_id = ? ORDER BY date DESC, created_at DESC",
                (patient_id,),
            ).fetchall()
        ]
        rendezvous = [
            row_to_rendezvous(r)
            for r in conn.execute(
                "SELECT * FROM rendezvous WHERE patient_id = ? ORDER BY date DESC, heure DESC",
                (patient_id,),
            ).fetchall()
        ]

    return {
        "patient": row_to_patient(row),
        "consultations": consultations,
        "examens": examens,
        "ordonnances": ordonnances,
        "rendezvous": rendezvous,
    }


@app.post("/api/patients", status_code=201)
async def create_patient(
    payload: PatientPayload,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    now = utc_now_iso()
    owner_id = (
        payload.doctor_id
        if (current_user["is_admin"] and payload.doctor_id)
        else current_user["id"]
    )
    computed_age = payload.age if payload.age is not None else _compute_age(payload.dateNaissance)
    faculte = payload.faculte or payload.faculté
    departement = payload.departement or payload.département
    derniere = payload.derniereConsultation or now[:10]

    with get_conn() as conn:
        pid = next_id(conn, "P")
        conn.execute(
            """
            INSERT INTO patients (
                id, doctor_id, nom, prenom, age, type, faculte, niveau, departement, grade,
                service, poste, derniere_consultation, statut, email, telephone, cin, sexe,
                date_naissance, adresse, antecedents_medicaux, allergies, medicaments_actuels,
                contact_urgence, assurance_medicale, diagnostic, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                pid,
                owner_id,
                payload.nom.strip(),
                payload.prenom.strip(),
                computed_age,
                _normalize_patient_type(payload.type),
                faculte,
                payload.niveau,
                departement,
                payload.grade,
                payload.service,
                payload.poste,
                derniere,
                payload.statut,
                payload.email,
                payload.telephone,
                payload.cin,
                payload.sexe,
                payload.dateNaissance,
                payload.adresse,
                payload.antecedentsMedicaux,
                payload.allergies,
                payload.medicamentsActuels,
                payload.contactUrgence,
                payload.assuranceMedicale,
                payload.diagnostic,
                now,
                now,
            ),
        )
        row = conn.execute("SELECT * FROM patients WHERE id = ?", (pid,)).fetchone()
        log_audit(conn, current_user["id"], "PATIENT_CREATED", "patient", pid)
    return row_to_patient(row)


@app.put("/api/patients/{patient_id}")
async def update_patient(
    patient_id: str,
    payload: PatientUpdatePayload,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM patients WHERE id = ?", (patient_id,)).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Patient non trouvé.")
        if not _can_access_patient(row, current_user, write=True):
            raise HTTPException(status_code=403, detail="Modification non autorisée.")

        updates = payload.model_dump(exclude_unset=True)
        faculte = updates.get("faculte", updates.get("faculté", row["faculte"]))
        departement = updates.get("departement", updates.get("département", row["departement"]))
        date_naiss = updates.get("dateNaissance", row["date_naissance"])
        age = updates.get("age") if "age" in updates else (
            _compute_age(date_naiss) if "dateNaissance" in updates and date_naiss else row["age"]
        )
        raw_type = _normalize_patient_type(updates["type"]) if "type" in updates else row["type"]

        conn.execute(
            """
            UPDATE patients SET
                nom = ?, prenom = ?, age = ?, type = ?, faculte = ?, niveau = ?,
                departement = ?, grade = ?, service = ?, poste = ?,
                derniere_consultation = ?, statut = ?, email = ?, telephone = ?, cin = ?,
                sexe = ?, date_naissance = ?, adresse = ?, antecedents_medicaux = ?,
                allergies = ?, medicaments_actuels = ?, contact_urgence = ?,
                assurance_medicale = ?, diagnostic = ?, updated_at = ?
            WHERE id = ?
            """,
            (
                updates.get("nom", row["nom"]),
                updates.get("prenom", row["prenom"]),
                age,
                raw_type,
                faculte,
                updates.get("niveau", row["niveau"]),
                departement,
                updates.get("grade", row["grade"]),
                updates.get("service", row["service"]),
                updates.get("poste", row["poste"]),
                updates.get("derniereConsultation", row["derniere_consultation"]),
                updates.get("statut", row["statut"]),
                updates.get("email", row["email"]),
                updates.get("telephone", row["telephone"]),
                updates.get("cin", row["cin"]),
                updates.get("sexe", row["sexe"]),
                date_naiss,
                updates.get("adresse", row["adresse"]),
                updates.get("antecedentsMedicaux", row["antecedents_medicaux"]),
                updates.get("allergies", row["allergies"]),
                updates.get("medicamentsActuels", row["medicaments_actuels"]),
                updates.get("contactUrgence", row["contact_urgence"]),
                updates.get("assuranceMedicale", row["assurance_medicale"]),
                updates.get("diagnostic", row["diagnostic"]),
                utc_now_iso(),
                patient_id,
            ),
        )
        updated = conn.execute("SELECT * FROM patients WHERE id = ?", (patient_id,)).fetchone()
        log_audit(conn, current_user["id"], "PATIENT_UPDATED", "patient", patient_id)
    return row_to_patient(updated)


@app.delete("/api/patients/{patient_id}")
async def delete_patient(
    patient_id: str,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    with get_conn() as conn:
        if not current_user["is_admin"]:
            perm_row = conn.execute(
                "SELECT value_json FROM system_settings WHERE key = 'permissions'"
            ).fetchone()
            if perm_row:
                try:
                    perms = json.loads(perm_row["value_json"])
                    if perms.get("allowPatientDeletion") is False:
                        raise HTTPException(
                            status_code=403,
                            detail="La suppression des patients est désactivée par l'administrateur.",
                        )
                except HTTPException:
                    raise
                except Exception:
                    pass
        row = conn.execute("SELECT * FROM patients WHERE id = ?", (patient_id,)).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Patient non trouvé.")
        if not _can_access_patient(row, current_user, write=True):
            raise HTTPException(status_code=403, detail="Suppression non autorisée.")
        conn.execute("DELETE FROM patients WHERE id = ?", (patient_id,))
        log_audit(conn, current_user["id"], "PATIENT_DELETED", "patient", patient_id)
    return {"message": "Patient supprimé avec succès."}


# ─── Dynamic Entities (Examens, Ordonnances, Rendez-vous) ───────────────────

VALID_ENTITIES = {"examens", "ordonnances", "rendezvous"}


def _entity_scope(entity: str, current_user: Dict[str, Any], doctor_id: Optional[str]):
    with get_conn() as conn:
        if current_user["is_admin"] and not doctor_id:
            rows = conn.execute(f"SELECT * FROM {entity} ORDER BY created_at DESC").fetchall()
        else:
            target_doc = doctor_id if (current_user["is_admin"] and doctor_id) else current_user["id"]
            rows = conn.execute(
                f"SELECT * FROM {entity} WHERE doctor_id = ? ORDER BY created_at DESC",
                (target_doc,),
            ).fetchall()
    return rows


@app.get("/api/dynamic/{entity}")
async def get_entities(
    entity: str,
    doctor_id: Optional[str] = None,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    if entity not in VALID_ENTITIES:
        raise HTTPException(status_code=404, detail="Route non trouvée.")
    rows = _entity_scope(entity, current_user, doctor_id)
    if entity == "examens":
        return [row_to_examen(r) for r in rows]
    if entity == "ordonnances":
        return [row_to_ordonnance(r) for r in rows]
    return [row_to_rendezvous(r) for r in rows]


@app.post("/api/dynamic/{entity}", status_code=201)
async def create_entity(
    entity: str,
    item: Dict[str, Any],
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    if entity not in VALID_ENTITIES:
        raise HTTPException(status_code=404, detail="Route non trouvée.")
    now = utc_now_iso()
    owner_id = current_user["id"]

    try:
        if entity == "examens":
            examen_data = ExamenPayload.model_validate(item)
        elif entity == "ordonnances":
            ordonnance_data = OrdonnancePayload.model_validate(item)
        else:
            rdv_data = RendezVousPayload.model_validate(item)
    except ValidationError as exc:
        raise HTTPException(status_code=422, detail=exc.errors())

    with get_conn() as conn:
        if entity == "examens":
            data = examen_data
            pid = _validate_patient_ref(conn, data.patientId, current_user)
            eid = next_id(conn, "EX")
            conn.execute(
                """
                INSERT INTO examens (
                    id, doctor_id, patient_id, patient, type, categorie, date, medecin,
                    diagnostic, orientation, urgence, statut, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    eid, owner_id, pid, data.patient, data.type, data.categorie, data.date,
                    data.medecin, data.diagnostic, data.orientation, data.urgence, data.statut, now, now
                ),
            )
            row = conn.execute("SELECT * FROM examens WHERE id = ?", (eid,)).fetchone()
            log_audit(conn, owner_id, "EXAMEN_CREATED", "examen", eid)
            return row_to_examen(row)

        if entity == "ordonnances":
            data = ordonnance_data
            pid = _validate_patient_ref(conn, data.patientId, current_user)
            oid = next_id(conn, "ORD")
            meds_json = json.dumps([m.model_dump() for m in data.medicaments], ensure_ascii=False)
            conn.execute(
                """
                INSERT INTO ordonnances (
                    id, doctor_id, patient_id, patient, medecin, date, duree, statut,
                    diagnostic, instructions, medicaments_json, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    oid, owner_id, pid, data.patient, data.medecin, data.date, data.duree,
                    data.statut, data.diagnostic, data.instructions, meds_json, now, now
                ),
            )
            row = conn.execute("SELECT * FROM ordonnances WHERE id = ?", (oid,)).fetchone()
            log_audit(conn, owner_id, "ORDONNANCE_CREATED", "ordonnance", oid)
            return row_to_ordonnance(row)

        data = rdv_data
        pid = _validate_patient_ref(conn, data.patientId, current_user)
        rid = next_id(conn, "RDV")
        conn.execute(
            """
            INSERT INTO rendezvous (
                id, doctor_id, patient_id, patient, type, date, heure, duree, medecin,
                cabinet, motif, telephone, email, notes, statut, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                rid, owner_id, pid, data.patient, data.type, data.date, data.heure,
                data.duree, data.medecin, data.cabinet, data.motif, data.telephone,
                data.email, data.notes, data.statut, now, now
            ),
        )
        row = conn.execute("SELECT * FROM rendezvous WHERE id = ?", (rid,)).fetchone()
        log_audit(conn, owner_id, "RDV_CREATED", "rendezvous", rid)
        return row_to_rendezvous(row)


@app.put("/api/dynamic/{entity}/{item_id}")
async def update_entity(
    entity: str,
    item_id: str,
    updated_data: Dict[str, Any],
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    if entity not in VALID_ENTITIES:
        raise HTTPException(status_code=404, detail="Route non trouvée.")
    now = utc_now_iso()

    with get_conn() as conn:
        row = conn.execute(f"SELECT * FROM {entity} WHERE id = ?", (item_id,)).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Élément non trouvé.")
        if row["doctor_id"] != current_user["id"] and not current_user["is_admin"]:
            raise HTTPException(status_code=403, detail="Modification non autorisée.")

        try:
            if entity == "examens":
                current = row_to_examen(row)
                merged = {**current, **updated_data}
                data = ExamenPayload.model_validate(merged)
                pid = _validate_patient_ref(conn, data.patientId, current_user)
                conn.execute(
                    """
                    UPDATE examens SET
                        patient_id = ?, patient = ?, type = ?, categorie = ?, date = ?, medecin = ?,
                        diagnostic = ?, orientation = ?, urgence = ?, statut = ?, updated_at = ?
                    WHERE id = ?
                    """,
                    (
                        pid, data.patient, data.type, data.categorie, data.date, data.medecin,
                        data.diagnostic, data.orientation, data.urgence, data.statut, now, item_id
                    ),
                )
                updated = conn.execute("SELECT * FROM examens WHERE id = ?", (item_id,)).fetchone()
                return row_to_examen(updated)

            if entity == "ordonnances":
                current = row_to_ordonnance(row)
                merged = {**current, **updated_data}
                data = OrdonnancePayload.model_validate(merged)
                pid = _validate_patient_ref(conn, data.patientId, current_user)
                meds_json = json.dumps([m.model_dump() for m in data.medicaments], ensure_ascii=False)
                conn.execute(
                    """
                    UPDATE ordonnances SET
                        patient_id = ?, patient = ?, medecin = ?, date = ?, duree = ?, statut = ?,
                        diagnostic = ?, instructions = ?, medicaments_json = ?, updated_at = ?
                    WHERE id = ?
                    """,
                    (
                        pid, data.patient, data.medecin, data.date, data.duree, data.statut,
                        data.diagnostic, data.instructions, meds_json, now, item_id
                    ),
                )
                updated = conn.execute("SELECT * FROM ordonnances WHERE id = ?", (item_id,)).fetchone()
                return row_to_ordonnance(updated)

            current = row_to_rendezvous(row)
            merged = {**current, **updated_data}
            data = RendezVousPayload.model_validate(merged)
            pid = _validate_patient_ref(conn, data.patientId, current_user)
            conn.execute(
                """
                UPDATE rendezvous SET
                    patient_id = ?, patient = ?, type = ?, date = ?, heure = ?, duree = ?, medecin = ?,
                    cabinet = ?, motif = ?, telephone = ?, email = ?, notes = ?, statut = ?, updated_at = ?
                WHERE id = ?
                """,
                (
                    pid, data.patient, data.type, data.date, data.heure, data.duree, data.medecin,
                    data.cabinet, data.motif, data.telephone, data.email, data.notes, data.statut, now, item_id
                ),
            )
            updated = conn.execute("SELECT * FROM rendezvous WHERE id = ?", (item_id,)).fetchone()
            return row_to_rendezvous(updated)
        except ValidationError as exc:
            raise HTTPException(status_code=422, detail=exc.errors())


@app.delete("/api/dynamic/{entity}/{item_id}")
async def delete_entity(
    entity: str,
    item_id: str,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    if entity not in VALID_ENTITIES:
        raise HTTPException(status_code=404, detail="Route non trouvée.")
    with get_conn() as conn:
        row = conn.execute(f"SELECT doctor_id FROM {entity} WHERE id = ?", (item_id,)).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Élément non trouvé.")
        if row["doctor_id"] != current_user["id"] and not current_user["is_admin"]:
            raise HTTPException(status_code=403, detail="Suppression non autorisée.")
        conn.execute(f"DELETE FROM {entity} WHERE id = ?", (item_id,))
        log_audit(conn, current_user["id"], f"{entity.upper()}_DELETED", entity, item_id)
    return {"message": "Élément supprimé avec succès."}


@app.post("/api/ordonnances/{ordonnance_id}/send")
async def send_ordonnance_email(
    ordonnance_id: str,
    req: Optional[SendOrdonnanceRequest] = None,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM ordonnances WHERE id = ?", (ordonnance_id,)).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Ordonnance introuvable.")
        if row["doctor_id"] != current_user["id"] and not current_user["is_admin"]:
            raise HTTPException(status_code=403, detail="Accès non autorisé.")
        ord_data = row_to_ordonnance(row)
        recipient = (req.recipient_email if req else None) or ""
        if not recipient and row["patient_id"]:
            prow = conn.execute("SELECT email FROM patients WHERE id = ?", (row["patient_id"],)).fetchone()
            if prow and prow["email"]:
                recipient = prow["email"]

    if not is_valid_email(recipient):
        raise HTTPException(
            status_code=400,
            detail="Aucune adresse e-mail valide associée au patient pour cet envoi.",
        )

    meds_lines = "\n".join(
        f" - {m['nom']} ({m.get('posologie', '')}) [{m.get('duree', '')}]"
        for m in ord_data["medicaments"]
    )
    body = (
        f"Bonjour {ord_data['patient']},\n\n"
        f"Voici votre ordonnance #{ord_data['id']} prescrite le {ord_data['date']} par {ord_data['medecin']} :\n\n"
        f"Diagnostic : {ord_data['diagnostic']}\n\n"
        f"Médicaments :\n{meds_lines or 'Aucun médicament listé'}\n\n"
        f"Instructions : {ord_data['instructions'] or 'Aucune'}\n\n"
        f"Cordialement,\nSinaDiag"
    )
    await run_in_threadpool(send_email, recipient, f"Votre ordonnance médicale {ord_data['id']} - SinaDiag", body)
    with get_conn() as conn:
        log_audit(conn, current_user["id"], "ORDONNANCE_SENT", "ordonnance", ordonnance_id, {"to": recipient})
    return {"message": f"Ordonnance envoyée à {recipient}."}


# ─── Consultations & History ──────────────────────────────────────────────────

@app.get("/api/consultations")
async def list_consultations(
    patient_id: Optional[str] = None,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    with get_conn() as conn:
        if current_user["is_admin"] and patient_id:
            rows = conn.execute(
                "SELECT * FROM consultations WHERE patient_id = ? ORDER BY created_at DESC",
                (patient_id,),
            ).fetchall()
        elif current_user["is_admin"]:
            rows = conn.execute("SELECT * FROM consultations ORDER BY created_at DESC").fetchall()
        elif patient_id:
            rows = conn.execute(
                "SELECT * FROM consultations WHERE doctor_id = ? AND patient_id = ? ORDER BY created_at DESC",
                (current_user["id"], patient_id),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM consultations WHERE doctor_id = ? ORDER BY created_at DESC",
                (current_user["id"],),
            ).fetchall()
    return [row_to_consultation(r) for r in rows]


@app.post("/api/consultations", status_code=201)
async def create_consultation(
    req: ConsultationCreateRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    now = utc_now_iso()
    with get_conn() as conn:
        pid = _validate_patient_ref(conn, req.patient_id, current_user)
        cid = next_id(conn, "CON")
        conn.execute(
            """
            INSERT INTO consultations (
                id, doctor_id, patient_id, patient_name, symptoms_json, predictions_json,
                predicted_disease, confidence, model_version, notes, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                cid,
                current_user["id"],
                pid,
                req.patient_name.strip(),
                json.dumps(req.symptoms, ensure_ascii=False),
                json.dumps(req.predictions, ensure_ascii=False),
                req.predicted_disease.strip(),
                req.confidence,
                req.model_version,
                req.notes or "",
                now,
            ),
        )
        if pid:
            conn.execute(
                "UPDATE patients SET derniere_consultation = ?, diagnostic = ?, updated_at = ? WHERE id = ?",
                (now[:10], req.predicted_disease.strip(), now, pid),
            )
        row = conn.execute("SELECT * FROM consultations WHERE id = ?", (cid,)).fetchone()
        log_audit(conn, current_user["id"], "CONSULTATION_SAVED", "consultation", cid)
    return row_to_consultation(row)


@app.put("/api/consultations/{consultation_id}")
async def update_consultation(
    consultation_id: str,
    req: ConsultationUpdateRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    now = utc_now_iso()
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM consultations WHERE id = ?", (consultation_id,)).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Consultation introuvable.")
        if row["doctor_id"] != current_user["id"] and not current_user["is_admin"]:
            raise HTTPException(status_code=403, detail="Modification non autorisée.")

        updates = req.model_dump(exclude_unset=True)
        pid = row["patient_id"]
        if "patient_id" in updates:
            pid = _validate_patient_ref(conn, updates["patient_id"], current_user)
        patient_name = (updates.get("patient_name") or row["patient_name"]).strip()
        symptoms_json = (
            json.dumps(updates["symptoms"], ensure_ascii=False)
            if "symptoms" in updates
            else row["symptoms_json"]
        )
        predictions_json = (
            json.dumps(updates["predictions"], ensure_ascii=False)
            if "predictions" in updates
            else row["predictions_json"]
        )
        predicted_disease = (updates.get("predicted_disease") or row["predicted_disease"]).strip()
        confidence = updates.get("confidence", row["confidence"])
        notes = updates.get("notes", row["notes"] or "")

        conn.execute(
            """
            UPDATE consultations
            SET patient_id = ?, patient_name = ?, symptoms_json = ?, predictions_json = ?,
                predicted_disease = ?, confidence = ?, notes = ?, updated_at = ?
            WHERE id = ?
            """,
            (
                pid,
                patient_name,
                symptoms_json,
                predictions_json,
                predicted_disease,
                confidence,
                notes,
                now,
                consultation_id,
            ),
        )
        updated = conn.execute("SELECT * FROM consultations WHERE id = ?", (consultation_id,)).fetchone()
        log_audit(conn, current_user["id"], "CONSULTATION_UPDATED", "consultation", consultation_id)
    return row_to_consultation(updated)


@app.delete("/api/consultations/{consultation_id}")
async def delete_consultation(
    consultation_id: str,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    with get_conn() as conn:
        row = conn.execute(
            "SELECT doctor_id FROM consultations WHERE id = ?", (consultation_id,)
        ).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Consultation introuvable.")
        if row["doctor_id"] != current_user["id"] and not current_user["is_admin"]:
            raise HTTPException(status_code=403, detail="Suppression non autorisée.")
        conn.execute("DELETE FROM consultations WHERE id = ?", (consultation_id,))
        log_audit(conn, current_user["id"], "CONSULTATION_DELETED", "consultation", consultation_id)
    return {"message": "Consultation supprimée avec succès."}


@app.get("/api/history")
async def get_history(
    doctor_id: Optional[str] = None,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    target_doc = doctor_id if (current_user["is_admin"] and doctor_id) else current_user["id"]
    with get_conn() as conn:
        if current_user["is_admin"] and not doctor_id:
            consult_rows = conn.execute(
                "SELECT * FROM consultations ORDER BY created_at DESC"
            ).fetchall()
        else:
            consult_rows = conn.execute(
                "SELECT * FROM consultations WHERE doctor_id = ? ORDER BY created_at DESC",
                (target_doc,),
            ).fetchall()
    return [row_to_consultation(r) for r in consult_rows]


# ─── Stats Endpoint (Fixed & Honest) ──────────────────────────────────────────

MONTH_NAMES = {
    "01": "Jan", "02": "Fev", "03": "Mar", "04": "Avr",
    "05": "Mai", "06": "Jun", "07": "Jul", "08": "Aou",
    "09": "Sep", "10": "Oct", "11": "Nov", "12": "Dec",
}


@app.get("/api/stats")
async def get_stats(
    doctor_id: Optional[str] = None,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    target_doc = doctor_id if (current_user["is_admin"] and doctor_id) else current_user["id"]

    with get_conn() as conn:
        if current_user["is_admin"] and not doctor_id:
            patients = [row_to_patient(r) for r in conn.execute("SELECT * FROM patients").fetchall()]
            consultations = [row_to_consultation(r) for r in conn.execute("SELECT * FROM consultations").fetchall()]
            examens = [row_to_examen(r) for r in conn.execute("SELECT * FROM examens").fetchall()]
            ordonnances = [row_to_ordonnance(r) for r in conn.execute("SELECT * FROM ordonnances").fetchall()]
            rendezvous = [row_to_rendezvous(r) for r in conn.execute("SELECT * FROM rendezvous").fetchall()]
        else:
            patients = [
                row_to_patient(r)
                for r in conn.execute(
                    "SELECT * FROM patients WHERE doctor_id = ? OR doctor_id IS NULL",
                    (target_doc,),
                ).fetchall()
            ]
            consultations = [
                row_to_consultation(r)
                for r in conn.execute("SELECT * FROM consultations WHERE doctor_id = ?", (target_doc,)).fetchall()
            ]
            examens = [
                row_to_examen(r)
                for r in conn.execute("SELECT * FROM examens WHERE doctor_id = ?", (target_doc,)).fetchall()
            ]
            ordonnances = [
                row_to_ordonnance(r)
                for r in conn.execute("SELECT * FROM ordonnances WHERE doctor_id = ?", (target_doc,)).fetchall()
            ]
            rendezvous = [
                row_to_rendezvous(r)
                for r in conn.execute("SELECT * FROM rendezvous WHERE doctor_id = ?", (target_doc,)).fetchall()
            ]

    # Disease counts aggregated across saved consultations, examens, and patient records
    disease_counts: Counter = Counter()
    for c in consultations:
        if c["predicted_disease"]:
            disease_counts[c["predicted_disease"]] += 1
    for e in examens:
        if e.get("diagnostic"):
            disease_counts[e["diagnostic"]] += 1
    for p in patients:
        diag = p.get("diagnostic")
        if diag:
            disease_counts[diag] += 1

    total_diseases = sum(disease_counts.values())
    top_diseases = [
        {
            "maladie": disease,
            "cas": count,
            "pourcentage": round((count / total_diseases) * 100, 1) if total_diseases > 0 else 0.0,
        }
        for disease, count in disease_counts.most_common(7)
    ]

    # Chronological monthly breakdown
    monthly: Dict[str, Dict[str, int]] = defaultdict(
        lambda: {"consultations": 0, "examens": 0, "ordonnances": 0, "rendezvous": 0}
    )
    for c in consultations:
        d = c.get("date", "")
        if len(d) >= 7:
            monthly[d[:7]]["consultations"] += 1
    for r in rendezvous:
        d = r.get("date", "")
        if len(d) >= 7:
            monthly[d[:7]]["rendezvous"] += 1
    for e in examens:
        d = e.get("date", "")
        if len(d) >= 7:
            monthly[d[:7]]["examens"] += 1
    for o in ordonnances:
        d = o.get("date", "")
        if len(d) >= 7:
            monthly[d[:7]]["ordonnances"] += 1

    chart_data = []
    for ym in sorted(monthly.keys()):
        month_num = ym[5:7]
        label = f"{MONTH_NAMES.get(month_num, month_num)} {ym[2:4]}"
        chart_data.append({"mois": label, "periode": ym, **monthly[ym]})

    type_counter: Counter = Counter()
    for p in patients:
        type_counter[p.get("type") or "autre"] += 1
    palette = ["#0ea5e9", "#10b981", "#8b5cf6", "#f59e0b", "#ec4899"]
    patient_types = [
        {"name": k, "value": v, "color": palette[i % len(palette)]}
        for i, (k, v) in enumerate(type_counter.items())
    ]

    active_patients = sum(1 for p in patients if p.get("statut") != "Inactif")

    # Recent activity across all clinical entities
    activities: List[Dict[str, Any]] = []
    for c in consultations:
        activities.append({
            "action": "Consultation IA",
            "patient": c["patient_name"],
            "type": c["predicted_disease"],
            "status": f"{round(c['confidence'])}%",
            "date": c["date"][:10],
            "time": c["date"][11:16] if len(c["date"]) >= 16 else "",
        })
    for r in rendezvous:
        activities.append({
            "action": "Rendez-vous programmé",
            "patient": r["patient"],
            "type": r["type"],
            "status": r["statut"],
            "date": r["date"],
            "time": r["heure"],
        })
    for o in ordonnances:
        activities.append({
            "action": "Ordonnance créée",
            "patient": o["patient"],
            "type": "Prescription",
            "status": o["statut"],
            "date": o["date"],
            "time": o["created_at"][11:16] if len(o["created_at"]) >= 16 else "",
        })
    for e in examens:
        activities.append({
            "action": "Nouvel Examen",
            "patient": e["patient"],
            "type": e["categorie"],
            "status": e["statut"],
            "date": e["date"],
            "time": e["created_at"][11:16] if len(e["created_at"]) >= 16 else "",
        })

    activities.sort(key=lambda x: f"{x['date']} {x['time']}", reverse=True)
    recent_activity = activities[:6]

    alerts: List[Dict[str, str]] = []
    pending_rdv = sum(1 for r in rendezvous if r.get("statut") == "En attente")
    if pending_rdv > 0:
        alerts.append({
            "title": f"{pending_rdv} RDV en attente",
            "desc": "À confirmer rapidement",
            "icon": "Clock",
            "type": "warning",
        })
    urgentes_ord = sum(1 for o in ordonnances if o.get("statut") == "Urgente")
    if urgentes_ord > 0:
        alerts.append({
            "title": f"{urgentes_ord} Ordonnances Urgentes",
            "desc": "À traiter en priorité",
            "icon": "AlertCircle",
            "type": "destructive",
        })
    critical_ex = sum(1 for e in examens if e.get("urgence") in {"Urgent", "Critique"} and e.get("statut") != "Terminé")
    if critical_ex > 0:
        alerts.append({
            "title": f"{critical_ex} Examens prioritaires",
            "desc": "Suivi médical requis",
            "icon": "AlertCircle",
            "type": "warning",
        })
    if not alerts:
        alerts.append({
            "title": "Aucune alerte prioritaire",
            "desc": "Tout est à jour",
            "icon": "CheckCircle2",
            "type": "success",
        })

    # Honest computed KPIs (no hardcoded dummies!)
    total_rdv = len(rendezvous)
    completed_or_confirmed_rdv = sum(
        1 for r in rendezvous if r.get("statut") in {"Terminé", "Complété", "Confirmé"}
    )
    cancelled_rdv = sum(1 for r in rendezvous if r.get("statut") == "Annulé")
    non_cancelled = total_rdv - cancelled_rdv
    ponctualite = round((completed_or_confirmed_rdv / total_rdv) * 100) if total_rdv > 0 else 100
    taux_maintien_rdv = round((non_cancelled / total_rdv) * 100) if total_rdv > 0 else 100

    followed_patient_ids = {
        *(c["patient_id"] for c in consultations if c.get("patient_id")),
        *(e["patientId"] for e in examens if e.get("patientId")),
        *(o["patientId"] for o in ordonnances if o.get("patientId")),
    }
    suivi = round((len(followed_patient_ids) / len(patients)) * 100) if patients else 0
    avg_confidence = (
        round(sum(c["confidence"] for c in consultations) / len(consultations), 1)
        if consultations
        else 0.0
    )

    return {
        "totals": {
            "patients": len(patients),
            "active_patients": active_patients,
            "consultations": len(consultations),
            "examens": len(examens),
            "ordonnances": len(ordonnances),
            "rendezvous": len(rendezvous),
        },
        "top_diseases": top_diseases,
        "monthly_chart": chart_data,
        "patient_types": patient_types,
        "recent_activity": recent_activity,
        "alerts": alerts,
        "overview": {
            "ponctualite": ponctualite,
            "taux_maintien_rdv": taux_maintien_rdv,
            "suivi": suivi,
            "avg_confidence": avg_confidence,
        },
    }


# ─── ML Symptoms, Model Info & Prediction Endpoints ───────────────────────────

def _format_symptom(raw: str) -> str:
    return re.sub(r"\s+", " ", raw.replace("_", " ")).strip().capitalize()


def _categorize_symptom(raw: str) -> str:
    lower_raw = raw.lower()
    if any(k in lower_raw for k in ["pain", "ache", "sore"]):
        return "Douleurs"
    if any(k in lower_raw for k in ["skin", "rash", "itching", "spot", "peeling"]):
        return "Dermatologique"
    if any(k in lower_raw for k in ["breath", "cough", "phlegm", "chest", "throat"]):
        return "Respiratoire"
    if any(k in lower_raw for k in ["stomach", "vomit", "nausea", "belly", "bowel", "diarrhoea", "appetite"]):
        return "Digestif"
    if any(k in lower_raw for k in ["fever", "chill", "sweat", "temperature"]):
        return "Fièvre"
    if any(k in lower_raw for k in ["vision", "eye"]):
        return "Ophtalmologique"
    if any(k in lower_raw for k in ["weak", "fatigue", "lethargy", "malaise"]):
        return "Asthénie (Fatigue)"
    return "Général"


_vision_model_cache: Dict[str, Any] = {}


def _find_vision_artifacts() -> tuple[Optional[str], Optional[str]]:
    for base in (DATA_DIR, BASE_DIR):
        weights = os.path.join(base, "medical_vision_model_v1.pth")
        classes = os.path.join(base, "medical_vision_classes.json")
        if os.path.exists(weights) and os.path.exists(classes):
            return weights, classes
    return None, None


def _parse_vision_metadata(classes_path: str) -> Dict[str, Any]:
    """Read medical_vision_classes.json supporting both list and dict schemas."""
    try:
        with open(classes_path, "r", encoding="utf-8") as f:
            loaded = json.load(f)
        if isinstance(loaded, list):
            return {"classes": [str(c) for c in loaded], "architecture": "ResNet-18", "img_size": 224}
        if isinstance(loaded, dict):
            raw_classes = loaded.get("classes", [])
            return {
                "classes": [str(c) for c in raw_classes] if isinstance(raw_classes, list) else [],
                "architecture": str(loaded.get("architecture", "EfficientNet-B3")),
                "img_size": int(loaded.get("img_size", 224)),
                "modality": loaded.get("modality"),
            }
    except Exception:
        pass
    return {"classes": [], "architecture": "Unknown", "img_size": 224}


def _load_cached_vision_model(weights_path: str, classes_path: str):
    """Load and cache PyTorch vision model (EfficientNet-B3, ResNet-50, or ResNet-18)."""
    mtime = os.path.getmtime(weights_path)
    cached = _vision_model_cache.get(weights_path)
    if cached and cached.get("mtime") == mtime:
        return cached

    import torch
    import torch.nn as nn
    from torchvision import models

    meta = _parse_vision_metadata(classes_path)
    ckpt = torch.load(weights_path, map_location="cpu", weights_only=False)

    if isinstance(ckpt, dict) and "model_state_dict" in ckpt:
        state_dict = ckpt["model_state_dict"]
        class_names = [str(c) for c in ckpt.get("class_names", meta["classes"])]
        arch = str(ckpt.get("architecture", meta["architecture"]))
        img_size = int(ckpt.get("img_size", meta["img_size"]))
    else:
        state_dict = ckpt
        class_names = meta["classes"]
        arch = meta["architecture"]
        img_size = meta["img_size"]

    n_classes = len(class_names)
    arch_norm = arch.lower().replace("-", "").replace("_", "")

    if "efficientnet" in arch_norm:
        import timm

        backbone = timm.create_model("efficientnet_b3", pretrained=False, num_classes=0, global_pool="")
        head = nn.Sequential(
            nn.AdaptiveAvgPool2d(1),
            nn.Flatten(),
            nn.Dropout(p=0.4),
            nn.Linear(backbone.num_features, 256),
            nn.BatchNorm1d(256),
            nn.ReLU(),
            nn.Dropout(p=0.3),
            nn.Linear(256, n_classes),
        )
        model = nn.Sequential(backbone, head)
        model_version = f"SinaDiag-Vision-{arch}-v1"
    elif "resnet50" in arch_norm:
        model = models.resnet50(weights=None)
        model.fc = nn.Sequential(
            nn.Dropout(p=0.4),
            nn.Linear(model.fc.in_features, 256),
            nn.BatchNorm1d(256),
            nn.ReLU(),
            nn.Dropout(p=0.3),
            nn.Linear(256, n_classes),
        )
        model_version = "SinaDiag-Vision-ResNet50-v1"
    else:
        model = models.resnet18(weights=None)
        model.fc = nn.Linear(model.fc.in_features, n_classes)
        model_version = "SinaDiag-Vision-ResNet18-v1"

    model.load_state_dict(state_dict, strict=True)
    model.eval()

    entry = {
        "mtime": mtime,
        "model": model,
        "class_names": class_names,
        "img_size": img_size,
        "model_version": model_version,
    }
    _vision_model_cache[weights_path] = entry
    return entry


@app.get("/api/model/info")
async def get_model_info():
    vision_weights, vision_classes_path = _find_vision_artifacts()
    vision_classes: List[str] = []
    vision_arch: Optional[str] = None
    if vision_classes_path:
        v_meta = _parse_vision_metadata(vision_classes_path)
        vision_classes = v_meta["classes"]
        vision_arch = v_meta.get("architecture")

    return {
        "ml_ready": ml_model is not None,
        "model_version": model_metrics.get("model_version", "RF-v2.0"),
        "symptom_count": len(symptom_cols),
        "disease_count": len(disease_classes) if disease_classes else model_metrics.get("disease_count", 0),
        "validation_accuracy": model_metrics.get("validation_accuracy"),
        "testing_csv_accuracy": model_metrics.get("testing_csv_accuracy"),
        "deduplicated_cv_accuracy": model_metrics.get("deduplicated_cv_accuracy"),
        "macro_f1": model_metrics.get("macro_f1"),
        "macro_precision": model_metrics.get("macro_precision"),
        "macro_recall": model_metrics.get("macro_recall"),
        "unique_patterns": model_metrics.get("unique_patterns"),
        "trained_at": model_metrics.get("trained_at"),
        "vision_model_ready": bool(vision_weights and vision_classes_path),
        "vision_architecture": vision_arch,
        "vision_classes": vision_classes,
        "vision_supported_modalities": [
            "Radiographie thoracique",
            "Imagerie dermatologique",
            "IRM / Scanner",
        ],
        "vision_supported_formats": ["JPG", "PNG", "WebP"],
    }


@app.get("/api/symptoms")
async def get_symptoms():
    if not symptom_cols:
        raise HTTPException(
            status_code=503,
            detail="Modèle ML non disponible. Exécutez train.py pour générer le modèle.",
        )
    return [
        {"key": s, "label": _format_symptom(s), "category": _categorize_symptom(s)}
        for s in symptom_cols
    ]


@app.post("/api/predict")
async def predict_disease(
    req: PredictRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    if ml_model is None:
        raise HTTPException(
            status_code=503,
            detail="Modèle ML non chargé. Exécutez train.py d'abord.",
        )

    symptom_index = {col: idx for idx, col in enumerate(symptom_cols)}
    input_vec = np.zeros(len(symptom_cols), dtype=int)
    recognized: List[str] = []
    unknown: List[str] = []
    for s in dict.fromkeys(req.symptoms):
        if s in symptom_index:
            input_vec[symptom_index[s]] = 1
            recognized.append(s)
        else:
            unknown.append(s)

    if not recognized:
        raise HTTPException(
            status_code=400,
            detail="Aucun symptôme reconnu fourni pour la prédiction.",
        )

    if getattr(ml_model, "n_features_in_", len(symptom_cols)) != len(symptom_cols):
        raise HTTPException(
            status_code=500,
            detail="Incohérence de schéma entre model.pkl et symptoms.pkl.",
        )

    if hasattr(ml_model, "feature_names_in_"):
        import pandas as pd

        model_input: Any = pd.DataFrame([input_vec], columns=symptom_cols)
    else:
        model_input = [input_vec]

    proba = ml_model.predict_proba(model_input)[0]
    raw_classes = list(ml_model.classes_)
    if raw_classes and all(isinstance(c, (int, np.integer)) for c in raw_classes) and disease_classes:
        classes = [disease_classes[int(c)] for c in raw_classes]
    else:
        classes = [str(c) for c in raw_classes]
    top_indices = np.argsort(proba)[::-1][:5]

    results = []
    for rank, idx in enumerate(top_indices):
        conf = float(proba[idx])
        if conf < 0.005:
            break
        results.append({
            "disease": str(classes[idx]),
            "confidence": round(conf * 100, 1),
            "rank": rank + 1,
        })

    if not results:
        results = [{"disease": "Indéterminé", "confidence": 0.0, "rank": 1}]

    top_idx = int(top_indices[0])
    explanations = explain_rf_prediction(
        ml_model=ml_model,
        symptom_cols=symptom_cols,
        input_vec=input_vec,
        top_class_idx=top_idx,
        base_proba=float(proba[top_idx]),
        format_symptom_fn=_format_symptom,
    )
    rag_context = get_disease_rag_context(results[0]["disease"], recognized)

    return {
        "predictions": results,
        "model_version": model_metrics.get("model_version", "RF-v2.0"),
        "active_symptoms": len(recognized),
        "unknown_symptoms": unknown,
        "explanations": explanations,
        "rag_context": rag_context,
        "disclaimer": "Outil d'aide à la décision. Le diagnostic final reste sous la responsabilité du médecin.",
    }


# ─── Medical Imaging & Dataset Collection ─────────────────────────────────────

@app.post("/api/predict_image")
async def predict_image(
    file: UploadFile = File(...),
    symptoms: Optional[str] = Form(None),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """
    Analyze an uploaded medical image.
    Uses PyTorch ResNet model if trained & available; otherwise returns an honest
    image-validation summary without fabricating clinical diagnoses.
    """
    contents = await file.read(MAX_MEDICAL_IMAGE_BYTES + 1)
    if len(contents) == 0:
        raise HTTPException(status_code=400, detail="Le fichier image est vide.")
    if len(contents) > MAX_MEDICAL_IMAGE_BYTES:
        raise HTTPException(status_code=413, detail="Image trop volumineuse (maximum 10 Mo).")

    img_format = detect_image_format(contents)
    if img_format is None:
        raise HTTPException(
            status_code=400,
            detail="Format d'image invalide. Formats acceptés : JPG, PNG, WebP.",
        )

    vision_weights, vision_classes_path = _find_vision_artifacts()

    if vision_weights and vision_classes_path:
        try:
            import io
            import torch
            from PIL import Image
            from torchvision import transforms

            def _infer():
                loaded = _load_cached_vision_model(vision_weights, vision_classes_path)
                img_size = loaded["img_size"]
                class_names = loaded["class_names"]
                model = loaded["model"]

                img = Image.open(io.BytesIO(contents)).convert("RGB")
                tf = transforms.Compose([
                    transforms.Resize((img_size, img_size)),
                    transforms.ToTensor(),
                    transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
                ])
                tensor = tf(img).unsqueeze(0)
                with torch.no_grad():
                    probs = torch.softmax(model(tensor)[0], dim=0).numpy()
                top_idx = probs.argsort()[::-1][:3]
                preds_out = [
                    {"disease": class_names[i], "confidence": round(float(probs[i]) * 100, 1), "icd10": "N/A"}
                    for i in top_idx
                ]
                return preds_out, loaded["model_version"]

            preds, model_version = await run_in_threadpool(_infer)
            return {
                "predictions": preds,
                "model_version": model_version,
                "is_simulated": False,
                "model_available": True,
                "image_info": {
                    "filename": file.filename or "upload",
                    "format": img_format,
                    "size_bytes": len(contents),
                    "symptoms_context": symptoms or "",
                },
                "disclaimer": "Outil d'aide à la décision visuelle. Le diagnostic final reste sous la responsabilité du médecin.",
            }
        except ImportError:
            logger.info("PyTorch/Pillow/timm not installed; falling back to vision unavailability notice.")
        except Exception as exc:
            logger.error("Vision inference error: %s", exc)

    return {
        "predictions": [],
        "model_version": "SinaDiag-Vision-Unavailable",
        "is_simulated": True,
        "model_available": False,
        "image_info": {
            "filename": file.filename or "upload",
            "format": img_format,
            "size_bytes": len(contents),
            "symptoms_context": symptoms or "",
        },
        "disclaimer": (
            "Image médicale validée et prête, mais aucun modèle CNN entraîné (medical_vision_model_v1.pth) "
            "n'est déployé sur ce serveur. Utilisez « Ajouter au Dataset » puis exécutez train_vision.py "
            "pour activer l'inférence visuelle réelle."
        ),
    }


@app.post("/api/dataset/upload")
async def upload_dataset_image(
    file: UploadFile = File(...),
    label: str = Form(...),
    notes: Optional[str] = Form(None),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """Save physician-labeled medical images into class subfolders compatible with train_vision.py."""
    contents = await file.read(MAX_MEDICAL_IMAGE_BYTES + 1)
    if len(contents) == 0:
        raise HTTPException(status_code=400, detail="Le fichier image est vide.")
    if len(contents) > MAX_MEDICAL_IMAGE_BYTES:
        raise HTTPException(status_code=413, detail="Image trop volumineuse (maximum 10 Mo).")

    img_format = detect_image_format(contents)
    if img_format is None:
        raise HTTPException(status_code=400, detail="Format d'image invalide (JPG, PNG, WebP uniquement).")

    safe_label = sanitize_label_folder(label)
    class_dir = os.path.join(DATA_DIR, "dataset", "radios", safe_label)
    os.makedirs(class_dir, exist_ok=True)

    unique_id = str(uuid.uuid4())
    image_path = os.path.join(class_dir, f"{unique_id}.{img_format}")
    meta_path = os.path.join(class_dir, f"{unique_id}.json")

    with open(image_path, "wb") as f:
        f.write(contents)

    with open(meta_path, "w", encoding="utf-8") as f:
        json.dump(
            {
                "original_name": os.path.basename(file.filename or ""),
                "ground_truth_label": label.strip(),
                "folder_label": safe_label,
                "notes": notes,
                "uploaded_by": current_user["id"],
                "timestamp": utc_now_iso(),
            },
            f,
            ensure_ascii=False,
            indent=2,
        )

    with get_conn() as conn:
        log_audit(conn, current_user["id"], "DATASET_IMAGE_UPLOADED", "dataset", unique_id, {"label": safe_label})

    return {
        "status": "success",
        "label": safe_label,
        "message": "Image et label collectés dans le dossier d'entraînement.",
    }


# ─── Health Check ─────────────────────────────────────────────────────────────

@app.get("/")
@app.get("/health")
def home():
    db_ok = False
    try:
        with get_conn() as conn:
            conn.execute("SELECT 1").fetchone()
            db_ok = True
    except Exception:
        db_ok = False
    return {
        "status": "ok" if db_ok else "degraded",
        "message": "SinaDiag AI Backend v3.0",
        "database_ready": db_ok,
        "ml_ready": ml_model is not None,
        "symptom_count": len(symptom_cols),
        "disease_count": len(disease_classes),
    }



# ─── NLP, XAI, RAG & LLM Endpoints (SinaDiag v3.1) ───────────────────────────

class ExtractSymptomsRequest(BaseModel):
    text: str = Field(..., min_length=3, max_length=2000, description="Note clinique libre (FR/EN)")


class RagQueryRequest(BaseModel):
    query: str = Field(..., min_length=2, max_length=500, description="Requête médicale pour recherche sémantique RAG")
    top_k: int = Field(default=3, ge=1, le=10)


class AiChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=1500)
    context: str = Field(default="general")
    top_diagnosis: Optional[str] = None
    symptoms: Optional[List[str]] = None


@app.get("/api/ai/status")
async def ai_status(current_user: Dict[str, Any] = Depends(get_current_user)):
    """Return availability of NLP, ML, XAI, RAG, and optional LLM backends."""
    spacy_ok = is_spacy_available()
    ollama_ok = await check_ollama_available()
    gemini_key = os.getenv("GEMINI_API_KEY", "").strip()
    gemini_ok = bool(gemini_key and len(gemini_key) > 10)
    ollama_model = os.getenv("OLLAMA_MODEL", "mistral")
    gemini_model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip() or "gemini-2.5-flash"

    provider = (
        f"Ollama ({ollama_model})"
        if ollama_ok
        else f"Gemini ({gemini_model})"
        if gemini_ok
        else "RAG Clinique + XAI + RF"
    )

    return {
        "ollama_available": ollama_ok,
        "ollama_model": ollama_model,
        "gemini_available": gemini_ok,
        "gemini_model": gemini_model,
        "spacy_available": spacy_ok,
        "rag_available": True,
        "xai_available": ml_model is not None,
        "rf_model_available": ml_model is not None,
        "active_provider": provider,
        "symptom_vocab_size": len(FR_SYMPTOM_MAP),
        "feature_count": len(symptom_cols),
        "kb_diseases": len(get_rag_index().keys),
    }


@app.post("/api/ai/extract-symptoms")
async def extract_symptoms(
    body: ExtractSymptomsRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """Extract canonical symptoms from free text via bilingual vocabulary, spaCy, and TF-IDF similarity."""
    if not symptom_cols:
        raise HTTPException(status_code=503, detail="Modèle ML non chargé. Exécutez train.py.")

    extraction = extract_symptoms_from_text(body.text, symptom_cols)
    detected = extraction["detected_symptoms"]
    return {
        "detected_symptoms": detected,
        "symptom_count": len(detected),
        "semantic_matches": extraction["semantic_matches"],
        "raw_text": body.text,
        "method": extraction["method"],
        "note": "Résultats de l'extraction NLP/sémantique — validation clinique recommandée.",
    }


@app.post("/api/ai/rag")
async def query_clinical_rag(
    body: RagQueryRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """Retrieve grounded clinical guidelines from the 41-disease TF-IDF RAG knowledge base."""
    hits = get_rag_index().retrieve(body.query, top_k=body.top_k)
    return {
        "query": body.query,
        "results": [h for h in hits if h["score"] > 0.0],
        "kb_size": len(get_rag_index().keys),
        "disclaimer": "Référentiel clinique d'aide à la décision — vérification médicale obligatoire.",
    }


@app.post("/api/ai/chat")
async def ai_chat(
    body: AiChatRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """Clinical AI assistant powered by RAG context + Ollama -> Gemini -> Grounded RAG synthesis."""
    extra: Dict[str, Any] = {}
    if body.top_diagnosis:
        extra["top_diagnosis"] = body.top_diagnosis
    if body.symptoms:
        extra["symptoms"] = body.symptoms

    result = await generate_llm_or_rag_reply(body.message, body.context, extra)
    return {
        "reply": result["reply"],
        "provider": result["provider"],
        "rag_references": result["rag_references"],
        "disclaimer": "⚕️ Aide à la décision uniquement — validation clinique obligatoire.",
    }


@app.post("/api/ai/generate-report")
async def generate_medical_report(
    current_user: Dict[str, Any] = Depends(get_current_user),
    patient_id: Optional[str] = Form(None),
    symptoms: str = Form(...),
    top_diagnosis: str = Form(...),
    all_predictions: Optional[str] = Form(None),
    notes: Optional[str] = Form(None),
):
    """Generate a structured clinical report grounded in RF predictions and RAG clinical context."""
    sym_list = [s.strip() for s in symptoms.split(",") if s.strip()]
    preds: List[Any] = []
    if all_predictions:
        try:
            loaded = json.loads(all_predictions)
            if isinstance(loaded, list):
                preds = loaded[:5]
        except Exception:
            preds = []

    now = datetime.now(timezone.utc).strftime("%d/%m/%Y %H:%M UTC")
    doctor_name = f"{current_user.get('firstName', '')} {current_user.get('lastName', '')}".strip() or current_user.get("email", "")

    report_lines = [
        "=" * 60,
        "RAPPORT DE CONSULTATION IA — SinaDiag",
        f"Date    : {now}",
        f"Médecin : Dr. {doctor_name}",
    ]
    if patient_id:
        report_lines.append(f"Patient : {patient_id}")
    report_lines += [
        "=" * 60,
        "",
        "SYMPTÔMES RAPPORTÉS",
        "-" * 40,
    ]
    for s in sym_list:
        report_lines.append(f"  • {_format_symptom(s)}")

    report_lines += [
        "",
        f"HYPOTHÈSES DIAGNOSTIQUES ({model_metrics.get('model_version', 'RF-v2.0')})",
        "-" * 40,
    ]
    if preds:
        for i, p in enumerate(preds, 1):
            if isinstance(p, dict):
                raw_conf = float(p.get("confidence", 0) or 0)
                conf_pct = round(raw_conf if raw_conf > 1.0 else raw_conf * 100.0, 1)
                disease = str(p.get("disease", top_diagnosis))
                report_lines.append(f"  {i}. {disease} — {conf_pct}%")
            else:
                report_lines.append(f"  {i}. {p}")
    else:
        report_lines.append(f"  1. {top_diagnosis}")

    if notes and notes.strip():
        report_lines += ["", "NOTES CLINIQUES", "-" * 40, f"  {notes.strip()}"]

    rag_entry = get_disease_rag_context(top_diagnosis, sym_list)
    if rag_entry:
        report_lines += [
            "",
            f"RÉFÉRENTIEL RAG ({rag_entry['specialty']})",
            "-" * 40,
            f"  Synthèse : {rag_entry['summary']}",
            "  Examens recommandés :",
            *[f"    - {ex}" for ex in rag_entry["recommended_exams"]],
            "  Drapeaux rouges à surveiller :",
            *[f"    ! {rf}" for rf in rag_entry["red_flags"]],
        ]

    llm_res = await generate_llm_or_rag_reply(
        message=f"Génère un commentaire clinique synthétique pour : {top_diagnosis}. Symptômes : {', '.join(sym_list)}.",
        context="diagnosis_commentary",
        extra={"top_diagnosis": top_diagnosis, "symptoms": sym_list},
    )
    report_lines += [
        "",
        "COMMENTAIRE IA",
        "-" * 40,
        *[f"  {line}" for line in llm_res["reply"].splitlines()],
        "",
        "-" * 60,
        "⚕️  Ce rapport est généré par IA à titre indicatif uniquement.",
        "    Il ne remplace pas l'examen clinique ni le jugement médical.",
        f"    Fournisseur : {llm_res['provider']}",
        "=" * 60,
    ]

    return {
        "report": "\n".join(report_lines),
        "provider": llm_res["provider"],
        "top_diagnosis": top_diagnosis,
        "symptom_count": len(sym_list),
        "rag_context": rag_entry,
        "disclaimer": "Rapport IA — validation médicale obligatoire avant tout acte clinique.",
    }
