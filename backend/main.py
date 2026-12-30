import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.config import settings
from backend.api.v1.health import router as health_router
from backend.api.v1.auth import router as auth_router
from backend.api.v1.admin import router as admin_router
from backend.api.v1.audit import router as audit_router
from backend.api.v1.runbooks import router as runbooks_router
from backend.api.v1.dashboard import router as dashboard_router
from backend.api.v1.runs import router as runs_router
from backend.api.v1.integrations import router as integrations_router
from backend.api.v1.investigations import router as investigations_router
from backend.api.v1.mcp import router as mcp_router

app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="Backend API for AI-Powered Data Pipeline Failure Analysis (Synthetic Prototype)",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

prefix = settings.api_v1_prefix
app.include_router(health_router, prefix=prefix)
app.include_router(auth_router, prefix=prefix)
app.include_router(admin_router, prefix=prefix)
app.include_router(audit_router, prefix=prefix)
app.include_router(runbooks_router, prefix=prefix)
app.include_router(dashboard_router, prefix=prefix)
app.include_router(runs_router, prefix=prefix)
app.include_router(integrations_router, prefix=prefix)
app.include_router(investigations_router, prefix=prefix)
app.include_router(mcp_router, prefix=prefix)


@app.get("/")
def root():
    return {
        "app": settings.app_name,
        "version": settings.app_version,
        "mode": "DEMO / SYNTHETIC DATA",
        "docs_url": "/docs",
        "health_check": f"{prefix}/health",
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend.main:app", host=settings.host, port=settings.port, reload=True)
