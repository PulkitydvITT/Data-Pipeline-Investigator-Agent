import json
from pathlib import Path
from typing import Optional
from backend.config import settings


def inspect_schema_difference(dag_id: str, task_id: str) -> dict:
    """Compares source vs expected schema for a pipeline task if schema definitions exist."""
    schemas_dir = settings.fixtures_dir / "schemas"
    if not schemas_dir.exists():
        return {"has_schema_info": False, "details": "No schema directory found"}

    for schema_file in schemas_dir.glob("*.json"):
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
                        "notes": data.get("notes")
                    }
        except Exception:
            continue

    return {
        "has_schema_info": False,
        "details": f"No registered schema mismatch definition for task '{task_id}' in DAG '{dag_id}'."
    }

