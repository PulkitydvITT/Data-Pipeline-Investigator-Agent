from typing import Optional
from fastapi import APIRouter, HTTPException, Query
from backend.adapters.synthetic_airflow import SyntheticAirflowAdapter, SyntheticCodeRepoAdapter
from backend.schemas.run import PipelineRun, TaskInstance, RunListResponse

router = APIRouter(tags=["Pipeline Runs"])
airflow_adapter = SyntheticAirflowAdapter()
code_adapter = SyntheticCodeRepoAdapter()


@router.get("/runs", response_model=RunListResponse)
def list_runs(
    status: Optional[str] = Query(None, description="Filter by status (failed, success, running)"),
    dag_id: Optional[str] = Query(None, description="Filter by DAG identifier"),
    search: Optional[str] = Query(None, description="Free text search query"),
):
    runs = airflow_adapter.list_runs(status=status, dag_id=dag_id, search=search)
    return RunListResponse(total=len(runs), runs=runs)


@router.get("/runs/{run_id}", response_model=PipelineRun)
def get_run(run_id: str):
    run = airflow_adapter.get_run(run_id)
    if not run:
        raise HTTPException(status_code=404, detail=f"Pipeline run '{run_id}' not found.")
    return run


@router.get("/runs/{run_id}/tasks/{task_id}", response_model=TaskInstance)
def get_task(run_id: str, task_id: str):
    task = airflow_adapter.get_task(run_id, task_id)
    if not task:
        raise HTTPException(
            status_code=404,
            detail=f"Task '{task_id}' in run '{run_id}' not found.",
        )
    return task


@router.get("/runs/{run_id}/tasks/{task_id}/logs")
def get_task_logs(run_id: str, task_id: str):
    try:
        logs = airflow_adapter.get_task_logs(run_id, task_id)
        return {
            "run_id": run_id,
            "task_id": task_id,
            "log_content": logs,
        }
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except PermissionError as e:
        raise HTTPException(status_code=403, detail=str(e))


@router.get("/source/{script_id}")
def get_source_code(script_id: str):
    try:
        content = code_adapter.get_source_code(script_id)
        return {
            "script_id": script_id,
            "source_code": content,
            "language": "python",
        }
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except PermissionError as e:
        raise HTTPException(status_code=403, detail=str(e))
