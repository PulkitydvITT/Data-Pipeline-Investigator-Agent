import json
from pathlib import Path
from typing import Optional
from backend.config import settings
from backend.schemas.run import PipelineRun, TaskInstance
from .base import AirflowAdapterBase, CodeRepoAdapterBase, IncidentKnowledgeAdapterBase


class SyntheticAirflowAdapter(AirflowAdapterBase):
    """Adapter reading synthetic Airflow data from local fixtures."""

    def __init__(self, fixtures_dir: Optional[Path] = None):
        self.fixtures_dir = fixtures_dir or settings.fixtures_dir
        self.runs_file = self.fixtures_dir / "airflow" / "runs.json"
        self.logs_dir = self.fixtures_dir / "logs"

    def _load_runs(self) -> list[PipelineRun]:
        if not self.runs_file.exists():
            return []
        with open(self.runs_file, "r", encoding="utf-8") as f:
            data = json.load(f)
        return [PipelineRun.model_validate(item) for item in data]

    def list_runs(
        self,
        status: Optional[str] = None,
        dag_id: Optional[str] = None,
        search: Optional[str] = None,
    ) -> list[PipelineRun]:
        runs = self._load_runs()

        if status:
            status_lower = status.lower()
            runs = [r for r in runs if r.status.value.lower() == status_lower]

        if dag_id:
            dag_lower = dag_id.lower()
            runs = [r for r in runs if dag_lower in r.dag_id.lower()]

        if search:
            q = search.lower()
            runs = [
                r for r in runs
                if q in r.dag_id.lower()
                or q in r.run_id.lower()
                or q in r.dag_name.lower()
            ]

        return runs

    def get_run(self, run_id: str) -> Optional[PipelineRun]:
        for r in self._load_runs():
            if r.run_id == run_id:
                return r
        return None

    def get_task(self, run_id: str, task_id: str) -> Optional[TaskInstance]:
        run = self.get_run(run_id)
        if not run:
            return None
        for t in run.tasks:
            if t.task_id == task_id:
                return t
        return None

    def get_task_logs(self, run_id: str, task_id: str) -> str:
        task = self.get_task(run_id, task_id)
        if not task:
            raise FileNotFoundError(f"Task '{task_id}' in run '{run_id}' not found.")

        log_file_name = task.log_file
        if not log_file_name:
            return "No log file specified for this task."

        # Safety check: enforce confinement inside self.logs_dir
        target_path = (self.logs_dir / log_file_name).resolve()
        if not str(target_path).startswith(str(self.logs_dir.resolve())):
            raise PermissionError("Access outside fixtures directory is strictly prohibited.")

        if not target_path.exists():
            return f"Log file '{log_file_name}' does not exist on disk."

        with open(target_path, "r", encoding="utf-8") as f:
            return f.read()


class SyntheticCodeRepoAdapter(CodeRepoAdapterBase):
    """Adapter reading synthetic pipeline Python source code from fixtures/source_code/."""

    def __init__(self, fixtures_dir: Optional[Path] = None):
        self.fixtures_dir = fixtures_dir or settings.fixtures_dir
        self.code_dir = self.fixtures_dir / "source_code"

    def get_source_code(self, script_id: str) -> str:
        # Prevent path traversal
        clean_name = Path(script_id).name
        target_path = (self.code_dir / clean_name).resolve()
        if not str(target_path).startswith(str(self.code_dir.resolve())):
            raise PermissionError("Access outside source code directory is prohibited.")

        if not target_path.exists():
            raise FileNotFoundError(f"Source script '{clean_name}' not found.")

        with open(target_path, "r", encoding="utf-8") as f:
            return f.read()


class SyntheticIncidentKnowledgeAdapter(IncidentKnowledgeAdapterBase):
    """Adapter reading historical incidents from fixtures/incidents/."""

    def __init__(self, fixtures_dir: Optional[Path] = None):
        self.fixtures_dir = fixtures_dir or settings.fixtures_dir
        self.incidents_file = self.fixtures_dir / "incidents" / "historical_incidents.json"

    def search_incidents(self, query: str) -> list[dict]:
        if not self.incidents_file.exists():
            return []
        with open(self.incidents_file, "r", encoding="utf-8") as f:
            data = json.load(f)

        q = query.lower()
        matches = []
        for inc in data:
            if (
                q in inc.get("dag_id", "").lower()
                or q in inc.get("failure_category", "").lower()
                or q in inc.get("summary", "").lower()
            ):
                matches.append(inc)
        return matches
