from fastapi import APIRouter, Depends, status

from backend.auth.dependencies import get_current_user, require_roles
from backend.auth.models import UserPublic, UserRole
from backend.schemas.report import RunbookCreateRequest
from backend.security.audit_logger import audit_logger
from backend.tools.incident_store import IncidentStore

router = APIRouter(tags=["Runbooks"])
incident_store = IncidentStore()


@router.get("/runbooks")
def list_runbooks(current_user: UserPublic = Depends(get_current_user)):
    """List historical incident runbook entries."""
    items = incident_store.list_incidents()
    return {"total": len(items), "runbooks": items}


@router.post("/runbooks", status_code=status.HTTP_201_CREATED)
def promote_to_runbook(
    request: RunbookCreateRequest,
    current_user: UserPublic = Depends(require_roles(UserRole.LEAD, UserRole.ADMIN)),
):
    """Save a verified incident fix into Historical Runbooks (Lead Engineer or Admin only)."""
    entry = incident_store.add_incident(
        dag_id=request.dag_id,
        failure_category=request.failure_category,
        summary=request.summary,
        resolution=request.resolution,
        promoted_by=current_user.username,
    )
    audit_logger.log_event(
        actor=current_user.username,
        role=current_user.role.value,
        action="RUNBOOK_SAVED",
        target=entry["incident_id"],
        details=f"Saved fix for DAG '{request.dag_id}' into historical runbooks.",
    )
    return {
        "message": "Saved to historical runbooks",
        "runbook": entry,
    }

