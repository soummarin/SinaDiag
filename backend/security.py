"""
SinaDiag Security Utilities
- PBKDF2-HMAC-SHA256 password hashing (stdlib, salted, constant-time verify)
- HMAC-SHA256 signed JWT access tokens (no hardcoded fallback secret in repo)
- Sliding-window rate limiting
- Image upload magic-byte & size validation
"""

import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import threading
import time
import unicodedata
from collections import defaultdict, deque
from typing import Any, Deque, Dict, Optional, Tuple


PBKDF2_ALGORITHM = "sha256"
PBKDF2_ITERATIONS = 260_000
MAX_AVATAR_BYTES = 2 * 1024 * 1024  # 2 MB
MAX_MEDICAL_IMAGE_BYTES = 10 * 1024 * 1024  # 10 MB

ADMIN_ROLES = {"admin", "medecin chef", "superadmin", "administrateur"}
SAFE_ID_RE = re.compile(r"^[A-Za-z0-9_-]{1,64}$")
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def normalize_text(value: str) -> str:
    """Lowercase and strip diacritics for consistent role/type matching."""
    decomposed = unicodedata.normalize("NFKD", value or "")
    stripped = "".join(ch for ch in decomposed if not unicodedata.combining(ch))
    return stripped.strip().lower()


def is_admin_role(role: Optional[str]) -> bool:
    """Return True if role represents an administrative account."""
    return normalize_text(role or "") in ADMIN_ROLES


def is_valid_email(email: str) -> bool:
    """Validate basic email syntax."""
    return bool(email and len(email) <= 254 and EMAIL_RE.match(email.strip()))


def is_safe_identifier(value: str) -> bool:
    """Prevent path traversal and malformed IDs."""
    return bool(value and SAFE_ID_RE.match(value))


def hash_password(password: str) -> str:
    """Hash a plaintext password using PBKDF2-HMAC-SHA256 with a random 16-byte salt."""
    salt = secrets.token_bytes(16)
    dk = hashlib.pbkdf2_hmac(
        PBKDF2_ALGORITHM,
        password.encode("utf-8"),
        salt,
        PBKDF2_ITERATIONS,
    )
    return f"pbkdf2_{PBKDF2_ALGORITHM}${PBKDF2_ITERATIONS}${salt.hex()}${dk.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Verify a plaintext password against a stored PBKDF2 hash in constant time."""
    if not password or not stored_hash:
        return False
    parts = stored_hash.split("$")
    if len(parts) != 4 or not parts[0].startswith("pbkdf2_"):
        return False
    try:
        algo = parts[0].replace("pbkdf2_", "", 1)
        iterations = int(parts[1])
        salt = bytes.fromhex(parts[2])
        expected = bytes.fromhex(parts[3])
    except (ValueError, TypeError):
        return False

    derived = hashlib.pbkdf2_hmac(algo, password.encode("utf-8"), salt, iterations)
    return hmac.compare_digest(derived, expected)


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(data: str) -> bytes:
    padding = "=" * (-len(data) % 4)
    return base64.urlsafe_b64decode(data + padding)


_SECRET_LOCK = threading.Lock()
_CACHED_SECRET: Optional[str] = None


def get_jwt_secret(data_dir: Optional[str] = None) -> str:
    """
    Resolve the HMAC signing secret from JWT_SECRET env var, or generate and
    persist a local cryptographic secret in backend/data/.jwt_secret (0600).
    """
    global _CACHED_SECRET
    env_secret = os.getenv("JWT_SECRET")
    if env_secret and len(env_secret) >= 16:
        return env_secret

    with _SECRET_LOCK:
        if _CACHED_SECRET:
            return _CACHED_SECRET
        base_data = data_dir or os.path.join(os.path.dirname(__file__), "data")
        os.makedirs(base_data, exist_ok=True)
        secret_file = os.path.join(base_data, ".jwt_secret")
        if os.path.exists(secret_file):
            with open(secret_file, "r", encoding="utf-8") as f:
                secret = f.read().strip()
                if len(secret) >= 32:
                    _CACHED_SECRET = secret
                    return secret
        secret = secrets.token_urlsafe(48)
        with open(secret_file, "w", encoding="utf-8") as f:
            f.write(secret)
        try:
            os.chmod(secret_file, 0o600)
        except OSError:
            pass
        _CACHED_SECRET = secret
        return secret


