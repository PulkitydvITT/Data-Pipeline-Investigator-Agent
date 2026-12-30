import json
import logging
from pathlib import Path
from typing import Optional
from backend.config import settings

logger = logging.getLogger(__name__)


class SchemaInspector:
    """OOP catalog schema comparator detecting column divergence and renames."""

    def __init__(self, schemas_dir: Optional[Path] = None):
        self.schemas_dir = schemas_dir or (settings.fixtures_dir / "schemas")

    def inspect_difference(self, dag_id: str, task_id: str) -> dict:
        if not self.schemas_dir.exists():
            return {"has_schema_info": False, "details": "No schema directory found"}

        for schema_file in self.schemas_dir.glob("*.json"):
            try:
                with open(schema_file, "r", encoding="utf-8") as f:
                    data = json.load(f)
                    if data.get("dag_id") == dag_id and data.get("task_id") == task_id:
                        return {
                            "has_schema_info": True,
                            "scenario": data.get("scenario"),
                            "source_schema": data.get("source_schema"),
                            "expected_schema": data.get("expected_schema") or data.get("target_schema"),
                            "difference": data.get("difference"),
                            "notes": data.get("notes"),
                        }
            except Exception as exc:
                logger.warning("Skipping unreadable schema file %s: %s", schema_file, exc)
                continue

        return {
            "has_schema_info": False,
            "details": f"No registered schema mismatch definition for task '{task_id}' in DAG '{dag_id}'.",
        }


_default_inspector = SchemaInspector()


def inspect_schema_difference(dag_id: str, task_id: str) -> dict:
    """Compares source vs expected schema for a pipeline task if schema definitions exist."""
    return _default_inspector.inspect_difference(dag_id, task_id)
