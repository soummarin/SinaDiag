"""
SinaDiag SQLite Database & Repository Layer
- Relational schema with foreign keys, CHECK constraints, indexes, and WAL mode
- Automatic one-time migration from legacy JSON files (backend/data/*.json)
- Monotonic ID generation preventing deleted-ID collisions
- SQLite online backup & full JSON export helpers
"""

import json
import os
import re
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from typing import Any, Dict, Iterator, List, Optional
from urllib.parse import urlparse

from security import hash_password, is_admin_role

DEFAULT_DATA_DIR = os.path.join(os.path.dirname(__file__), "data")

INITIAL_PATIENTS = [
    {
        "id": "P001",
        "nom": "Martin",
        "prenom": "Sarah",
        "age": 22,
        "type": "etudiant",
        "faculte": "medecine",
        "niveau": "quatrieme-annee",
        "derniereConsultation": "2024-06-05",
        "statut": "Actif",
        "email": "sarah.martin@univ.ma",
        "telephone": "0612345678",
        "cin": "AB123456",
        "sexe": "feminin",
        "dateNaissance": "2002-03-15",
        "adresse": "123 Rue des Etudiants, Rabat",
        "antecedentsMedicaux": "Aucun antecedent particulier",
        "allergies": "Allergie aux arachides",
        "medicamentsActuels": "Vitamines D3",
        "contactUrgence": "Fatima Martin - 0654321987",
        "assuranceMedicale": "CNSS-ETU-2024",
    },
    {
        "id": "P002",
        "nom": "Ben Ali",
        "prenom": "Ahmed",
        "age": 45,
        "type": "enseignant",
        "departement": "Cardiologie",
        "grade": "professeur",
        "derniereConsultation": "2024-06-03",
        "statut": "Actif",
        "email": "ahmed.benali@univ.ma",
        "telephone": "0687654321",
        "cin": "CD789012",
        "sexe": "masculin",
        "dateNaissance": "1979-07-22",
        "adresse": "456 Avenue Mohammed V, Casablanca",
    },
]

DEFAULT_SYSTEM_SETTINGS = {
    "notifications": {
        "emailNotifications": True,
        "pushNotifications": True,
        "smsNotifications": False,
        "appointmentReminders": True,
        "systemAlerts": True,
    },
    "security": {
        "twoFactorAuth": True,
        "passwordExpiration": 90,
        "sessionTimeout": 30,
        "loginAttempts": 5,
    },
    "permissions": {
        "allowPatientDeletion": True,
        "allowStatsAccess": True,
        "allowUserManagement": False,
        "allowDataExport": True,
        "allowSystemSettings": False,
    },
    "database": {
        "autoBackup": True,
        "backupFrequency": "daily",
        "retentionPeriod": 365,
        "lastBackup": None,
        "maintenanceNotes": "",
    },
}

DEFAULT_USER_NOTIFICATION_PREFS: Dict[str, bool] = {
    "email_alerts": True,
    "result_notifications": True,
    "appointment_reminders": True,
    "product_updates": False,
}


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def get_db_path(db_path: Optional[str] = None) -> str:
    if db_path:
        return db_path
    return os.getenv("SINADIAG_DB_PATH") or os.path.join(DEFAULT_DATA_DIR, "sinadiag.db")


