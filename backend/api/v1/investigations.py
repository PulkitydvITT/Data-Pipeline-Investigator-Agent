import json
import logging
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List
from fastapi import APIRouter, Depends, HTTPException

from backend.adapters.synthetic_airflow import SyntheticAirflowAdapter
from backend.agent.graph import investigation_agent
from backend.auth.dependencies import get_current_user, require_roles
from backend.auth.models import UserPublic, UserRole
from backend.config import settings
from backend.schemas.report import (
    CommentCreateRequest,
    CommentRecord,
    InvestigationCreateRequest,
    LifecycleStatusUpdateRequest,
    RemediationApprovalStatus,
    RemediationDecisionRequest,
)
from backend.security.audit_logger import audit_logger

logger = logging.getLogger(__name__)

router = APIRouter(tags=["Investigations"])
airflow_adapter = SyntheticAirflowAdapter()

HISTORY_FILE = settings.base_dir / "data" / "investigations_history.json"
REPORTS_DIR = settings.base_dir / "data" / "reports"
REPORTS_CACHE: dict[str, dict] = {}


def _load_history() -> List[dict]:
    if not HISTORY_FILE.exists():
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
                "remediation_approved_by": "lead_engineer",
                "remediation_approved_at": "2026-10-25T01:30:00Z",
                "lifecycle_status": "resolved",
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
                "remediation_approved_at": None,
                "lifecycle_status": "investigated",
            },
        ]
    try:
        with open(HISTORY_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception as exc:
        logger.warning("Failed to load investigation history %s: %s", HISTORY_FILE, exc)
        return []


def _save_history(records: List[dict]) -> None:
    HISTORY_FILE.parent.mkdir(parents=True, exist_ok=True)
    with open(HISTORY_FILE, "w", encoding="utf-8") as f:
        json.dump(records, f, indent=2)


def _update_history_entry(inv_id: str, updates: Dict[str, Any]) -> bool:
    """Applies field updates to an existing investigation summary record."""
    history = _load_history()
    for item in history:
        if item.get("investigation_id") == inv_id:
            item.update(updates)
            _save_history(history)
            return True
    return False


def _save_full_report(inv_id: str, report: dict) -> None:
    REPORTS_CACHE[inv_id] = report
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    report_path = REPORTS_DIR / f"{inv_id}.json"
    with open(report_path, "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2)


def _load_full_report(inv_id: str) -> dict | None:
    if inv_id in REPORTS_CACHE:
        return REPORTS_CACHE[inv_id]
    report_path = REPORTS_DIR / f"{inv_id}.json"
    if report_path.exists():
        try:
            with open(report_path, "r", encoding="utf-8") as f:
                loaded = json.load(f)
                REPORTS_CACHE[inv_id] = loaded
                return loaded
        except Exception as exc:
            logger.warning("Failed to load full report %s: %s", report_path, exc)
            return None
    return None


@router.post("/investigations")
def start_investigation(
    request: InvestigationCreateRequest,
    current_user: UserPublic = Depends(get_current_user),
):
    """Trigger the Multi-Agent LangGraph investigation workflow for a failed run & task."""
    task = airflow_adapter.get_task(request.run_id, request.task_id)
    if not task:
        raise HTTPException(
            status_code=404,
            detail=f"Task '{request.task_id}' for run '{request.run_id}' not found.",
        )

    inv_num = len(_load_history()) + 1
    today_str = datetime.now(timezone.utc).strftime("%Y%m%d")
    inv_id = f"INV-{today_str}-{inv_num:02d}"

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

    final_state = investigation_agent.invoke(
        initial_state,
        config={"configurable": {"thread_id": inv_id}},
    )
    report = final_state.get("final_report")
    if not report:
        raise HTTPException(status_code=500, detail="LangGraph agent failed to produce a report.")

    _save_full_report(inv_id, report)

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
        "remediation_approved_at": report.get("remediation_approved_at"),
        "lifecycle_status": report.get("lifecycle_status", "investigated"),
    }
    history.insert(0, summary_entry)
    _save_history(history)

    audit_logger.log_event(
        actor=current_user.username,
        role=current_user.role.value,
        action="INVESTIGATION_STARTED",
        target=inv_id,
        details=f"Investigated {task.dag_id}/{request.task_id} (confidence: {report.get('root_cause_confidence')}).",
    )

    return {
        "investigation_id": inv_id,
        "status": "completed",
        "report": report,
    }


@router.post("/investigations/{investigation_id}/remediation")
def decide_remediation(
    investigation_id: str,
    request: RemediationDecisionRequest,
    current_user: UserPublic = Depends(require_roles(UserRole.LEAD, UserRole.ADMIN)),
):
    """Human-in-the-Loop Operational Sign-Off (Lead Engineer or Admin only)."""
    now_iso = datetime.now(timezone.utc).isoformat()
    reviewer = request.reviewer_name or current_user.username

    report = _load_full_report(investigation_id)
    if report:
        report["remediation_approval_status"] = request.decision.value
        report["remediation_approved_by"] = reviewer
        report["remediation_approved_at"] = now_iso
        report["remediation_notes"] = request.notes
        _save_full_report(investigation_id, report)

    _update_history_entry(
        investigation_id,
        {
            "remediation_approval_status": request.decision.value,
            "remediation_approved_by": reviewer,
            "remediation_approved_at": now_iso,
        },
    )

    action_name = (
        "REMEDIATION_APPROVED"
        if request.decision == RemediationApprovalStatus.APPROVED
        else "REMEDIATION_REJECTED"
    )
    audit_logger.log_event(
        actor=current_user.username,
        role=current_user.role.value,
        action=action_name,
        target=investigation_id,
        details=request.notes,
    )

    return {
        "investigation_id": investigation_id,
        "status": "updated",
        "remediation_approval_status": request.decision.value,
        "remediation_approved_by": reviewer,
        "remediation_approved_at": now_iso,
        "report": report,
    }


@router.post("/investigations/{investigation_id}/comments")
def add_investigation_comment(
    investigation_id: str,
    request: CommentCreateRequest,
    current_user: UserPublic = Depends(get_current_user),
):
    """Add an engineering triage note or collaboration comment to an investigation."""
    comment = CommentRecord(
        comment_id=f"CMT-{uuid.uuid4().hex[:6].upper()}",
        author=current_user.username,
        role=current_user.role.value,
        comment=request.comment.strip(),
        created_at=datetime.now(timezone.utc).isoformat(),
    )

    report = _load_full_report(investigation_id)
    if report:
        comments = list(report.get("comments", []))
        comments.append(comment.model_dump())
        report["comments"] = comments
        _save_full_report(investigation_id, report)
    else:
        found = any(i.get("investigation_id") == investigation_id for i in _load_history())
        if not found:
            raise HTTPException(status_code=404, detail=f"Investigation '{investigation_id}' not found.")

    audit_logger.log_event(
        actor=current_user.username,
        role=current_user.role.value,
        action="COMMENT_ADDED",
        target=investigation_id,
        details=request.comment[:120],
    )
    return comment.model_dump()


@router.patch("/investigations/{investigation_id}/status")
def update_incident_lifecycle_status(
    investigation_id: str,
    request: LifecycleStatusUpdateRequest,
    current_user: UserPublic = Depends(require_roles(UserRole.LEAD, UserRole.ADMIN)),
):
    """Update incident lifecycle status (OPEN, INVESTIGATED, RESOLVED, ESCALATED) (Lead or Admin only)."""
    report = _load_full_report(investigation_id)
    if report:
        report["lifecycle_status"] = request.lifecycle_status.value
        _save_full_report(investigation_id, report)

    found = _update_history_entry(
        investigation_id,
        {"lifecycle_status": request.lifecycle_status.value},
    )
    if not found and not report:
        raise HTTPException(status_code=404, detail=f"Investigation '{investigation_id}' not found.")

    audit_logger.log_event(
        actor=current_user.username,
        role=current_user.role.value,
        action="INCIDENT_STATUS_UPDATED",
        target=investigation_id,
        details=f"Lifecycle updated to '{request.lifecycle_status.value}'. {request.notes or ''}".strip(),
    )
    return {
        "investigation_id": investigation_id,
        "lifecycle_status": request.lifecycle_status.value,
        "status": "updated",
    }


@router.get("/investigations/{investigation_id}")
def get_investigation_report(
    investigation_id: str,
    current_user: UserPublic = Depends(get_current_user),
):
    """Retrieve full investigation report by ID."""
    full = _load_full_report(investigation_id)
    if full:
        return full

    for entry in _load_history():
        if entry.get("investigation_id") == investigation_id:
            return entry

    raise HTTPException(status_code=404, detail=f"Investigation '{investigation_id}' not found.")


@router.get("/investigations")
def list_investigations(current_user: UserPublic = Depends(get_current_user)):
    """List all previous investigations from persistent history."""
    return _load_history()
