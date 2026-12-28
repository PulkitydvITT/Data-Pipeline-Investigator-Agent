import base64
import hashlib
import hmac
import json
import time
from typing import Any, Dict, Optional
import bcrypt


class PasswordHasher:
    """Encapsulates bcrypt password hashing and verification."""

    @staticmethod
    def hash_password(plain_password: str) -> str:
        salt = bcrypt.gensalt()
        hashed = bcrypt.hashpw(plain_password.encode("utf-8"), salt)
        return hashed.decode("utf-8")

    @staticmethod
    def verify_password(plain_password: str, hashed_password: str) -> bool:
        try:
            return bcrypt.checkpw(
                plain_password.encode("utf-8"),
                hashed_password.encode("utf-8"),
            )
        except Exception:
            return False


class TokenManager:
    """Encapsulates HS256 JWT token signing and verification without external servers."""

    def __init__(self, secret_key: str, default_ttl_seconds: int = 3600):
        self._secret_key = secret_key.encode("utf-8")
        self._default_ttl = default_ttl_seconds

    @staticmethod
    def _b64url_encode(data: bytes) -> str:
        return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")

    @staticmethod
    def _b64url_decode(data: str) -> bytes:
        padding = "=" * (-len(data) % 4)
        return base64.urlsafe_b64decode(data + padding)

    def create_access_token(
        self,
        subject: str,
        username: str,
        email: str,
        role: str,
        expires_in: Optional[int] = None,
    ) -> str:
        ttl = self._default_ttl if expires_in is None else expires_in
        now = int(time.time())
        header = {"alg": "HS256", "typ": "JWT"}
        payload = {
            "sub": subject,
            "username": username,
            "email": email,
            "role": role,
            "iat": now,
            "exp": now + ttl,
        }
        header_b64 = self._b64url_encode(json.dumps(header, separators=(",", ":")).encode("utf-8"))
        payload_b64 = self._b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
        signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
        sig = hmac.new(self._secret_key, signing_input, hashlib.sha256).digest()
        sig_b64 = self._b64url_encode(sig)
        return f"{header_b64}.{payload_b64}.{sig_b64}"

    def decode_access_token(self, token: str) -> Optional[Dict[str, Any]]:
        try:
            parts = token.split(".")
            if len(parts) != 3:
                return None
            header_b64, payload_b64, sig_b64 = parts
            signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
            expected_sig = hmac.new(self._secret_key, signing_input, hashlib.sha256).digest()
            actual_sig = self._b64url_decode(sig_b64)
            if not hmac.compare_digest(expected_sig, actual_sig):
                return None
            payload = json.loads(self._b64url_decode(payload_b64).decode("utf-8"))
            if int(payload.get("exp", 0)) < int(time.time()):
                return None
            return payload
        except Exception:
            return None