@contextmanager
def get_conn(db_path: Optional[str] = None) -> Iterator[sqlite3.Connection]:
    path = get_db_path(db_path)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    conn = sqlite3.connect(path, timeout=10.0, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    try:
        conn.execute("PRAGMA foreign_keys = ON;")
        conn.execute("PRAGMA journal_mode = WAL;")
        conn.execute("PRAGMA busy_timeout = 5000;")
        with conn:
            yield conn
    finally:
        conn.close()


def _normalize_avatar_path(avatar_url: Optional[str]) -> Optional[str]:
    if not avatar_url:
        return None
    if avatar_url.startswith("http://localhost:8000/avatars/") or avatar_url.startswith("http://127.0.0.1:8000/avatars/"):
        parsed = urlparse(avatar_url)
        return parsed.path
    return avatar_url


def _extract_id_num(item_id: str, prefix: str) -> int:
    match = re.match(rf"^{re.escape(prefix)}(\d+)$", item_id or "")
    return int(match.group(1)) if match else 0


def next_id(conn: sqlite3.Connection, prefix: str) -> str:
    """Generate a monotonic unique ID for a given entity prefix inside a transaction."""
    row = conn.execute(
        "SELECT next_val FROM id_sequences WHERE prefix = ?", (prefix,)
    ).fetchone()
    if row is None:
        val = 1
        conn.execute(
            "INSERT INTO id_sequences (prefix, next_val) VALUES (?, ?)", (prefix, 2)
        )
    else:
        val = int(row["next_val"])
        conn.execute(
            "UPDATE id_sequences SET next_val = ? WHERE prefix = ?", (val + 1, prefix)
        )
    return f"{prefix}{val:03d}"


def _sync_sequence(conn: sqlite3.Connection, prefix: str, table: str) -> None:
    rows = conn.execute(f"SELECT id FROM {table}").fetchall()
    max_num = max((_extract_id_num(r["id"], prefix) for r in rows), default=0)
    next_val = max_num + 1
    conn.execute(
        """
        INSERT INTO id_sequences (prefix, next_val) VALUES (?, ?)
        ON CONFLICT(prefix) DO UPDATE SET next_val = MAX(id_sequences.next_val, excluded.next_val)
        """,
        (prefix, next_val),
    )


def _ensure_column(conn: sqlite3.Connection, table: str, column: str, col_def: str) -> None:
    cols = {r["name"] for r in conn.execute(f"PRAGMA table_info({table})").fetchall()}
    if column not in cols:
        conn.execute(f"ALTER TABLE {table} ADD COLUMN {column} {col_def}")


def init_db(db_path: Optional[str] = None, data_dir: Optional[str] = None, seed_defaults: bool = True) -> None:
    """Initialize SQLite schema, indexes, default settings, and migrate legacy JSON files."""
    d_dir = data_dir or DEFAULT_DATA_DIR
    with get_conn(db_path) as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                first_name TEXT NOT NULL DEFAULT '',
                last_name TEXT NOT NULL DEFAULT '',
                full_name TEXT NOT NULL DEFAULT '',
                email TEXT NOT NULL UNIQUE COLLATE NOCASE,
                password_hash TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'Medecin',
                is_admin INTEGER NOT NULL DEFAULT 0,
                is_active INTEGER NOT NULL DEFAULT 1,
                avatar_url TEXT,
                two_fa_enabled INTEGER NOT NULL DEFAULT 0,
                notification_prefs_json TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                last_login_at TEXT
            );

            CREATE TABLE IF NOT EXISTS revoked_tokens (
                jti TEXT PRIMARY KEY,
                expires_at REAL NOT NULL
            );

            CREATE TABLE IF NOT EXISTS patients (
                id TEXT PRIMARY KEY,
                doctor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
                nom TEXT NOT NULL,
                prenom TEXT NOT NULL DEFAULT '',
                age INTEGER CHECK(age IS NULL OR (age >= 0 AND age <= 150)),
                type TEXT NOT NULL DEFAULT 'etudiant',
                faculte TEXT,
                niveau TEXT,
                departement TEXT,
                grade TEXT,
                service TEXT,
                poste TEXT,
                derniere_consultation TEXT,
                statut TEXT NOT NULL DEFAULT 'Actif',
                email TEXT,
                telephone TEXT,
                cin TEXT,
                sexe TEXT,
                date_naissance TEXT,
                adresse TEXT,
                antecedents_medicaux TEXT,
                allergies TEXT,
                medicaments_actuels TEXT,
                contact_urgence TEXT,
                assurance_medicale TEXT,
                diagnostic TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS consultations (
                id TEXT PRIMARY KEY,
                doctor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                patient_id TEXT REFERENCES patients(id) ON DELETE SET NULL,
                patient_name TEXT NOT NULL,
                symptoms_json TEXT NOT NULL,
                predictions_json TEXT NOT NULL,
                predicted_disease TEXT NOT NULL,
                confidence REAL NOT NULL CHECK(confidence >= 0 AND confidence <= 100),
                model_version TEXT NOT NULL,
                notes TEXT,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS examens (
                id TEXT PRIMARY KEY,
                doctor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                patient_id TEXT REFERENCES patients(id) ON DELETE SET NULL,
                patient TEXT NOT NULL,
                type TEXT NOT NULL,
                categorie TEXT NOT NULL,
                date TEXT NOT NULL,
                medecin TEXT NOT NULL,
                diagnostic TEXT NOT NULL,
                orientation TEXT NOT NULL,
                urgence TEXT NOT NULL DEFAULT 'Normal',
                statut TEXT NOT NULL DEFAULT 'En attente',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS ordonnances (
                id TEXT PRIMARY KEY,
                doctor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                patient_id TEXT REFERENCES patients(id) ON DELETE SET NULL,
                patient TEXT NOT NULL,
                medecin TEXT NOT NULL,
                date TEXT NOT NULL,
                duree TEXT DEFAULT '',
                statut TEXT NOT NULL DEFAULT 'Active',
                diagnostic TEXT NOT NULL,
                instructions TEXT DEFAULT '',
                medicaments_json TEXT NOT NULL DEFAULT '[]',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS rendezvous (
                id TEXT PRIMARY KEY,
                doctor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                patient_id TEXT REFERENCES patients(id) ON DELETE SET NULL,
                patient TEXT NOT NULL,
                type TEXT NOT NULL,
                date TEXT NOT NULL,
                heure TEXT NOT NULL,
                duree TEXT NOT NULL DEFAULT '30 min',
                medecin TEXT NOT NULL,
                cabinet TEXT DEFAULT '',
                motif TEXT NOT NULL,
                telephone TEXT DEFAULT '',
                email TEXT DEFAULT '',
                notes TEXT DEFAULT '',
                statut TEXT NOT NULL DEFAULT 'Programmé',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS verification_codes (
                email TEXT NOT NULL COLLATE NOCASE,
                purpose TEXT NOT NULL,
                code_hash TEXT NOT NULL,
                payload_json TEXT,
                attempts INTEGER NOT NULL DEFAULT 0,
                max_attempts INTEGER NOT NULL DEFAULT 5,
                expires_at REAL NOT NULL,
                created_at REAL NOT NULL,
                PRIMARY KEY (email, purpose)
            );

            CREATE TABLE IF NOT EXISTS system_settings (
                key TEXT PRIMARY KEY,
                value_json TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS audit_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id TEXT,
                action TEXT NOT NULL,
                target_type TEXT,
                target_id TEXT,
                details_json TEXT,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS id_sequences (
                prefix TEXT PRIMARY KEY,
                next_val INTEGER NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_patients_doctor ON patients(doctor_id);
            CREATE INDEX IF NOT EXISTS idx_patients_type ON patients(type);
            CREATE INDEX IF NOT EXISTS idx_patients_statut ON patients(statut);
            CREATE INDEX IF NOT EXISTS idx_consultations_doctor ON consultations(doctor_id);
            CREATE INDEX IF NOT EXISTS idx_consultations_patient ON consultations(patient_id);
            CREATE INDEX IF NOT EXISTS idx_consultations_created ON consultations(created_at DESC);
            CREATE INDEX IF NOT EXISTS idx_examens_doctor ON examens(doctor_id);
            CREATE INDEX IF NOT EXISTS idx_examens_patient ON examens(patient_id);
            CREATE INDEX IF NOT EXISTS idx_examens_date ON examens(date);
            CREATE INDEX IF NOT EXISTS idx_ordonnances_doctor ON ordonnances(doctor_id);
            CREATE INDEX IF NOT EXISTS idx_ordonnances_patient ON ordonnances(patient_id);
            CREATE INDEX IF NOT EXISTS idx_ordonnances_date ON ordonnances(date);
            CREATE INDEX IF NOT EXISTS idx_rendezvous_doctor ON rendezvous(doctor_id);
            CREATE INDEX IF NOT EXISTS idx_rendezvous_patient ON rendezvous(patient_id);
            CREATE INDEX IF NOT EXISTS idx_rendezvous_date ON rendezvous(date);
            CREATE INDEX IF NOT EXISTS idx_verification_codes_expires ON verification_codes(expires_at);
            CREATE INDEX IF NOT EXISTS idx_audit_logs_user ON audit_logs(user_id);
            CREATE INDEX IF NOT EXISTS idx_revoked_tokens_expires ON revoked_tokens(expires_at);
            """
        )

        # Additive migrations for pre-existing SQLite databases
        _ensure_column(conn, "users", "notification_prefs_json", "TEXT")
        _ensure_column(conn, "consultations", "updated_at", "TEXT")

        # Ensure default settings exist
        now = utc_now_iso()
        for key, value in DEFAULT_SYSTEM_SETTINGS.items():
            conn.execute(
                "INSERT OR IGNORE INTO system_settings (key, value_json, updated_at) VALUES (?, ?, ?)",
                (key, json.dumps(value, ensure_ascii=False), now),
            )

        if seed_defaults:
            _migrate_legacy_json(conn, d_dir)

        for prefix, table in [
            ("U", "users"),
            ("P", "patients"),
            ("CON", "consultations"),
            ("EX", "examens"),
            ("ORD", "ordonnances"),
            ("RDV", "rendezvous"),
        ]:
            _sync_sequence(conn, prefix, table)


def _load_json_list(path: str) -> List[Dict[str, Any]]:
    if not os.path.exists(path):
        return []
    try:
        with open(path, "r", encoding="utf-8") as f:
            data = json.load(f)
            return data if isinstance(data, list) else []
    except Exception:
        return []


def _migrate_legacy_json(conn: sqlite3.Connection, data_dir: str) -> None:
    now = utc_now_iso()
    user_count = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
    if user_count == 0:
        legacy_users = _load_json_list(os.path.join(data_dir, "users.json"))
        for u in legacy_users:
            email = (u.get("email") or "").strip()
            if not email:
                continue
            pwd = u.get("password") or ""
            pwd_hash = u.get("password_hash") or (hash_password(pwd) if pwd else hash_password("ChangeMe!123"))
            role = u.get("role") or "Medecin"
            first_name = u.get("firstName") or ""
            last_name = u.get("lastName") or ""
            full_name = u.get("full_name") or f"{first_name} {last_name}".strip() or email.split("@")[0]
            conn.execute(
                """
                INSERT OR IGNORE INTO users (
                    id, first_name, last_name, full_name, email, password_hash,
                    role, is_admin, is_active, avatar_url, two_fa_enabled, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    u.get("id") or next_id(conn, "U"),
                    first_name,
                    last_name,
                    full_name,
                    email,
                    pwd_hash,
                    role,
                    1 if is_admin_role(role) else 0,
                    1,
                    _normalize_avatar_path(u.get("avatar_url")),
                    1 if u.get("two_fa_enabled") else 0,
                    now,
                    now,
                ),
            )

    patient_count = conn.execute("SELECT COUNT(*) FROM patients").fetchone()[0]
    if patient_count == 0:
        legacy_patients = _load_json_list(os.path.join(data_dir, "patients.json"))
        source_patients = legacy_patients if legacy_patients else INITIAL_PATIENTS
        for p in source_patients:
            doc_id = p.get("doctor_id")
            if doc_id:
                exists = conn.execute("SELECT 1 FROM users WHERE id = ?", (doc_id,)).fetchone()
                if not exists:
                    doc_id = None
            raw_type = (p.get("type") or "etudiant").strip().lower()
            if raw_type == "étudiant":
                raw_type = "etudiant"
            conn.execute(
                """
                INSERT OR IGNORE INTO patients (
                    id, doctor_id, nom, prenom, age, type, faculte, niveau, departement, grade,
                    service, poste, derniere_consultation, statut, email, telephone, cin, sexe,
                    date_naissance, adresse, antecedents_medicaux, allergies, medicaments_actuels,
                    contact_urgence, assurance_medicale, diagnostic, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    p.get("id") or next_id(conn, "P"),
                    doc_id,
                    p.get("nom") or "Inconnu",
                    p.get("prenom") or "",
                    p.get("age"),
                    raw_type,
                    p.get("faculte") or p.get("faculté"),
                    p.get("niveau"),
                    p.get("departement") or p.get("département"),
                    p.get("grade"),
                    p.get("service"),
                    p.get("poste"),
                    p.get("derniereConsultation") or "",
                    p.get("statut") or "Actif",
                    p.get("email"),
                    p.get("telephone"),
                    p.get("cin"),
                    p.get("sexe"),
                    p.get("dateNaissance"),
                    p.get("adresse"),
                    p.get("antecedentsMedicaux"),
                    p.get("allergies"),
                    p.get("medicamentsActuels"),
                    p.get("contactUrgence"),
                    p.get("assuranceMedicale"),
                    p.get("diagnostic") or p.get("maladie"),
                    now,
                    now,
                ),
            )


# ─── Serializers ──────────────────────────────────────────────────────────────

def _parse_notification_prefs(raw: Optional[str]) -> Dict[str, bool]:
    prefs = dict(DEFAULT_USER_NOTIFICATION_PREFS)
    if raw:
        try:
            loaded = json.loads(raw)
            if isinstance(loaded, dict):
                for key in DEFAULT_USER_NOTIFICATION_PREFS:
                    if key in loaded:
                        prefs[key] = bool(loaded[key])
        except Exception:
            pass
    return prefs


def row_to_user(row: sqlite3.Row, include_hash: bool = False) -> Dict[str, Any]:
    keys = row.keys()
    raw_prefs = row["notification_prefs_json"] if "notification_prefs_json" in keys else None
    data: Dict[str, Any] = {
        "id": row["id"],
        "firstName": row["first_name"],
        "lastName": row["last_name"],
        "full_name": row["full_name"],
        "email": row["email"],
        "role": row["role"],
        "is_admin": bool(row["is_admin"]),
        "is_active": bool(row["is_active"]),
        "avatar_url": row["avatar_url"],
        "two_fa_enabled": bool(row["two_fa_enabled"]),
        "notification_preferences": _parse_notification_prefs(raw_prefs),
        "created_at": row["created_at"],
        "last_login_at": row["last_login_at"],
    }
    if include_hash:
        data["password_hash"] = row["password_hash"]
    return data


def row_to_patient(row: sqlite3.Row) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "doctor_id": row["doctor_id"],
        "nom": row["nom"],
        "prenom": row["prenom"],
        "age": row["age"],
        "type": row["type"],
        "faculte": row["faculte"],
        "niveau": row["niveau"],
        "departement": row["departement"],
        "grade": row["grade"],
        "service": row["service"],
        "poste": row["poste"],
        "derniereConsultation": row["derniere_consultation"] or "",
        "statut": row["statut"],
        "email": row["email"] or "",
        "telephone": row["telephone"] or "",
        "cin": row["cin"] or "",
        "sexe": row["sexe"] or "",
        "dateNaissance": row["date_naissance"] or "",
        "adresse": row["adresse"] or "",
        "antecedentsMedicaux": row["antecedents_medicaux"] or "",
        "allergies": row["allergies"] or "",
        "medicamentsActuels": row["medicaments_actuels"] or "",
        "contactUrgence": row["contact_urgence"] or "",
        "assuranceMedicale": row["assurance_medicale"] or "",
        "diagnostic": row["diagnostic"] or "",
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def row_to_consultation(row: sqlite3.Row) -> Dict[str, Any]:
    keys = row.keys()
    updated_at = (row["updated_at"] if "updated_at" in keys else None) or row["created_at"]
    return {
        "id": row["id"],
        "doctor_id": row["doctor_id"],
        "patient_id": row["patient_id"],
        "patient_name": row["patient_name"],
        "symptoms": json.loads(row["symptoms_json"] or "[]"),
        "predictions": json.loads(row["predictions_json"] or "[]"),
        "predicted_disease": row["predicted_disease"],
        "confidence": float(row["confidence"]),
        "model_version": row["model_version"],
        "notes": row["notes"] or "",
        "date": row["created_at"],
        "updated_at": updated_at,
    }


def row_to_examen(row: sqlite3.Row) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "doctor_id": row["doctor_id"],
        "patientId": row["patient_id"] or "",
        "patient": row["patient"],
        "type": row["type"],
        "categorie": row["categorie"],
        "date": row["date"],
        "medecin": row["medecin"],
        "diagnostic": row["diagnostic"],
        "orientation": row["orientation"],
        "urgence": row["urgence"],
        "statut": row["statut"],
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def row_to_ordonnance(row: sqlite3.Row) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "doctor_id": row["doctor_id"],
        "patientId": row["patient_id"] or "",
        "patient": row["patient"],
        "medecin": row["medecin"],
        "date": row["date"],
        "duree": row["duree"] or "",
        "statut": row["statut"],
        "diagnostic": row["diagnostic"],
        "instructions": row["instructions"] or "",
        "medicaments": json.loads(row["medicaments_json"] or "[]"),
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def row_to_rendezvous(row: sqlite3.Row) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "doctor_id": row["doctor_id"],
        "patientId": row["patient_id"] or "",
        "patient": row["patient"],
        "type": row["type"],
        "date": row["date"],
        "heure": row["heure"],
        "duree": row["duree"],
        "medecin": row["medecin"],
        "cabinet": row["cabinet"] or "",
        "motif": row["motif"],
        "telephone": row["telephone"] or "",
        "email": row["email"] or "",
        "notes": row["notes"] or "",
        "statut": row["statut"],
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def log_audit(
    conn: sqlite3.Connection,
    user_id: Optional[str],
    action: str,
    target_type: Optional[str] = None,
    target_id: Optional[str] = None,
    details: Optional[Dict[str, Any]] = None,
) -> None:
    conn.execute(
        """
        INSERT INTO audit_logs (user_id, action, target_type, target_id, details_json, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
        """,
        (
            user_id,
            action,
            target_type,
            target_id,
            json.dumps(details or {}, ensure_ascii=False),
            utc_now_iso(),
        ),
    )


def create_sqlite_backup(backup_dir: str, db_path: Optional[str] = None) -> str:
    """Create an online consistent SQLite backup file using sqlite3.Connection.backup."""
    os.makedirs(backup_dir, exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    dest_path = os.path.join(backup_dir, f"sinadiag_backup_{stamp}.db")
    with get_conn(db_path) as src_conn:
        dest_conn = sqlite3.connect(dest_path)
        try:
            src_conn.backup(dest_conn)
        finally:
            dest_conn.close()
    return dest_path
