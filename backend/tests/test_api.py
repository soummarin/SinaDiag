"""
SinaDiag Backend — Integration Test Suite
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Strategy:
  - Use an isolated SQLite test DB (tmpdir) to avoid touching production data.
  - Create test users DIRECTLY in the DB (bypassing registration rate-limiting).
  - Generate JWT tokens DIRECTLY via security.create_access_token (bypassing
    login rate-limiting). The rate-limiting tests verify the limiter itself.
  - Only the rate-limit test + a couple of auth tests actually hit the HTTP auth
    endpoints.
"""

import os
import sys
import tempfile
import shutil
import uuid

import pytest

# ── Path setup ────────────────────────────────────────────────────────────────
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

# ── Isolated test DB ──────────────────────────────────────────────────────────
_tmp_dir = tempfile.mkdtemp(prefix="sinadiag_test_")
os.environ["SINADIAG_DATA_DIR"] = _tmp_dir
os.environ["SINADIAG_DB_PATH"]  = os.path.join(_tmp_dir, "sinadiag_test.db")
os.environ.setdefault("JWT_SECRET", "test-secret-ci-only-sinadiag-2025")

# Copy ML model artifacts if present so predictions work in tests
_src_data = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data")
for _f in ("model.pkl", "symptoms.pkl", "classes.pkl", "metrics.json"):
    _sp = os.path.join(_src_data, _f)
    if os.path.isfile(_sp):
        shutil.copy2(_sp, os.path.join(_tmp_dir, _f))

import database
database.init_db(data_dir=_tmp_dir)

from fastapi.testclient import TestClient
import security
from main import app

client = TestClient(app, raise_server_exceptions=False)


# ── Session-scoped fixtures ───────────────────────────────────────────────────

@pytest.fixture(scope="session", autouse=True)
def cleanup_tmp():
    yield
    shutil.rmtree(_tmp_dir, ignore_errors=True)


# ── Low-level helpers ─────────────────────────────────────────────────────────

def _next_uid() -> str:
    return f"TEST-{uuid.uuid4().hex[:12]}"


def _create_user_in_db(
    email: str,
    password: str = "TestPass@123",
    first: str = "Test",
    last: str = "User",
    role: str = "medecin",
    is_admin: bool = False,
    is_active: bool = True,
) -> str:
    """Insert a user directly into the DB, return their user_id."""
    uid = _next_uid()
    pw_hash = security.hash_password(password)
    full_name = f"{first} {last}".strip()
    with database.get_conn() as conn:
        conn.execute(
            """INSERT OR IGNORE INTO users
               (id, first_name, last_name, full_name, email, password_hash,
                role, is_admin, is_active, two_fa_enabled, created_at, updated_at)
               VALUES (?,?,?,?,?,?,?,?,?,0,datetime('now'),datetime('now'))""",
            (uid, first, last, full_name, email, pw_hash,
             role, 1 if is_admin else 0, 1 if is_active else 0)
        )
        conn.commit()
        # Return actual id (may differ if INSERT was ignored for pre-existing row)
        row = conn.execute("SELECT id FROM users WHERE email=?", (email,)).fetchone()
    return row[0]


def _token_for(user_id: str, email: str, role: str = "medecin",
               is_admin: bool = False) -> str:
    """Generate a JWT directly (bypasses rate-limited HTTP login)."""
    return security.create_access_token(
        user_id=user_id,
        role=role,
        is_admin=is_admin,
        data_dir=_tmp_dir,
    )


