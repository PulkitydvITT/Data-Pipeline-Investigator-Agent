import uuid
from fastapi.testclient import TestClient
from backend.main import app
from backend.security.sanitizer import LogSanitizer
from backend.tools.log_parser import LogParser
from backend.agent.nodes import code_schema_auditor_agent_node

client = TestClient(app)


def _login(email: str, password: str) -> dict:
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_unauthenticated_blocked_401():
    """SCN-05: Unauthenticated access to protected endpoints returns 401."""
    assert client.get("/api/v1/dashboard").status_code == 401
    assert client.post("/api/v1/investigations", json={"run_id": "x", "task_id": "y"}).status_code == 401


def test_register_login_and_duplicate_conflict():
    """SCN-01, SCN-02, SCN-03, SCN-04: Registration forces default ENGINEER role, duplicate 409, wrong password 401 + audit."""
    uniq = uuid.uuid4().hex[:6]
    email = f"eng_{uniq}@company.com"
    # Even if client tries to send role=ADMIN, backend must enforce default ENGINEER (SCN-01)
    reg_res = client.post(
        "/api/v1/auth/register",
        json={"username": f"eng_{uniq}", "email": email, "password": "Password123", "role": "ADMIN"},
    )
    assert reg_res.status_code == 201
    assert reg_res.json()["user"]["role"] == "ENGINEER"

    # Duplicate email returns 409 Conflict
    dup_res = client.post(
        "/api/v1/auth/register",
        json={"username": f"eng2_{uniq}", "email": email, "password": "Password123"},
    )
    assert dup_res.status_code == 409

    # Wrong password returns 401 and logs FAILED_LOGIN (SCN-04)
    bad_login = client.post("/api/v1/auth/login", json={"email": email, "password": "WrongPassword"})
    assert bad_login.status_code == 401
    admin_headers = _login("admin@company.com", "Admin@123")
    failed_audit = client.get("/api/v1/audit-logs?action=FAILED_LOGIN", headers=admin_headers)
    assert failed_audit.status_code == 200
    assert any(ev["target"] == email for ev in failed_audit.json()["events"])

    # Valid login returns JWT + /auth/me works
    good_login = client.post("/api/v1/auth/login", json={"email": email, "password": "Password123"})
    assert good_login.status_code == 200
    token = good_login.json()["access_token"]
    me_res = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_res.status_code == 200
    assert me_res.json()["email"] == email

    # Invalid/expired token returns 401 (SCN-10)
    bad_tok_res = client.get("/api/v1/auth/me", headers={"Authorization": "Bearer invalid.jwt.token"})
    assert bad_tok_res.status_code == 401


def test_rbac_engineer_denied_lead_and_admin_actions():
    """SCN-06, SCN-09: Engineer gets 403 on HITL approval, Runbook save, and Admin APIs."""
    eng_headers = _login("engineer@company.com", "Engineer@123")

    # Engineer creates an investigation
    inv_res = client.post(
        "/api/v1/investigations",
        json={"run_id": "run_cust_20261025_0100", "task_id": "transform_customer_metrics"},
        headers=eng_headers,
    )
    assert inv_res.status_code == 200
    inv_id = inv_res.json()["investigation_id"]

    # Engineer blocked from approving remediation (403)
    appr_res = client.post(
        f"/api/v1/investigations/{inv_id}/remediation",
        json={"decision": "approved"},
        headers=eng_headers,
    )
    assert appr_res.status_code == 403

    # Engineer blocked from Admin users endpoint (403)
    admin_res = client.get("/api/v1/admin/users", headers=eng_headers)
    assert admin_res.status_code == 403

    # Engineer blocked from saving runbooks (403)
    rb_res = client.post(
        "/api/v1/runbooks",
        json={
            "dag_id": "demo_dag",
            "failure_category": "missing_column",
            "summary": "Column renamed",
            "resolution": "Updated mapping",
        },
        headers=eng_headers,
    )
    assert rb_res.status_code == 403


