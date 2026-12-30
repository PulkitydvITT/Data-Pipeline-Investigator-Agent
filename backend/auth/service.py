import json
import logging
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Optional
from fastapi import HTTPException, status

logger = logging.getLogger(__name__)

from backend.config import settings
from backend.auth.models import (
    AuthResponse,
    LoginRequest,
    RegisterRequest,
    UserAccount,
    UserPublic,
    UserRole,
)
from backend.auth.security import PasswordHasher, TokenManager
from backend.security.audit_logger import audit_logger


class AuthService:
    """Encapsulates user registration, JWT login, and RBAC user management."""

    def __init__(
        self,
        users_file: Optional[Path] = None,
        token_manager: Optional[TokenManager] = None,
    ):
        self.users_file = users_file or (settings.data_dir / "users.json")
        self.hasher = PasswordHasher()
        self.token_manager = token_manager or TokenManager(
            secret_key=settings.jwt_secret,
            default_ttl_seconds=settings.jwt_expire_seconds,
        )
        self._ensure_seed_users()

    def _ensure_seed_users(self) -> None:
        if self.users_file.exists():
            return
        now_iso = datetime.now(timezone.utc).isoformat()
        seed_accounts = [
            UserAccount(
                user_id="usr_eng_01",
                username="data_engineer",
                email="engineer@company.com",
                hashed_password=self.hasher.hash_password("Engineer@123"),
                role=UserRole.ENGINEER,
                is_active=True,
                created_at=now_iso,
            ).model_dump(),
            UserAccount(
                user_id="usr_lead_01",
                username="lead_engineer",
                email="lead@company.com",
                hashed_password=self.hasher.hash_password("Lead@123"),
                role=UserRole.LEAD,
                is_active=True,
                created_at=now_iso,
            ).model_dump(),
            UserAccount(
                user_id="usr_admin_01",
                username="platform_admin",
                email="admin@company.com",
                hashed_password=self.hasher.hash_password("Admin@123"),
                role=UserRole.ADMIN,
                is_active=True,
                created_at=now_iso,
            ).model_dump(),
        ]
        self._save_users(seed_accounts)

    def _load_users(self) -> List[dict]:
        if not self.users_file.exists():
            return []
        try:
            with open(self.users_file, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception as exc:
            logger.warning("Failed to load users store %s: %s", self.users_file, exc)
            return []

    def _save_users(self, records: List[dict]) -> None:
        self.users_file.parent.mkdir(parents=True, exist_ok=True)
        with open(self.users_file, "w", encoding="utf-8") as f:
            json.dump(records, f, indent=2)

    @staticmethod
    def to_public(account: UserAccount) -> UserPublic:
        return UserPublic(
            user_id=account.user_id,
            username=account.username,
            email=account.email,
            role=account.role,
            is_active=account.is_active,
            created_at=account.created_at,
        )

    def register(self, req: RegisterRequest) -> UserPublic:
        users = self._load_users()
        normalized_email = req.email.strip().lower()
        for u in users:
            if u.get("email", "").strip().lower() == normalized_email:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="An account with this email already exists.",
                )

        new_user = UserAccount(
            user_id=f"usr_{uuid.uuid4().hex[:8]}",
            username=req.username.strip(),
            email=normalized_email,
            hashed_password=self.hasher.hash_password(req.password),
            role=UserRole.ENGINEER,
            is_active=True,
            created_at=datetime.now(timezone.utc).isoformat(),
        )
        users.append(new_user.model_dump())
        self._save_users(users)

        audit_logger.log_event(
            actor=new_user.username,
            role=new_user.role.value,
            action="USER_REGISTERED",
            target=new_user.email,
            details="New engineer account created.",
        )
        return self.to_public(new_user)

    def login(self, req: LoginRequest) -> AuthResponse:
        users = self._load_users()
        normalized_email = req.email.strip().lower()
        matched: Optional[UserAccount] = None
        for u in users:
            if u.get("email", "").strip().lower() == normalized_email:
                matched = UserAccount.model_validate(u)
                break

        if not matched or not self.hasher.verify_password(req.password, matched.hashed_password):
            audit_logger.log_event(
                actor=normalized_email or "anonymous",
                role="UNKNOWN",
                action="FAILED_LOGIN",
                target=normalized_email,
                details="Invalid email or password provided.",
            )
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password.",
            )

        if not matched.is_active:
            audit_logger.log_event(
                actor=matched.username,
                role=matched.role.value,
                action="FAILED_LOGIN",
                target=matched.email,
                details="Attempted login to deactivated account.",
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Account disabled by administrator.",
            )

        token = self.token_manager.create_access_token(
            subject=matched.user_id,
            username=matched.username,
            email=matched.email,
            role=matched.role.value,
        )
        audit_logger.log_event(
            actor=matched.username,
            role=matched.role.value,
            action="USER_LOGIN",
            target=matched.email,
            details="JWT session issued.",
        )
        return AuthResponse(
            access_token=token,
            token_type="Bearer",
            expires_in=settings.jwt_expire_seconds,
            user=self.to_public(matched),
        )

    def get_user_by_id(self, user_id: str) -> Optional[UserAccount]:
        for u in self._load_users():
            if u.get("user_id") == user_id:
                return UserAccount.model_validate(u)
        return None

    def list_users(self) -> List[UserPublic]:
        return [self.to_public(UserAccount.model_validate(u)) for u in self._load_users()]

    def update_role(self, target_user_id: str, new_role: UserRole, actor: UserPublic) -> UserPublic:
        users = self._load_users()
        for u in users:
            if u.get("user_id") == target_user_id:
                old_role = u.get("role")
                u["role"] = new_role.value
                self._save_users(users)
                updated = UserAccount.model_validate(u)
                audit_logger.log_event(
                    actor=actor.username,
                    role=actor.role.value,
                    action="ROLE_CHANGED",
                    target=updated.username,
                    details=f"Role updated from {old_role} to {new_role.value}.",
                )
                return self.to_public(updated)
        raise HTTPException(status_code=404, detail=f"User '{target_user_id}' not found.")

    def update_status(self, target_user_id: str, is_active: bool, actor: UserPublic) -> UserPublic:
        if target_user_id == actor.user_id and not is_active:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="You cannot disable your own account.",
            )
        users = self._load_users()
        for u in users:
            if u.get("user_id") == target_user_id:
                u["is_active"] = is_active
                self._save_users(users)
                updated = UserAccount.model_validate(u)
                audit_logger.log_event(
                    actor=actor.username,
                    role=actor.role.value,
                    action="USER_STATUS_CHANGED",
                    target=updated.username,
                    details=f"Account set to {'active' if is_active else 'disabled'}.",
                )
                return self.to_public(updated)
        raise HTTPException(status_code=404, detail=f"User '{target_user_id}' not found.")


auth_service = AuthService()