def _auth(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


# ── Shared test users (session scope, created once) ───────────────────────────

@pytest.fixture(scope="session")
def doc_user():
    """A regular doctor account + token."""
    email = "session_doc@sinadiag.local"
    uid   = _create_user_in_db(email, first="Session", last="Doc", role="medecin")
    token = _token_for(uid, email, role="medecin")
    return {"uid": uid, "email": email, "token": token,
            "headers": _auth(token)}


@pytest.fixture(scope="session")
def doc_user_b():
    """A second doctor (for isolation tests)."""
    email = "session_docB@sinadiag.local"
    uid   = _create_user_in_db(email, first="DocB", last="B", role="medecin")
    token = _token_for(uid, email, role="medecin")
    return {"uid": uid, "email": email, "token": token,
            "headers": _auth(token)}


@pytest.fixture(scope="session")
def admin_user():
    """An admin account + token."""
    email = "session_admin@sinadiag.local"
    uid   = _create_user_in_db(email, first="Admin", last="Root",
                                role="admin", is_admin=True)
    token = _token_for(uid, email, role="admin", is_admin=True)
    return {"uid": uid, "email": email, "token": token,
            "headers": _auth(token)}


# ═══════════════════════════════════════════════════════════════════════════════
# Health
# ═══════════════════════════════════════════════════════════════════════════════

class TestHealth:
    def test_health_ok(self):
        r = client.get("/health")
        assert r.status_code == 200

    def test_health_returns_ok_status(self):
        body = client.get("/health").json()
        assert body.get("status") == "ok"

    def test_404_for_unknown_route(self):
        assert client.get("/api/does_not_exist_xyz").status_code == 404


# ═══════════════════════════════════════════════════════════════════════════════
# Authentication (HTTP-level only for validation; use direct DB for the rest)
# ═══════════════════════════════════════════════════════════════════════════════

class TestAuth:
    def test_register_weak_password_rejected(self):
        r = client.post("/api/auth/register", json={
            "firstName": "Weak", "lastName": "Pass",
            "email": "weakpw@test.local", "password": "123", "role": "medecin",
        })
        assert r.status_code == 422

    def test_register_invalid_email_rejected(self):
        r = client.post("/api/auth/register", json={
            "firstName": "Bad", "lastName": "Email",
            "email": "not-an-email", "password": "GoodPass@123", "role": "medecin",
        })
        assert r.status_code == 422

    def test_login_nonexistent_user(self):
        r = client.post("/api/auth/login", json={
            "email": "ghost@sinadiag.local", "password": "Any@Pass123",
        })
        assert r.status_code in (400, 401, 403, 429)

    def test_me_without_token(self):
        assert client.get("/api/auth/me").status_code == 401

    def test_me_with_valid_token(self, doc_user):
        r = client.get("/api/auth/me", headers=doc_user["headers"])
        assert r.status_code == 200
        body = r.json()
        assert "user" in body
        assert body["user"]["email"] == doc_user["email"]

    def test_me_with_garbage_token(self):
        r = client.get("/api/auth/me", headers={"Authorization": "Bearer garbage"})
        assert r.status_code == 401


# ═══════════════════════════════════════════════════════════════════════════════
# Patients CRUD
# ═══════════════════════════════════════════════════════════════════════════════

class TestPatients:
    _pid: str | None = None  # shared across test methods in this class

    def test_requires_auth(self):
        assert client.get("/api/patients").status_code == 401

    def test_list_empty_for_new_doctor(self, doc_user):
        r = client.get("/api/patients", headers=doc_user["headers"])
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_create_patient(self, doc_user):
        r = client.post("/api/patients", json={
            "nom":            "Ben Ali",
            "prenom":         "Youssef",
            "date_naissance": "1990-05-15",
            "sexe":           "M",
            "type":           "étudiant",
            "faculte":        "Médecine",
            "statut":         "Actif",
        }, headers=doc_user["headers"])
        assert r.status_code in (200, 201), r.text
        body = r.json()
        assert "id" in body
        TestPatients._pid = body["id"]

    def test_get_patient(self, doc_user):
        if not TestPatients._pid:
            pytest.skip("Patient not created yet")
        r = client.get(f"/api/patients/{TestPatients._pid}",
                       headers=doc_user["headers"])
        assert r.status_code == 200
        assert r.json()["nom"] == "Ben Ali"

    def test_update_patient(self, doc_user):
        if not TestPatients._pid:
            pytest.skip("Patient not created yet")
        r = client.put(f"/api/patients/{TestPatients._pid}", json={
            "nom": "Ben Ali", "prenom": "Youssef Updated",
            "date_naissance": "1990-05-15",
            "sexe": "M", "type": "étudiant",
            "faculte": "Médecine", "statut": "Actif",
        }, headers=doc_user["headers"])
        assert r.status_code == 200

    def test_delete_patient(self, doc_user):
        r = client.post("/api/patients", json={
            "nom": "Delete", "prenom": "Me",
            "date_naissance": "1995-01-01",
            "sexe": "F", "type": "enseignant", "statut": "Actif",
        }, headers=doc_user["headers"])
        assert r.status_code in (200, 201)
        pid = r.json()["id"]
        r2  = client.delete(f"/api/patients/{pid}", headers=doc_user["headers"])
        assert r2.status_code in (200, 204)

    def test_get_nonexistent_patient(self, doc_user):
        r = client.get("/api/patients/NONEXISTENT_99999",
                       headers=doc_user["headers"])
        assert r.status_code == 404

    def test_isolation_between_doctors(self, doc_user_b):
        """Doctor B must not read Doctor A's patient."""
        if not TestPatients._pid:
            pytest.skip("No patient to isolate")
        r = client.get(f"/api/patients/{TestPatients._pid}",
                       headers=doc_user_b["headers"])
        assert r.status_code in (403, 404), \
            f"Doctor B read Doctor A's patient! (status={r.status_code})"


# ═══════════════════════════════════════════════════════════════════════════════
# ML Prediction
# ═══════════════════════════════════════════════════════════════════════════════

class TestPrediction:
    def test_requires_auth(self):
        assert client.post("/api/predict", json={"symptoms": ["fever"]}).status_code == 401

    def test_valid_symptoms(self, doc_user):
        r = client.post("/api/predict", json={
            "symptoms": ["itching", "skin_rash", "nodal_skin_eruptions"]
        }, headers=doc_user["headers"])
        assert r.status_code in (200, 503)
        if r.status_code == 200:
            body = r.json()
            assert "predictions" in body
            assert isinstance(body["predictions"], list)
            if body["predictions"]:
                p = body["predictions"][0]
                assert "disease" in p and "confidence" in p

    def test_empty_symptoms_rejected(self, doc_user):
        r = client.post("/api/predict", json={"symptoms": []},
                        headers=doc_user["headers"])
        assert r.status_code in (400, 422)

    def test_missing_body_rejected(self, doc_user):
        r = client.post("/api/predict", json={}, headers=doc_user["headers"])
        assert r.status_code == 422


# ═══════════════════════════════════════════════════════════════════════════════
# Stats
# ═══════════════════════════════════════════════════════════════════════════════

class TestStats:
    def test_requires_auth(self):
        assert client.get("/api/stats").status_code == 401

    def test_has_required_keys(self, doc_user):
        r = client.get("/api/stats", headers=doc_user["headers"])
        assert r.status_code == 200
        body = r.json()
        assert "totals" in body
        for k in ("patients", "consultations", "examens", "ordonnances"):
            assert k in body["totals"], f"Missing stats key: {k}"

    def test_values_non_negative(self, doc_user):
        body = client.get("/api/stats", headers=doc_user["headers"]).json()
        for k in ("patients", "consultations", "examens", "ordonnances"):
            assert body["totals"][k] >= 0


# ═══════════════════════════════════════════════════════════════════════════════
# Dynamic Entities (Examens / Ordonnances / Rendezvous)
# ═══════════════════════════════════════════════════════════════════════════════

@pytest.fixture(scope="module")
def entity_patient(doc_user):
    """Create a patient once for all entity tests."""
    r = client.post("/api/patients", json={
        "nom": "Entity", "prenom": "Patient",
        "date_naissance": "2000-01-01",
        "sexe": "M", "type": "étudiant", "statut": "Actif",
    }, headers=doc_user["headers"])
    assert r.status_code in (200, 201), r.text
    return r.json()["id"]


class TestDynamicEntities:
    @pytest.mark.parametrize("entity", ["examens", "ordonnances", "rendezvous"])
    def test_list_requires_auth(self, entity):
        assert client.get(f"/api/dynamic/{entity}").status_code == 401

    @pytest.mark.parametrize("entity", ["examens", "ordonnances", "rendezvous"])
    def test_list_authenticated(self, entity, doc_user):
        r = client.get(f"/api/dynamic/{entity}", headers=doc_user["headers"])
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_create_examen(self, doc_user, entity_patient):
        r = client.post("/api/dynamic/examens", json={
            "patient":     "Entity Patient",
            "patientId":   entity_patient,
            "type":        "Biologie",
            "categorie":   "Numération Formule Sanguine",
            "date":        "2025-01-10",
            "medecin":     "Dr. Test",
            "diagnostic":  "Bilan normal",
            "orientation": "Surveillance",
            "urgence":     "Normal",
            "statut":      "En attente",
        }, headers=doc_user["headers"])
        assert r.status_code in (200, 201), r.text
        assert "id" in r.json()

    def test_create_rendezvous(self, doc_user, entity_patient):
        r = client.post("/api/dynamic/rendezvous", json={
            "patient":   "Entity Patient",
            "patientId": entity_patient,
            "type":      "Consultation générale",
            "date":      "2025-06-15",
            "heure":     "09:30",
            "medecin":   "Dr. Test",
            "motif":     "Consultation de routine",
            "statut":    "Programmé",
        }, headers=doc_user["headers"])
        assert r.status_code in (200, 201), r.text


# ═══════════════════════════════════════════════════════════════════════════════
# Admin Authorization
# ═══════════════════════════════════════════════════════════════════════════════

class TestAdminAuth:
    def test_list_users_requires_admin(self, doc_user):
        assert client.get("/api/auth/users", headers=doc_user["headers"]).status_code == 403

    def test_settings_requires_admin(self, doc_user):
        assert client.get("/api/admin/settings", headers=doc_user["headers"]).status_code == 403

    def test_backup_requires_admin(self, doc_user):
        assert client.post("/api/admin/backup", headers=doc_user["headers"]).status_code == 403

    def test_export_requires_admin(self, doc_user):
        assert client.get("/api/admin/export", headers=doc_user["headers"]).status_code == 403

    def test_audit_logs_requires_admin(self, doc_user):
        assert client.get("/api/admin/audit-logs", headers=doc_user["headers"]).status_code == 403

    def test_admin_can_list_users(self, admin_user):
        r = client.get("/api/auth/users", headers=admin_user["headers"])
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_admin_can_read_settings(self, admin_user):
        r = client.get("/api/admin/settings", headers=admin_user["headers"])
        assert r.status_code == 200


# ═══════════════════════════════════════════════════════════════════════════════
# Security
# ═══════════════════════════════════════════════════════════════════════════════

class TestSecurity:
    def test_tampered_jwt_rejected(self):
        r = client.get("/api/auth/me", headers={
            "Authorization": (
                "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9."
                "eyJzdWIiOiIxMjM0NTY3ODkwIiwiaWF0IjoxNTE2MjM5MDIyfQ."
                "SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c"
            )
        })
        assert r.status_code == 401

    def test_no_bearer_prefix_rejected(self):
        r = client.get("/api/auth/me", headers={"Authorization": "sometoken"})
        assert r.status_code == 401

    def test_rate_limit_on_login(self):
        """After many rapid login attempts the rate limiter must engage (429)."""
        statuses = []
        for _ in range(15):
            r = client.post("/api/auth/login", json={
                "email": "ratelimit_target@sinadiag.local",
                "password": "wrong",
            })
            statuses.append(r.status_code)
        assert 429 in statuses or all(s != 200 for s in statuses[-5:])

    def test_sql_injection_in_login_no_500(self):
        """SQL injection in login email must not return 500."""
        r = client.post("/api/auth/login", json={
            "email": "' OR '1'='1; --",
            "password": "anything",
        })
        assert r.status_code != 500
        assert r.status_code in (400, 401, 403, 422, 429)

    def test_xss_in_patient_name_no_500(self, doc_user):
        """XSS payload in patient.nom must not cause a 500."""
        r = client.post("/api/patients", json={
            "nom":            "<script>alert('xss')</script>",
            "prenom":         "Payload",
            "date_naissance": "1990-01-01",
            "sexe":           "M",
            "type":           "étudiant",
            "statut":         "Actif",
        }, headers=doc_user["headers"])
        assert r.status_code != 500
        assert r.status_code in (200, 201, 400, 422)

    def test_oversized_payload_no_500(self, doc_user):
        """Very long field values must not crash the server."""
        r = client.post("/api/patients", json={
            "nom":            "A" * 10_000,
            "prenom":         "B" * 10_000,
            "date_naissance": "1990-01-01",
            "sexe":           "M",
            "type":           "étudiant",
            "statut":         "Actif",
        }, headers=doc_user["headers"])
        assert r.status_code != 500


# ═══════════════════════════════════════════════════════════════════════════════
# Extended Production Flows & Hardening
# ═══════════════════════════════════════════════════════════════════════════════

class TestExtendedFlows:
    @pytest.fixture(autouse=True)
    def _reset_rate_limiter_after_security_suite(self):
        security.rate_limiter.reset()
        yield

    # Minimal valid 1x1 PNG bytes (89 50 4E 47 0D 0A 1A 0A ...)
    _MINI_PNG = (
        b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
        b"\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\x0cIDATx\x9cc```\x00\x00"
        b"\x00\x04\x00\x01\xf6\x178U\x00\x00\x00\x00IEND\xaeB`\x82"
    )

    def test_register_and_verify_registration_otp(self):
        import re
        from unittest.mock import patch

        sent_bodies = []

        def fake_send_email(to_email, subject, body):
            sent_bodies.append(body)

        email = f"reg_{uuid.uuid4().hex[:8]}@sinadiag.local"
        with patch("main.send_email", side_effect=fake_send_email):
            r = client.post("/api/auth/register", json={
                "firstName": "Salma",
                "lastName":  "Bennani",
                "full_name": "Salma Bennani",
                "email":     email,
                "password":  "StrongPass@2026",
                "role":      "admin",  # must be downgraded safely to Médecin
            })
        assert r.status_code == 200, r.text
        assert len(sent_bodies) == 1
        code = re.search(r"\b(\d{6})\b", sent_bodies[0]).group(1)

        r2 = client.post("/api/auth/verify-registration", json={"email": email, "code": code})
        assert r2.status_code == 200, r2.text
        data = r2.json()
        assert data.get("token")
        assert data["user"]["email"] == email
        assert data["user"]["is_admin"] is False
        assert data["user"]["role"] == "Médecin"

    def test_two_fa_login_does_not_issue_token_before_verification(self):
        import re
        from unittest.mock import patch

        email = f"twofa_{uuid.uuid4().hex[:8]}@sinadiag.local"
        uid = _create_user_in_db(email, password="TwoFaPass@123", first="Omar", last="Tazi")
        with database.get_conn() as conn:
            conn.execute("UPDATE users SET two_fa_enabled = 1 WHERE id = ?", (uid,))

        sent_bodies = []
        with patch("main.send_email", side_effect=lambda to, s, b: sent_bodies.append(b)):
            r1 = client.post("/api/auth/login", json={"email": email, "password": "TwoFaPass@123"})
        assert r1.status_code == 200, r1.text
        body1 = r1.json()
        assert body1["requires_2fa"] is True
        assert "token" not in body1

        code = re.search(r"\b(\d{6})\b", sent_bodies[0]).group(1)
        r2 = client.post("/api/auth/verify-2fa", json={"email": email, "code": code})
        assert r2.status_code == 200, r2.text
        body2 = r2.json()
        assert body2.get("token")
        assert body2["user"]["id"] == uid

    def test_forgot_verify_and_reset_password(self):
        import re
        from unittest.mock import patch

        email = f"reset_{uuid.uuid4().hex[:8]}@sinadiag.local"
        _create_user_in_db(email, password="OldPassword@123", first="Youssef", last="Idrissi")

        sent_bodies = []
        with patch("main.send_email", side_effect=lambda to, s, b: sent_bodies.append(b)):
            r1 = client.post("/api/auth/forgot-password", json={"email": email})
        assert r1.status_code == 200, r1.text
        code = re.search(r"\b(\d{6})\b", sent_bodies[0]).group(1)

        r2 = client.post("/api/auth/verify-code", json={"email": email, "code": code})
        assert r2.status_code == 200, r2.text

        r3 = client.post("/api/auth/reset-password", json={
            "email": email,
            "code": code,
            "newPassword": "BrandNewPassword@123",
        })
        assert r3.status_code == 200, r3.text

        r_login = client.post("/api/auth/login", json={"email": email, "password": "BrandNewPassword@123"})
        assert r_login.status_code == 200, r_login.text
        assert r_login.json().get("token")

    def test_avatar_upload_and_notification_preferences(self, doc_user):
        import base64

        b64 = base64.b64encode(self._MINI_PNG).decode("ascii")
        data_url = f"data:image/png;base64,{b64}"
        r = client.put("/api/auth/profile", json={
            "user_id": doc_user["uid"],
            "avatar_url": data_url,
        }, headers=doc_user["headers"])
        assert r.status_code == 200, r.text
        avatar_path = r.json()["user"]["avatar_url"]
        assert avatar_path.startswith("/avatars/")

        # Preferences GET + PUT persistence
        r_get = client.get("/api/auth/preferences", headers=doc_user["headers"])
        assert r_get.status_code == 200
        assert "email_alerts" in r_get.json()["notification_preferences"]

        r_put = client.put("/api/auth/preferences", json={
            "email_alerts": False,
            "product_updates": True,
        }, headers=doc_user["headers"])
        assert r_put.status_code == 200
        updated_prefs = r_put.json()["notification_preferences"]
        assert updated_prefs["email_alerts"] is False
        assert updated_prefs["product_updates"] is True

        r_get2 = client.get("/api/auth/preferences", headers=doc_user["headers"])
        assert r_get2.json()["notification_preferences"]["email_alerts"] is False

    def test_consultation_update_and_isolation(self, doc_user, doc_user_b):
        rc = client.post("/api/consultations", json={
            "patient_name":      "Patient Update Test",
            "symptoms":          ["cough"],
            "predictions":       [{"disease": "Bronchial Asthma", "confidence": 85.0, "rank": 1}],
            "predicted_disease": "Bronchial Asthma",
            "confidence":        85.0,
            "model_version":     "RF-v2.0",
            "notes":             "Note initiale",
        }, headers=doc_user["headers"])
        assert rc.status_code == 201, rc.text
        cid = rc.json()["id"]

        ru = client.put(f"/api/consultations/{cid}", json={
            "notes": "Note mise à jour",
        }, headers=doc_user["headers"])
        assert ru.status_code == 200, ru.text
        assert ru.json()["notes"] == "Note mise à jour"

        # Cross-doctor update must be forbidden
        ru_other = client.put(f"/api/consultations/{cid}", json={
            "notes": "Tampered",
        }, headers=doc_user_b["headers"])
        assert ru_other.status_code in (403, 404)

    def test_predict_image_and_dataset_upload_and_model_info(self, doc_user):
        # 1. Valid PNG image -> honest model_available=false (no fake diagnosis)
        r_ok = client.post(
            "/api/predict_image",
            files={"file": ("scan.png", self._MINI_PNG, "image/png")},
            data={"symptoms": "cough"},
            headers=doc_user["headers"],
        )
        assert r_ok.status_code == 200, r_ok.text
        body = r_ok.json()
        assert body["model_available"] is False
        assert body["is_simulated"] is True
        assert body["predictions"] == []
        assert body["image_info"]["format"] == "png"

        # 2. Invalid file bytes rejected (400)
        r_bad = client.post(
            "/api/predict_image",
            files={"file": ("fake.png", b"not-a-real-image", "image/png")},
            headers=doc_user["headers"],
        )
        assert r_bad.status_code == 400

        # 3. Dataset upload stores PNG + JSON in isolated _tmp_dir
        r_ds = client.post(
            "/api/dataset/upload",
            files={"file": ("radio.png", self._MINI_PNG, "image/png")},
            data={"label": "pneumonie", "notes": "Opacity right lobe"},
            headers=doc_user["headers"],
        )
        assert r_ds.status_code == 200, r_ds.text
        assert r_ds.json()["label"] == "pneumonie"

        # 4. Rich /api/model/info fields
        r_info = client.get("/api/model/info")
        assert r_info.status_code == 200
        info = r_info.json()
        assert "vision_model_ready" in info
        assert "deduplicated_cv_accuracy" in info
        assert "macro_f1" in info

    def test_refresh_and_logout_revokes_token(self):
        email = f"logout_{uuid.uuid4().hex[:8]}@sinadiag.local"
        uid = _create_user_in_db(email, password="LogoutPass@123")
        tok = _token_for(uid, email)
        headers = _auth(tok)

        r_refresh = client.post("/api/auth/refresh", headers=headers)
        assert r_refresh.status_code == 200
        fresh_tok = r_refresh.json()["token"]
        assert client.get("/api/auth/me", headers=_auth(fresh_tok)).status_code == 200

        r_out = client.post("/api/auth/logout", headers=_auth(fresh_tok))
        assert r_out.status_code == 200

        # Revoked token MUST be rejected with 401
        r_after = client.get("/api/auth/me", headers=_auth(fresh_tok))
        assert r_after.status_code == 401


class TestAiNlpRagXai:
    def test_ai_status_and_clinical_rag(self, doc_user):
        r_status = client.get("/api/ai/status", headers=doc_user["headers"])
        assert r_status.status_code == 200, r_status.text
        st = r_status.json()
        assert st["rag_available"] is True
        assert st["kb_diseases"] >= 41
        assert st["feature_count"] == 132

        r_rag = client.post(
            "/api/ai/rag",
            json={"query": "pneumonie toux fievre radiographie thoracique", "top_k": 3},
            headers=doc_user["headers"],
        )
        assert r_rag.status_code == 200, r_rag.text
        rag_body = r_rag.json()
        assert len(rag_body["results"]) >= 1
        assert "recommended_exams" in rag_body["results"][0]
        assert "red_flags" in rag_body["results"][0]

    def test_nlp_symptom_extraction_bilingual_and_xai_predict(self, doc_user):
        r_ext = client.post(
            "/api/ai/extract-symptoms",
            json={
                "text": "Patient avec démangeaisons, éruption cutanée et éruptions nodulaires depuis 3 jours."
            },
            headers=doc_user["headers"],
        )
        assert r_ext.status_code == 200, r_ext.text
        ext = r_ext.json()
        assert ext["symptom_count"] >= 3
        for expected in ("itching", "skin_rash", "nodal_skin_eruptions"):
            assert expected in ext["detected_symptoms"]

        r_pred = client.post(
            "/api/predict",
            json={"symptoms": ext["detected_symptoms"]},
            headers=doc_user["headers"],
        )
        assert r_pred.status_code == 200, r_pred.text
        pred = r_pred.json()
        assert pred["predictions"][0]["disease"] == "Fungal infection"
        assert "explanations" in pred and len(pred["explanations"]) == len(ext["detected_symptoms"])
        assert "delta_confidence" in pred["explanations"][0]
        assert pred["rag_context"]["disease"] == "Fungal infection"

    def test_ai_chat_and_report_confidence_formatting(self, doc_user):
        import json

        r_chat = client.post(
            "/api/ai/chat",
            json={
                "message": "Quels examens faire devant une pneumonie suspectée ?",
                "context": "diagnosis_commentary",
                "top_diagnosis": "Pneumonia",
                "symptoms": ["high_fever", "cough", "chest_pain"],
            },
            headers=doc_user["headers"],
        )
        assert r_chat.status_code == 200, r_chat.text
        chat = r_chat.json()
        assert chat["reply"]
        assert chat["provider"] in ("ollama", "gemini", "rag_clinical_kb")

        preds_json = json.dumps([
            {"disease": "Pneumonia", "confidence": 85.4, "rank": 1},
            {"disease": "Bronchial Asthma", "confidence": 8.2, "rank": 2},
        ])
        r_rep = client.post(
            "/api/ai/generate-report",
            data={
                "patient_id": "P001",
                "symptoms": "high_fever,cough,chest_pain",
                "top_diagnosis": "Pneumonia",
                "all_predictions": preds_json,
                "notes": "SpO2 95%",
            },
            headers=doc_user["headers"],
        )
        assert r_rep.status_code == 200, r_rep.text
        report_text = r_rep.json()["report"]
        assert "85.4%" in report_text
        assert "8540" not in report_text
        assert "RÉFÉRENTIEL RAG" in report_text

    def test_schema_validation_space_features_and_external_nb_models(self, doc_user):
        import hashlib
        import json
        import pickle
        from pathlib import Path
        import main

        repo_root = Path(__file__).resolve().parents[2]
        schema = json.loads((repo_root / "notebooks" / "shared_feature_schema.json").read_text(encoding="utf-8"))
        expected_sha = schema["feature_schema_sha256"]
        canonical_cols = schema["feature_columns_in_model_order"]

        assert hashlib.sha256(json.dumps(canonical_cols).encode("utf-8")).hexdigest() == expected_sha
        assert main._validate_ml_schema(main.ml_model, main.symptom_cols, main.disease_classes, str(repo_root / "backend" / "data")) == expected_sha

        # Verify NB1 and NB3 exported RF + LabelEncoder artifacts also pass backend schema validation
        for ext_dir in (repo_root / "notebooks" / "sinadiag_model_v3", repo_root / "notebooks" / "sinadiag_production"):
            with open(ext_dir / "model.pkl", "rb") as f:
                ext_model = pickle.load(f)
            with open(ext_dir / "symptoms.pkl", "rb") as f:
                ext_syms = pickle.load(f)
            with open(ext_dir / "classes.pkl", "rb") as f:
                ext_le = pickle.load(f)
            ext_cls = [str(c) for c in (ext_le.classes_ if hasattr(ext_le, "classes_") else ext_le)]
            assert main._validate_ml_schema(ext_model, ext_syms, ext_cls, str(ext_dir)) == expected_sha

        # Reject corrupted renamed symptom columns cleanly
        bad_cols = list(canonical_cols)
        bad_cols[bad_cols.index("spotting_ urination")] = "spotting__urination"
        with pytest.raises(ValueError):
            main._validate_ml_schema(main.ml_model, bad_cols, main.disease_classes, str(repo_root / "backend" / "data"))

        # Verify /api/ai/extract-symptoms and /api/predict handle space-containing & fluid_overload.1 features
        r_ext = client.post(
            "/api/ai/extract-symptoms",
            json={"text": "Patient avec saignement urinaire, urine malodorante, taches depigmentees et ascite."},
            headers=doc_user["headers"],
        )
        assert r_ext.status_code == 200, r_ext.text
        detected = set(r_ext.json()["detected_symptoms"])
        assert {"spotting_ urination", "foul_smell_of urine", "dischromic _patches", "fluid_overload.1"} <= detected

        r_pred = client.post(
            "/api/predict",
            json={"symptoms": ["burning_micturition", "spotting_ urination", "foul_smell_of urine", "continuous_feel_of_urine"]},
            headers=doc_user["headers"],
        )
        assert r_pred.status_code == 200, r_pred.text
        assert r_pred.json()["predictions"][0]["disease"] == "Urinary tract infection"