def test_comments_lifecycle_and_runbook_promotion():
    """SCN-40, SCN-41, SCN-42: Comments, Reject Fix, Lifecycle Status, and Runbook Save."""
    eng_headers = _login("engineer@company.com", "Engineer@123")
    lead_headers = _login("lead@company.com", "Lead@123")

    inv_res = client.post(
        "/api/v1/investigations",
        json={"run_id": "run_inv_20261025_0400", "task_id": "parse_warehouse_stock"},
        headers=eng_headers,
    )
    inv_id = inv_res.json()["investigation_id"]

    # Engineer posts comment
    cmt_res = client.post(
        f"/api/v1/investigations/{inv_id}/comments",
        json={"comment": "Confirmed CSV contains 'N/A' placeholder strings."},
        headers=eng_headers,
    )
    assert cmt_res.status_code == 200
    assert cmt_res.json()["role"] == "ENGINEER"

    # Lead rejects fix and marks resolved/escalated
    rej_res = client.post(
        f"/api/v1/investigations/{inv_id}/remediation",
        json={"decision": "rejected", "notes": "Needs null check unit test."},
        headers=lead_headers,
    )
    assert rej_res.status_code == 200
    assert rej_res.json()["remediation_approval_status"] == "rejected"

    status_res = client.patch(
        f"/api/v1/investigations/{inv_id}/status",
        json={"lifecycle_status": "escalated", "notes": "Assigned to inventory data owner."},
        headers=lead_headers,
    )
    assert status_res.status_code == 200
    assert status_res.json()["lifecycle_status"] == "escalated"