def create_access_token(
    user_id: str,
    role: str,
    is_admin: bool = False,
    expires_seconds: int = 86_400,
    data_dir: Optional[str] = None,
) -> str:
    """Create a signed HS256 JWT access token."""
    now = int(time.time())
    header = {"alg": "HS256", "typ": "JWT"}
    payload = {
        "sub": user_id,
        "role": role,
        "is_admin": bool(is_admin),
        "iat": now,
        "exp": now + expires_seconds,
        "jti": secrets.token_hex(12),
    }
    signing_input = (
        f"{_b64url_encode(json.dumps(header, separators=(',', ':')).encode('utf-8'))}."
        f"{_b64url_encode(json.dumps(payload, separators=(',', ':')).encode('utf-8'))}"
    )
    secret = get_jwt_secret(data_dir).encode("utf-8")
    signature = hmac.new(secret, signing_input.encode("ascii"), hashlib.sha256).digest()
    return f"{signing_input}.{_b64url_encode(signature)}"


def decode_access_token(token: str, data_dir: Optional[str] = None) -> Dict[str, Any]:
    """Validate an HS256 JWT signature and expiration; return its payload."""
    if not token or token.count(".") != 2:
        raise ValueError("Format de jeton invalide")
    header_b64, payload_b64, sig_b64 = token.split(".")
    signing_input = f"{header_b64}.{payload_b64}"
    secret = get_jwt_secret(data_dir).encode("utf-8")
    expected_sig = hmac.new(secret, signing_input.encode("ascii"), hashlib.sha256).digest()
    try:
        provided_sig = _b64url_decode(sig_b64)
    except Exception as exc:
        raise ValueError("Signature de jeton malformée") from exc

    if not hmac.compare_digest(expected_sig, provided_sig):
        raise ValueError("Signature de jeton invalide")

    try:
        payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
    except Exception as exc:
        raise ValueError("Charge utile de jeton invalide") from exc

    exp = payload.get("exp")
    if not isinstance(exp, (int, float)) or time.time() > exp:
        raise ValueError("Session expirée")
    if not payload.get("sub"):
        raise ValueError("Jeton sans identifiant utilisateur")
    return payload


def hash_otp_code(email: str, purpose: str, code: str, data_dir: Optional[str] = None) -> str:
    """Hash an OTP verification code with HMAC-SHA256 before storing in DB."""
    secret = get_jwt_secret(data_dir).encode("utf-8")
    msg = f"{email.strip().lower()}:{purpose}:{code.strip()}".encode("utf-8")
    return hmac.new(secret, msg, hashlib.sha256).hexdigest()


def detect_image_format(raw_bytes: bytes) -> Optional[str]:
    """Identify image extension from magic bytes (returns 'jpg', 'png', 'webp', or None)."""
    if len(raw_bytes) < 12:
        return None
    if raw_bytes.startswith(b"\xff\xd8\xff"):
        return "jpg"
    if raw_bytes.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if raw_bytes[:4] == b"RIFF" and raw_bytes[8:12] == b"WEBP":
        return "webp"
    return None


def decode_and_validate_avatar_data_url(data_url: str) -> Tuple[bytes, str]:
    """Decode a data:image/...;base64,... string and verify image magic bytes and max size."""
    if not data_url.startswith("data:image/") or "," not in data_url:
        raise ValueError("Format d'image avatar invalide")
    header, encoded = data_url.split(",", 1)
    if ";base64" not in header.lower():
        raise ValueError("Encodage base64 requis pour l'avatar")
    # Quick rough size check before decoding
    if len(encoded) > int(MAX_AVATAR_BYTES * 1.45):
        raise ValueError("Image trop volumineuse (maximum 2 Mo)")
    try:
        raw = base64.b64decode(encoded, validate=True)
    except Exception as exc:
        raise ValueError("Données base64 invalides") from exc
    if len(raw) > MAX_AVATAR_BYTES:
        raise ValueError("Image trop volumineuse (maximum 2 Mo)")
    ext = detect_image_format(raw)
    if ext is None:
        raise ValueError("Format d'image non supporté (JPG, PNG ou WebP uniquement)")
    return raw, ext


def sanitize_label_folder(label: str) -> str:
    """Sanitize a classification label for safe directory naming."""
    cleaned = re.sub(r"[^A-Za-z0-9_-]+", "_", (label or "").strip()).strip("_")
    return cleaned[:64] or "unlabeled"


class SlidingWindowRateLimiter:
    """Thread-safe in-memory sliding-window rate limiter keyed by (ip, bucket)."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._events: Dict[Tuple[str, str], Deque[float]] = defaultdict(deque)
        self.enabled: bool = True

    def check(self, key_ip: str, bucket: str, max_requests: int, window_seconds: int) -> bool:
        """Record an event and return True if allowed, False if rate limit exceeded."""
        if not self.enabled:
            return True
        now = time.time()
        cutoff = now - window_seconds
        k = (key_ip or "unknown", bucket)
        with self._lock:
            q = self._events[k]
            while q and q[0] < cutoff:
                q.popleft()
            if len(q) >= max_requests:
                return False
            q.append(now)
            return True

    def reset(self) -> None:
        with self._lock:
            self._events.clear()


rate_limiter = SlidingWindowRateLimiter()
