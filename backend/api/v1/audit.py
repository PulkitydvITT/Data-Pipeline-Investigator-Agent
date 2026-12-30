from typing import Optional
from fastapi import APIRouter, Depends, Query

from backend.auth.dependencies import get_current_user
from backend.auth.models import UserPublic, UserRole
from backend.security.audit_logger import audit_logger

router = APIRouter(tags=["Audit Logs"])


@router.get("/audit-logs")
def get_audit_logs(
    action: Optional[str] = Query(None, description="Optional action filter"),
    limit: int = Query(100, ge=1, le=500),
    current_user: UserPublic = Depends(get_current_user),
):
    """Return security and operational audit events (Engineers see own actions; Leads/Admins see all)."""
    actor_filter = current_user.username if current_user.role == UserRole.ENGINEER else None
    events = audit_logger.list_events(
        actor_filter=actor_filter,
        action_filter=action,
        limit=limit,
    )
    return {
        "total": len(events),
        "events": [e.model_dump() for e in events],
    }