def test_admin_role_change_and_audit_logs():
    """SCN-08, SCN-44: Admin role update & Audit logs visibility."""
    uniq = uuid.uuid4().hex[:6]
    email = f"role_test_{uniq}@company.com"
    reg = client.post(
        "/api/v1/auth/register",
        json={"username": f"user_{uniq}", "email": email, "password": "Password123"},
    )
    user_id = reg.json()["user"]["user_id"]

    admin_headers = _login("admin@company.com", "Admin@123")
    patch_res = client.patch(
        f"/api/v1/admin/users/{user_id}/role",
        json={"role": "LEAD"},
        headers=admin_headers,
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["role"] == "LEAD"

    # Check audit log captured ROLE_CHANGED
    audit_res = client.get("/api/v1/audit-logs?action=ROLE_CHANGED", headers=admin_headers)
    assert audit_res.status_code == 200
    assert audit_res.json()["total"] >= 1


def test_path_traversal_and_unknown_mcp_tool():
    """SCN-19, SCN-37, SCN-38: Encoded path traversal returns 403, MCP inspect_schema works, unknown tool returns 400."""
    eng_headers = _login("engineer@company.com", "Engineer@123")

    trav_res = client.get("/api/v1/source/..%2F..%2F.env", headers=eng_headers)
    assert trav_res.status_code == 403

    schema_mcp = client.post(
        "/api/v1/mcp/call",
        json={
            "name": "inspect_schema",
            "arguments": {"dag_id": "orders_warehouse_sync", "task_id": "load_fact_orders"},
        },
        headers=eng_headers,
    )
    assert schema_mcp.status_code == 200
    assert schema_mcp.json()["result"]["has_schema_info"] is True

    bad_mcp = client.post(
        "/api/v1/mcp/call",
        json={"name": "non_existent_tool", "arguments": {}},
        headers=eng_headers,
    )
    assert bad_mcp.status_code == 400


def test_runbook_promotion_and_admin_controls(tmp_path, monkeypatch):
    """SCN-42 + Admin config/status + Engineer audit scoping (isolated from fixtures)."""
    import shutil
    from backend.api.v1 import runbooks as runbooks_module
    from backend.config import settings
    from backend.tools.incident_store import IncidentStore

    # Copy historical_incidents.json into tmp_path so fixtures stay clean
    tmp_incidents_dir = tmp_path / "incidents"
    tmp_incidents_dir.mkdir(parents=True)
    shutil.copy(
        settings.fixtures_dir / "incidents" / "historical_incidents.json",
        tmp_incidents_dir / "historical_incidents.json",
    )
    isolated_store = IncidentStore(fixtures_dir=tmp_path)
    monkeypatch.setattr(runbooks_module, "incident_store", isolated_store)

    lead_headers = _login("lead@company.com", "Lead@123")
    eng_headers = _login("engineer@company.com", "Engineer@123")
    admin_headers = _login("admin@company.com", "Admin@123")

    # Lead saves a runbook and verifies it appears in GET /api/v1/runbooks
    save_res = client.post(
        "/api/v1/runbooks",
        json={
            "dag_id": "orders_warehouse_sync",
            "failure_category": "schema_mismatch",
            "summary": "Missing tax_amount column in CDC payload.",
            "resolution": "Add tax_amount default 0.0 mapping in load_fact_orders.py.",
        },
        headers=lead_headers,
    )
    assert save_res.status_code == 201
    list_res = client.get("/api/v1/runbooks", headers=eng_headers)
    assert list_res.status_code == 200
    assert any("tax_amount" in rb["summary"] for rb in list_res.json()["runbooks"])

    # Engineer sees only own actions in audit log
    eng_audit = client.get("/api/v1/audit-logs", headers=eng_headers)
    assert eng_audit.status_code == 200
    assert all(ev["actor"] == "data_engineer" for ev in eng_audit.json()["events"])

    # Admin switches AI provider and restores original value
    original_provider = settings.llm_provider
    try:
        cfg_res = client.patch("/api/v1/admin/config", json={"llm_provider": "offline"}, headers=admin_headers)
        assert cfg_res.status_code == 200
        assert cfg_res.json()["llm_provider"] == "offline"
    finally:
        settings.llm_provider = original_provider

    # Admin disables a newly registered user; disabled user blocked with 403
    uniq = uuid.uuid4().hex[:6]
    email = f"disabled_{uniq}@company.com"
    reg = client.post("/api/v1/auth/register", json={"username": f"dis_{uniq}", "email": email, "password": "Password123"})
    uid = reg.json()["user"]["user_id"]
    dis_res = client.patch(f"/api/v1/admin/users/{uid}/status", json={"is_active": False}, headers=admin_headers)
    assert dis_res.status_code == 200
    blocked = client.post("/api/v1/auth/login", json={"email": email, "password": "Password123"})
    assert blocked.status_code == 403

    # Admin cannot disable their own account (400)
    admin_me = client.get("/api/v1/auth/me", headers=admin_headers).json()
    self_disable = client.patch(
        f"/api/v1/admin/users/{admin_me['user_id']}/status",
        json={"is_active": False},
        headers=admin_headers,
    )
    assert self_disable.status_code == 400


def test_log_sanitizer_and_edge_cases():
    """SCN-20, SCN-27, SCN-28: Secret masking, ZeroDivisionError parsing, missing script_id."""
    sanitizer = LogSanitizer()
    raw = "Connecting postgresql://dbuser:SuperSecret99@db.internal:5432/prod Bearer abcdef123456 user@corp.com password=myPass123"
    cleaned, count = sanitizer.sanitize(raw)
    assert "SuperSecret99" not in cleaned
    assert "abcdef123456" not in cleaned
    assert "user@corp.com" not in cleaned
    assert "myPass123" not in cleaned
    assert count >= 4

    # SCN-27: Unexpected ZeroDivisionError
    parser = LogParser()
    parsed = parser.parse("Traceback (most recent call last):\n  File 'calc.py', line 9, in run\nZeroDivisionError: division by zero")
    assert parsed.error_type == "ZeroDivisionError"
    assert parsed.line_number == 9

    # SCN-28: Missing source_script_id handled gracefully
    out = code_schema_auditor_agent_node({
        "run_id": "r1",
        "task_id": "t1",
        "dag_id": "unknown_dag",
        "source_script_id": None,
        "parsed_error": {},
        "evidence_items": [],
        "findings": [],
        "agent_traces": [],
    })
    assert out["current_action"] == "deep_audit_completed"

