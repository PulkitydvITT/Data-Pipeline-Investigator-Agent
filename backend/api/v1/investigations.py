import json
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Optional
from fastapi import APIRouter, HTTPException
from backend.config import settings
from backend.schemas.report import (
    InvestigationReport,
    InvestigationCreateRequest,
    InvestigationStatus,
    RemediationDecisionRequest,
    RemediationApprovalStatus,
)
from backend.agent.graph import investigation_agent
from backend.adapters.synthetic_airflow import SyntheticAirflowAdapter

router = APIRouter(tags=["Investigations"])
airflow_adapter = SyntheticAirflowAdapter()

# Local persistence directory for investigation history
HISTORY_FILE = settings.base_dir / "data" / "investigations_history.json"


def _load_history() -> List[dict]:
    if not HISTORY_FILE.exists():
        # Prepopulate with the 2 initial historical investigations if fresh
        return [
            {
                "investigation_id": "INV-20261025-01",
                "run_id": "run_cust_20261025_0100",
                "dag_id": "customer_analytics_daily",
                "task_id": "transform_customer_metrics",
                "status": "completed",
                "created_at": "2026-10-25T01:10:00Z",
                "likely_root_cause": "Column 'customer_id' renamed to 'cust_uuid' in upstream staging table.",
                "root_cause_confidence": "high",
                "concise_summary": "Task failed due to KeyError: 'customer_id' during aggregation.",
                "remediation_approval_status": "approved",
                "remediation_approved_by": "Data Platform Lead",
                "remediation_approved_at": "2026-10-25T01:30:00Z"
            },
            {
                "investigation_id": "INV-20261025-02",
                "run_id": "run_ord_20261025_0200",
                "dag_id": "orders_warehouse_sync",
                "task_id": "load_fact_orders",
                "status": "completed",
                "created_at": "2026-10-25T02:15:00Z",
                "likely_root_cause": "Target table expects 12 columns, source provides 11 (missing 'tax_amount').",
                "root_cause_confidence": "high",
                "concise_summary": "Schema mismatch between CDC source and warehouse fact orders table.",
                "remediation_approval_status": "pending",
                "remediation_approved_by": None,
                "remediation_approved_at": None
            }
        ]
    try:
        with open(HISTORY_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return []


def _save_history(records: List[dict]):
    HISTORY_FILE.parent.mkdir(parents=True, exist_ok=True)
    with open(HISTORY_FILE, "w", encoding="utf-8") as f:
        json.dump(records, f, indent=2)


# In-memory storage for active/completed full reports
REPORTS_CACHE: dict[str, dict] = {}


@router.post("/investigations")
def start_investigation(request: InvestigationCreateRequest):
    """Trigger the Multi-Agent LangGraph investigation workflow for a failed run & task."""
    task = airflow_adapter.get_task(request.run_id, request.task_id)
    if not task:
        raise HTTPException(
            status_code=404,
            detail=f"Task '{request.task_id}' for run '{request.run_id}' not found."
        )

    # Generate sequential or UUID investigation ID
    inv_num = len(_load_history()) + 1
    today_str = datetime.now(timezone.utc).strftime("%Y%m%d")
    inv_id = f"INV-{today_str}-{inv_num:02d}"

    # Initialize Multi-Agent LangGraph State
    initial_state = {
        "investigation_id": inv_id,
        "run_id": request.run_id,
        "task_id": request.task_id,
        "dag_id": task.dag_id,
        "logs": "",
        "source_script_id": task.script_id,
        "source_code": None,
        "parsed_error": {},
        "schema_diff": {},
        "similar_incidents": [],
        "evidence_items": [],
        "findings": [],
        "agent_traces": [],
        "active_agent": "TriageAgent",
        "critic_verdict": None,
        "critic_critique": None,
        "remediation_approval_status": "pending",
        "remediation_approved_by": None,
        "remediation_approved_at": None,
        "remediation_notes": None,
        "iteration_count": 0,
        "max_iterations": 3,
        "current_action": "started",
        "is_complete": False,
        "final_report": None,
    }

    # Run Multi-Agent LangGraph workflow (with session checkpointing)
    final_state = investigation_agent.invoke(
        initial_state,
        config={"configurable": {"thread_id": inv_id}}
    )
    report = final_state.get("final_report")

    if not report:
        raise HTTPException(status_code=500, detail="LangGraph agent failed to produce a report.")

    # Cache report in memory
    REPORTS_CACHE[inv_id] = report

    # Persist in history
    history = _load_history()
    summary_entry = {
        "investigation_id": inv_id,
        "run_id": request.run_id,
        "dag_id": task.dag_id,
        "task_id": request.task_id,
        "status": report.get("status", "completed"),
        "created_at": report.get("created_at", datetime.now(timezone.utc).isoformat()),
        "likely_root_cause": report.get("likely_root_cause"),
        "root_cause_confidence": report.get("root_cause_confidence"),
        "concise_summary": report.get("concise_summary"),
        "remediation_approval_status": report.get("remediation_approval_status", "pending"),
        "remediation_approved_by": report.get("remediation_approved_by"),
        "remediation_approved_at": report.get("remediation_approved_at")
    }
    history.insert(0, summary_entry)
    _save_history(history)

    return {
        "investigation_id": inv_id,
        "status": "completed",
        "report": report
    }


@router.post("/investigations/{investigation_id}/remediation")
def decide_remediation(investigation_id: str, request: RemediationDecisionRequest):
    """Human-in-the-Loop Operational Sign-Off (Week 11): Approve or reject remediation plan."""
    now_iso = datetime.now(timezone.utc).isoformat()

    # Update in memory cache
    report = REPORTS_CACHE.get(investigation_id)
    if report:
        report["remediation_approval_status"] = request.decision.value
        report["remediation_approved_by"] = request.reviewer_name
        report["remediation_approved_at"] = now_iso
        report["remediation_notes"] = request.notes

    # Update in persistent history
    history = _load_history()
    updated = False
    for item in history:
        if item.get("investigation_id") == investigation_id:
            item["remediation_approval_status"] = request.decision.value
            item["remediation_approved_by"] = request.reviewer_name
            item["remediation_approved_at"] = now_iso
            updated = True
            break
    if updated:
        _save_history(history)

    return {
        "investigation_id": investigation_id,
        "status": "updated",
        "remediation_approval_status": request.decision.value,
        "remediation_approved_by": request.reviewer_name,
        "remediation_approved_at": now_iso,
        "report": report
    }


@router.get("/investigations/{investigation_id}")
def get_investigation_report(investigation_id: str):
    """Retrieve full investigation report by ID."""
    if investigation_id in REPORTS_CACHE:
        return REPORTS_CACHE[investigation_id]

    # If not in cache, check history
    for entry in _load_history():
        if entry.get("investigation_id") == investigation_id:
            return entry

    raise HTTPException(status_code=404, detail=f"Investigation '{investigation_id}' not found.")


@router.get("/investigations")
def list_investigations():
    """List all previous investigations from persistent history."""
    return _load_history()
