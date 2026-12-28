import json
import logging
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Optional
from pydantic import BaseModel

from backend.config import settings

logger = logging.getLogger(__name__)


class AuditLogEntry(BaseModel):
    """Structured immutable security and operational audit record."""

    event_id: str
    timestamp: str
    actor: str
    role: str
    action: str
    target: Optional[str] = None
    details: Optional[str] = None


class AuditLogger:
    """Encapsulates persistent operational & security audit logging."""

    def __init__(self, audit_file: Optional[Path] = None):
        self.audit_file = audit_file or (settings.data_dir / "audit_logs.json")

    def _load_events(self) -> List[dict]:
        if not self.audit_file.exists():
            return []
        try:
            with open(self.audit_file, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception as exc:
            logger.warning("Failed to load audit log %s: %s", self.audit_file, exc)
            return []

    def _save_events(self, events: List[dict]) -> None:
        self.audit_file.parent.mkdir(parents=True, exist_ok=True)
        with open(self.audit_file, "w", encoding="utf-8") as f:
            json.dump(events, f, indent=2)

    def log_event(
        self,
        actor: str,
        role: str,
        action: str,
        target: Optional[str] = None,
        details: Optional[str] = None,
    ) -> AuditLogEntry:
        entry = AuditLogEntry(
            event_id=f"AUD-{uuid.uuid4().hex[:6].upper()}",
            timestamp=datetime.now(timezone.utc).isoformat(),
            actor=actor,
            role=role,
            action=action,
            target=target,
            details=details,
        )
        events = self._load_events()
        events.insert(0, entry.model_dump())
        # Keep most recent 500 entries so local ledger stays fast
        self._save_events(events[:500])
        return entry

    def list_events(
        self,
        actor_filter: Optional[str] = None,
        action_filter: Optional[str] = None,
        limit: int = 100,
    ) -> List[AuditLogEntry]:
        raw = self._load_events()
        results: List[AuditLogEntry] = []
        for item in raw:
            if actor_filter and item.get("actor") != actor_filter:
                continue
            if action_filter and item.get("action") != action_filter:
                continue
            results.append(AuditLogEntry.model_validate(item))
            if len(results) >= limit:
                break
        return results


audit_logger = AuditLogger()

