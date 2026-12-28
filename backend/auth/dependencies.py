from typing import Callable
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from backend.auth.models import UserPublic, UserRole
from backend.auth.service import auth_service
from backend.security.audit_logger import audit_logger

_bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(_bearer_scheme),
) -> UserPublic:
    """Validates Bearer JWT token and loads active user profile."""
    if not credentials or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Provide a valid Bearer token.",
        )

    payload = auth_service.token_manager.decode_access_token(credentials.credentials)
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token.",
        )

    user_id = payload.get("sub")
    account = auth_service.get_user_by_id(user_id) if user_id else None
    if not account:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authenticated user account no longer exists.",
        )

    if not account.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account disabled by administrator.",
        )

    return auth_service.to_public(account)


def require_roles(*allowed_roles: UserRole) -> Callable:
    """FastAPI dependency enforcing Role-Based Access Control (RBAC)."""

    def _role_guard(
        request: Request,
        current_user: UserPublic = Depends(get_current_user),
    ) -> UserPublic:
        if current_user.role not in allowed_roles:
            audit_logger.log_event(
                actor=current_user.username,
                role=current_user.role.value,
                action="ACCESS_DENIED",
                target=request.url.path,
                details=f"Role '{current_user.role.value}' attempted restricted action requiring {[r.value for r in allowed_roles]}.",
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied for role '{current_user.role.value}'.",
            )
        return current_user

    return _role_guard

