from fastapi import APIRouter, Depends, status

from backend.auth.dependencies import get_current_user
from backend.auth.models import AuthResponse, LoginRequest, RegisterRequest, UserPublic
from backend.auth.service import auth_service

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register_user(request: RegisterRequest):
    """Register a new engineer account with bcrypt-hashed password."""
    user = auth_service.register(request)
    return {
        "message": "User registered successfully",
        "user": user,
    }


@router.post("/login", response_model=AuthResponse)
def login_user(request: LoginRequest):
    """Authenticate with email + password and receive a JWT Bearer token."""
    return auth_service.login(request)


@router.get("/me", response_model=UserPublic)
def get_my_profile(current_user: UserPublic = Depends(get_current_user)):
    """Return profile of the currently authenticated user."""
    return current_user

