from fastapi import APIRouter, Depends
from backend.auth.dependencies import get_current_user
from backend.auth.models import UserPublic
from backend.config import settings

router = APIRouter(tags=["Integrations"])


@router.get("/integrations/status")
def get_integrations_status(current_user: UserPublic = Depends(get_current_user)):
    has_gemini = bool(settings.gemini_api_key.strip())
    has_claude = bool(settings.anthropic_api_key.strip())

    return {
        "mode": "DEMO / SYNTHETIC DATA",
        "description": "Currently operating entirely with synthetic fixtures. No company or production systems connected.",
        "llm_provider": {
            "active_provider": settings.llm_provider,
            "gemini_configured": has_gemini,
            "claude_configured": has_claude,
            "note": "API keys are secured on the backend and never exposed to the client.",
        },
        "integrations": [
            {
                "name": "Apache Airflow REST API",
                "status": "NOT_CONNECTED",
                "mode": "SYNTHETIC_MOCK_ACTIVE",
                "required_permissions": "Read-only access to /api/v1/dags, /dagRuns, and /taskInstances/{task_id}/logs.",
                "future_auth": "Bearer token or HTTP Basic Auth via Airflow API user.",
            },
            {
                "name": "GitHub Code Repository",
                "status": "NOT_CONNECTED",
                "mode": "SYNTHETIC_MOCK_ACTIVE",
                "required_permissions": "Read-only access to repository contents and commit history for pipeline scripts.",
                "future_auth": "GitHub Personal Access Token (PAT) with repo:read scope or GitHub App installation.",
            },
            {
                "name": "Server Log Gateway",
                "status": "NOT_CONFIGURED",
                "mode": "SYNTHETIC_MOCK_ACTIVE",
                "required_permissions": "Authorized remote access or read-only volume mount for Airflow execution logs.",
                "future_auth": "SSH Key / Mutual TLS / CloudWatch / Datadog Log API.",
            },
        ],
    }
