from abc import ABC, abstractmethod
from typing import Optional
from backend.schemas.run import PipelineRun, TaskInstance


class AirflowAdapterBase(ABC):
    """Abstract base class for Airflow integration (Synthetic now, Real REST API later)."""

    @abstractmethod
    def list_runs(
        self,
        status: Optional[str] = None,
        dag_id: Optional[str] = None,
        search: Optional[str] = None,
    ) -> list[PipelineRun]:
        pass

    @abstractmethod
    def get_run(self, run_id: str) -> Optional[PipelineRun]:
        pass

    @abstractmethod
    def get_task(self, run_id: str, task_id: str) -> Optional[TaskInstance]:
        pass

    @abstractmethod
    def get_task_logs(self, run_id: str, task_id: str) -> str:
        pass


class CodeRepoAdapterBase(ABC):
    """Abstract base class for code repository integration (Synthetic now, GitHub API later)."""

    @abstractmethod
    def get_source_code(self, script_id: str) -> str:
        pass


class IncidentKnowledgeAdapterBase(ABC):
    """Abstract base class for incident history & runbooks."""

    @abstractmethod
    def search_incidents(self, query: str) -> list[dict]:
        pass
