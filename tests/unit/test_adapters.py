import pytest
from pathlib import Path
from backend.adapters.synthetic_airflow import (
    SyntheticAirflowAdapter,
    SyntheticCodeRepoAdapter,
    SyntheticIncidentKnowledgeAdapter,
)
from backend.schemas.run import TaskStatus, FailureCategory


def test_list_runs():
    adapter = SyntheticAirflowAdapter()
    runs = adapter.list_runs()
    assert len(runs) >= 8
    failed_runs = [r for r in runs if r.status == TaskStatus.FAILED]
    assert len(failed_runs) == 6  # All 6 failure scenarios


def test_get_run_and_tasks():
    adapter = SyntheticAirflowAdapter()
    run = adapter.get_run("run_cust_20261025_0100")
    assert run is not None
    assert run.dag_id == "customer_analytics_daily"
    assert len(run.tasks) == 2
    failed_task = [t for t in run.tasks if t.status == TaskStatus.FAILED][0]
    assert failed_task.failure_category == FailureCategory.MISSING_COLUMN


def test_get_task_logs():
    adapter = SyntheticAirflowAdapter()
    logs = adapter.get_task_logs("run_cust_20261025_0100", "transform_customer_metrics")
    assert "KeyError: 'customer_id'" in logs
    assert "cust_uuid" in logs


def test_get_source_code():
    adapter = SyntheticCodeRepoAdapter()
    code = adapter.get_source_code("transform_customers.py")
    assert "def transform_customer_metrics" in code


def test_search_incidents():
    adapter = SyntheticIncidentKnowledgeAdapter()
    results = adapter.search_incidents("customer_analytics_daily")
    assert len(results) >= 1
    assert "customer_id" in results[0]["summary"]
