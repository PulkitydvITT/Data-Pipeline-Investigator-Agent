from enum import Enum
from typing import Optional
from pydantic import BaseModel, Field


class TaskStatus(str, Enum):
    SUCCESS = "success"
    FAILED = "failed"
    RUNNING = "running"
    UPSTREAM_FAILED = "upstream_failed"
    QUEUED = "queued"


class FailureCategory(str, Enum):
    MISSING_COLUMN = "missing_column"
    SCHEMA_MISMATCH = "schema_mismatch"
    API_TIMEOUT = "api_timeout"
    INVALID_DATA_TYPE = "invalid_data_type"
    DUPLICATE_RECORDS = "duplicate_records"
    UNKNOWN_FAILURE = "unknown_failure"


class TaskInstance(BaseModel):
    task_id: str
    dag_id: str
    run_id: str
    status: TaskStatus
    start_time: str
    end_time: Optional[str] = None
    duration_seconds: Optional[float] = None
    failure_category: Optional[FailureCategory] = None
    error_type: Optional[str] = None
    error_message: Optional[str] = None
    log_file: Optional[str] = None
    script_id: Optional[str] = None
    target_table: Optional[str] = None


class PipelineRun(BaseModel):
    run_id: str
    dag_id: str
    dag_name: str
    execution_date: str
    status: TaskStatus
    duration_seconds: Optional[float] = None
    tasks: list[TaskInstance] = Field(default_factory=list)
    has_failure: bool = False
    failure_category: Optional[FailureCategory] = None


class RunListResponse(BaseModel):
    total: int
    runs: list[PipelineRun]
