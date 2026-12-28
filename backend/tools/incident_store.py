import json
import logging
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional
from backend.config import settings

logger = logging.getLogger(__name__)


class IncidentStore:
    """Historical incident knowledge store with offline search and runbook promotion."""

    def __init__(self, fixtures_dir: Optional[Path] = None):
        self.fixtures_dir = fixtures_dir or settings.fixtures_dir
        self.incidents_file = self.fixtures_dir / "incidents" / "historical_incidents.json"
        self._incidents_cache: list[dict] = []
        self._init_store()

    def _init_store(self):
        if not self.incidents_file.exists():
            return
        try:
            with open(self.incidents_file, "r", encoding="utf-8") as f:
                self._incidents_cache = json.load(f)
        except Exception as exc:
            logger.warning("Failed to load incidents from %s: %s", self.incidents_file, exc)
            self._incidents_cache = []

    def list_incidents(self) -> list[dict]:
        self._init_store()
        return list(self._incidents_cache)

    def add_incident(
        self,
        dag_id: str,
        failure_category: str,
        summary: str,
        resolution: str,
        promoted_by: Optional[str] = None,
    ) -> dict:
        self._init_store()
        new_entry = {
            "incident_id": f"INC-{datetime.now(timezone.utc).strftime('%Y')}-{uuid.uuid4().hex[:4].upper()}",
            "dag_id": dag_id,
            "failure_category": failure_category,
            "summary": summary,
            "resolution": resolution,
            "resolved_at": datetime.now(timezone.utc).isoformat(),
        }
        if promoted_by:
            new_entry["promoted_by"] = promoted_by

        self._incidents_cache.insert(0, new_entry)
        self.incidents_file.parent.mkdir(parents=True, exist_ok=True)
        with open(self.incidents_file, "w", encoding="utf-8") as f:
            json.dump(self._incidents_cache, f, indent=2)
        return new_entry

    def search_similar_incidents(self, query: str, top_k: int = 2) -> list[dict]:
        """Search historical incidents for relevant precedents and resolutions (offline safe)."""
        if not self._incidents_cache:
            self._init_store()

        if not self._incidents_cache:
            return []

        q_words = set(query.lower().replace(":", " ").replace("-", " ").split())
        scored: list[tuple[int, dict]] = []

        for inc in self._incidents_cache:
            text = f"{inc.get('dag_id', '')} {inc.get('failure_category', '')} {inc.get('summary', '')} {inc.get('resolution', '')}".lower()
            inc_words = set(text.replace(":", " ").replace("-", " ").split())
            score = len(q_words.intersection(inc_words))
            if score > 0:
                scored.append((score, inc))

        scored.sort(key=lambda x: x[0], reverse=True)
        return [item[1] for item in scored[:top_k]]
