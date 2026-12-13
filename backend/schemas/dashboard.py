from typing import Optional
from pydantic import BaseModel, Field
from .run import PipelineRun, FailureCategory


class CategoryMetric(BaseModel):
    category: FailureCategory
    label: str
    count: int
    percentage: float


class RecentInvestigationSummary(BaseModel):
    investigation_id: str
    run_id: str
    dag_id: str
    task_id: str
    failure_category: FailureCategory
    status: str
    created_at: str
    likely_root_cause: Optional[str] = None
    confidence: Optional[str] = None


class DashboardStats(BaseModel):
    environment: str = "SYNTHETIC / DEMO"
    total_pipelines: int
    total_runs: int
    failed_runs: int
    successful_runs: int
    failed_tasks: int
    investigated_incidents: int
    unresolved_incidents: int
    failure_distribution: list[CategoryMetric] = Field(default_factory=list)
    recent_runs: list[PipelineRun] = Field(default_factory=list)
    recent_investigations: list[RecentInvestigationSummary] = Field(default_factory=list)
