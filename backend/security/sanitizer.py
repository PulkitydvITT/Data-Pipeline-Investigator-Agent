import re
from typing import Tuple


class LogSanitizer:
    """Masks sensitive credentials, passwords, API keys, and emails inside logs before LLM calls."""

    _EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
    _BEARER_RE = re.compile(r"(Bearer\s+)[A-Za-z0-9\-._~+/]+=*", re.IGNORECASE)
    _PASSWORD_KV_RE = re.compile(
        r"((?:password|passwd|pwd|api_key|apikey|secret|token)\s*[:=]\s*)(['\"]?)([^\s'\",;]+)\2",
        re.IGNORECASE,
    )
    _URI_CREDS_RE = re.compile(r"(://[^:\s/]+:)([^@\s/]+)(@)")

    def sanitize(self, text: str) -> Tuple[str, int]:
        """Returns sanitized text and count of redactions applied."""
        if not text:
            return text, 0

        redactions = 0

        def _count_sub(pattern: re.Pattern, repl: str, source: str) -> str:
            nonlocal redactions
            updated, count = pattern.subn(repl, source)
            redactions += count
            return updated

        cleaned = _count_sub(self._URI_CREDS_RE, r"\1[REDACTED_SECRET]\3", text)
        cleaned = _count_sub(self._BEARER_RE, r"\1[REDACTED_TOKEN]", cleaned)
        cleaned = _count_sub(self._PASSWORD_KV_RE, r"\1\2[REDACTED_SECRET]\2", cleaned)
        cleaned = _count_sub(self._EMAIL_RE, "[REDACTED_EMAIL]", cleaned)
        return cleaned, redactions


log_sanitizer = LogSanitizer()

