from enum import Enum
from typing import Optional
from pydantic import BaseModel, Field


class UserRole(str, Enum):
    """Supported platform RBAC roles."""

    ENGINEER = "ENGINEER"
    LEAD = "LEAD"
    ADMIN = "ADMIN"


class UserAccount(BaseModel):
    """Internal persisted user entity containing hashed password."""

    user_id: str
    username: str
    email: str
    hashed_password: str
    role: UserRole = UserRole.ENGINEER
    is_active: bool = True
    created_at: str


class UserPublic(BaseModel):
    """Public-safe user projection exposed over APIs (never includes password hash)."""

    user_id: str
    username: str
    email: str
    role: UserRole
    is_active: bool
    created_at: str


class RegisterRequest(BaseModel):
    username: str = Field(..., min_length=2, max_length=64)
    email: str = Field(..., min_length=5, max_length=120)
    password: str = Field(..., min_length=6, max_length=128)


class LoginRequest(BaseModel):
    email: str
    password: str


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "Bearer"
    expires_in: int
    user: UserPublic


class RoleUpdateRequest(BaseModel):
    role: UserRole


class UserStatusUpdateRequest(BaseModel):
    is_active: bool


class AdminConfigUpdateRequest(BaseModel):
    llm_provider: str = Field(..., pattern="^(gemini|claude|offline)$")

