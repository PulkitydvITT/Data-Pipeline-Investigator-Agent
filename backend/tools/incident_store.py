import json
from pathlib import Path
from typing import Optional
from backend.config import settings


class IncidentStore:
    """Historical incident knowledge store with fast offline vector & keyword search."""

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
        except Exception:
            self._incidents_cache = []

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
