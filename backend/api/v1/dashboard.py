from collections import Counter
from fastapi import APIRouter
from backend.adapters.synthetic_airflow import SyntheticAirflowAdapter
from backend.schemas.dashboard import DashboardStats, CategoryMetric, RecentInvestigationSummary
from backend.schemas.run import TaskStatus, FailureCategory
from backend.api.v1.investigations import _load_history

router = APIRouter(tags=["Dashboard"])
adapter = SyntheticAirflowAdapter()


CATEGORY_LABELS = {
    FailureCategory.MISSING_COLUMN: "Missing Column / Schema Evolution",
    FailureCategory.SCHEMA_MISMATCH: "Schema / Column Count Mismatch",
    FailureCategory.API_TIMEOUT: "Upstream Partner API Timeout",
    FailureCategory.INVALID_DATA_TYPE: "Invalid Data Type / Conversion",
    FailureCategory.DUPLICATE_RECORDS: "Duplicate Records / Key Violation",
    FailureCategory.UNKNOWN_FAILURE: "Unknown / Abrupt Worker Termination",
}


@router.get("/dashboard", response_model=DashboardStats)
def get_dashboard_metrics():
    runs = adapter.list_runs()

    # Distinct pipelines
    dag_ids = {r.dag_id for r in runs}
    total_pipelines = len(dag_ids)
    total_runs = len(runs)

    failed_runs = [r for r in runs if r.status == TaskStatus.FAILED]
    successful_runs = [r for r in runs if r.status == TaskStatus.SUCCESS]

    # Distinct task counting
    all_tasks = [t for r in runs for t in r.tasks]
    failed_tasks = [t for t in all_tasks if t.status == TaskStatus.FAILED]

    # Category distribution
    categories = [r.failure_category for r in failed_runs if r.failure_category]
    category_counts = Counter(categories)

    distribution: list[CategoryMetric] = []
    total_failed_count = len(failed_runs) or 1
    for cat, count in category_counts.items():
        distribution.append(
            CategoryMetric(
                category=cat,
                label=CATEGORY_LABELS.get(cat, cat.value),
                count=count,
                percentage=round((count / total_failed_count) * 100, 1),
            )
        )

    # Load actual dynamic investigations history, deduplicated by DAG/run
    history_records = _load_history()
    recent_investigations = []
    seen_dag_runs = set()

    for item in history_records:
        dag_run_key = (item.get("dag_id"), item.get("run_id"))
        if dag_run_key in seen_dag_runs:
            continue
        seen_dag_runs.add(dag_run_key)

        # Map failure category safely
        cat = None
        for run in runs:
            if run.run_id == item.get("run_id"):
                cat = run.failure_category
                break

        recent_investigations.append(
            RecentInvestigationSummary(
                investigation_id=item.get("investigation_id", "INV-UNKNOWN"),
                run_id=item.get("run_id", ""),
                dag_id=item.get("dag_id", ""),
                task_id=item.get("task_id", ""),
                failure_category=cat or FailureCategory.MISSING_COLUMN,
                status=item.get("status", "completed"),
                created_at=item.get("created_at", ""),
                likely_root_cause=item.get("likely_root_cause") or item.get("concise_summary") or "",
                confidence=item.get("root_cause_confidence") or "high",
            )
        )
        if len(recent_investigations) >= 6:
            break

    # Distinct DAG runs that have already been investigated
    investigated_run_ids = {item.get("run_id") for item in history_records if item.get("run_id")}
    total_investigated_count = len(investigated_run_ids)
    unresolved_count = max(0, len(failed_runs) - total_investigated_count)

    return DashboardStats(
        environment="SYNTHETIC / DEMO DATA",
        total_pipelines=total_pipelines,
        total_runs=total_runs,
        failed_runs=len(failed_runs),
        successful_runs=len(successful_runs),
        failed_tasks=len(failed_tasks),
        investigated_incidents=total_investigated_count,
        unresolved_incidents=unresolved_count,
        failure_distribution=distribution,
        recent_runs=runs[:5],
        recent_investigations=recent_investigations,
    )
