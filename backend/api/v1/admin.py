from typing import List
from fastapi import APIRouter, Depends

from backend.auth.dependencies import require_roles
from backend.auth.models import (
    AdminConfigUpdateRequest,
    RoleUpdateRequest,
    UserPublic,
    UserRole,
    UserStatusUpdateRequest,
)
from backend.auth.service import auth_service
from backend.config import settings
from backend.security.audit_logger import audit_logger

router = APIRouter(prefix="/admin", tags=["Administration"])


@router.get("/users", response_model=List[UserPublic])
def list_all_users(current_user: UserPublic = Depends(require_roles(UserRole.ADMIN))):
    """List all user accounts (Administrator only)."""
    return auth_service.list_users()


@router.patch("/users/{user_id}/role", response_model=UserPublic)
def change_user_role(
    user_id: str,
    request: RoleUpdateRequest,
    current_user: UserPublic = Depends(require_roles(UserRole.ADMIN)),
):
    """Update a user's RBAC role (Administrator only)."""
    return auth_service.update_role(user_id, request.role, current_user)


@router.patch("/users/{user_id}/status", response_model=UserPublic)
def change_user_status(
    user_id: str,
    request: UserStatusUpdateRequest,
    current_user: UserPublic = Depends(require_roles(UserRole.ADMIN)),
):
    """Activate or deactivate a user account (Administrator only)."""
    return auth_service.update_status(user_id, request.is_active, current_user)


@router.patch("/config")
def update_ai_config(
    request: AdminConfigUpdateRequest,
    current_user: UserPublic = Depends(require_roles(UserRole.ADMIN)),
):
    """Switch active AI provider (gemini | claude | offline) (Administrator only)."""
    old_provider = settings.llm_provider
    settings.llm_provider = request.llm_provider
    audit_logger.log_event(
        actor=current_user.username,
        role=current_user.role.value,
        action="CONFIG_UPDATED",
        target="llm_provider",
        details=f"Changed active LLM provider from '{old_provider}' to '{request.llm_provider}'.",
    )
    return {
        "status": "updated",
        "llm_provider": settings.llm_provider,
    }

