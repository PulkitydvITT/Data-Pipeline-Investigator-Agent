import sys
from pathlib import Path
import pytest

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))


@pytest.fixture(autouse=True, scope="session")
def _isolate_runtime_data(tmp_path_factory):
    """Redirect JSON persistence to a temp directory and default LLM calls to offline mode."""
    tmp_data = tmp_path_factory.mktemp("pipeline_investigator_data")

    from backend.config import settings
    from backend.security.audit_logger import audit_logger
    from backend.auth.service import auth_service
    from backend.api.v1 import investigations as inv_module

    orig_provider = settings.llm_provider
    orig_audit_file = audit_logger.audit_file
    orig_users_file = auth_service.users_file
    orig_history_file = inv_module.HISTORY_FILE
    orig_reports_dir = inv_module.REPORTS_DIR

    settings.llm_provider = "offline"
    audit_logger.audit_file = tmp_data / "audit_logs.json"
    auth_service.users_file = tmp_data / "users.json"
    inv_module.HISTORY_FILE = tmp_data / "investigations_history.json"
    inv_module.REPORTS_DIR = tmp_data / "reports"
    inv_module.REPORTS_CACHE.clear()
    auth_service._ensure_seed_users()

    yield

    settings.llm_provider = orig_provider
    audit_logger.audit_file = orig_audit_file
    auth_service.users_file = orig_users_file
    inv_module.HISTORY_FILE = orig_history_file
    inv_module.REPORTS_DIR = orig_reports_dir
    inv_module.REPORTS_CACHE.clear()
