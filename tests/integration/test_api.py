from fastapi.testclient import TestClient
from backend.main import app

client = TestClient(app)


def _get_auth_headers(email: str = "lead@company.com", password: str = "Lead@123") -> dict:
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_api_health():
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert data["environment"] == "SYNTHETIC"


def test_api_dashboard():
    headers = _get_auth_headers("engineer@company.com", "Engineer@123")
    response = client.get("/api/v1/dashboard", headers=headers)
    assert response.status_code == 200
    data = response.json()
    assert data["total_runs"] >= 8
    assert data["failed_runs"] == 6
    assert data["environment"] == "SYNTHETIC / DEMO DATA"
    assert len(data["failure_distribution"]) >= 6


def test_api_list_runs():
    headers = _get_auth_headers("engineer@company.com", "Engineer@123")
    response = client.get("/api/v1/runs", headers=headers)
    assert response.status_code == 200
    data = response.json()
    assert data["total"] >= 8
    assert len(data["runs"]) >= 8


def test_api_get_run_detail():
    headers = _get_auth_headers("engineer@company.com", "Engineer@123")
    response = client.get("/api/v1/runs/run_cust_20261025_0100", headers=headers)
    assert response.status_code == 200
    data = response.json()
    assert data["dag_id"] == "customer_analytics_daily"
    assert data["status"] == "failed"


def test_api_get_task_logs():
    headers = _get_auth_headers("engineer@company.com", "Engineer@123")
    response = client.get("/api/v1/runs/run_cust_20261025_0100/tasks/transform_customer_metrics/logs", headers=headers)
    assert response.status_code == 200
    data = response.json()
    assert "KeyError: 'customer_id'" in data["log_content"]


def test_api_integrations_status():
    headers = _get_auth_headers("engineer@company.com", "Engineer@123")
    response = client.get("/api/v1/integrations/status", headers=headers)
    assert response.status_code == 200
    data = response.json()
    assert data["mode"] == "DEMO / SYNTHETIC DATA"
    assert len(data["integrations"]) == 3


def test_api_create_and_get_investigation():
    headers = _get_auth_headers("engineer@company.com", "Engineer@123")
    payload = {
        "run_id": "run_cust_20261025_0100",
        "task_id": "transform_customer_metrics",
    }
    response = client.post("/api/v1/investigations", json=payload, headers=headers)
    assert response.status_code == 200
    data = response.json()
    assert "investigation_id" in data
    assert data["status"] == "completed"
    assert "customer_id" in data["report"]["likely_root_cause"]

    traces = data["report"].get("agent_traces", [])
    assert len(traces) == 3
    roles = [t["agent_role"] for t in traces]
    assert "TriageAgent" in roles
    assert "CodeSchemaAuditorAgent" in roles
    assert "ReviewerCriticAgent" in roles

    inv_id = data["investigation_id"]
    get_res = client.get(f"/api/v1/investigations/{inv_id}", headers=headers)
    assert get_res.status_code == 200
    assert get_res.json()["investigation_id"] == inv_id


def test_api_human_in_the_loop_remediation():
    """Verify Human-in-the-Loop Operational Sign-Off (Lead Engineer only)."""
    lead_headers = _get_auth_headers("lead@company.com", "Lead@123")
    payload = {
        "run_id": "run_cust_20261025_0100",
        "task_id": "transform_customer_metrics",
    }
    create_res = client.post("/api/v1/investigations", json=payload, headers=lead_headers)
    inv_id = create_res.json()["investigation_id"]

    approval_payload = {
        "decision": "approved",
        "reviewer_name": "lead_engineer",
        "notes": "Verified transformation fix in staging environment.",
    }
    appr_res = client.post(
        f"/api/v1/investigations/{inv_id}/remediation",
        json=approval_payload,
        headers=lead_headers,
    )
    assert appr_res.status_code == 200
    data = appr_res.json()
    assert data["remediation_approval_status"] == "approved"
    assert data["remediation_approved_by"] == "lead_engineer"


def test_api_mcp_tools_discovery_and_execution():
    """Verify Model Context Protocol (MCP) tool discovery and execution."""
    headers = _get_auth_headers("engineer@company.com", "Engineer@123")
    disc_res = client.get("/api/v1/mcp/tools")
    assert disc_res.status_code == 200
    tools = disc_res.json().get("tools", [])
    tool_names = [t["name"] for t in tools]
    assert "fetch_telemetry" in tool_names
    assert "parse_task_log" in tool_names
    assert "fetch_source_code" in tool_names
    assert "inspect_schema" in tool_names
    assert "search_incidents" in tool_names

    call_payload = {
        "name": "parse_task_log",
        "arguments": {
            "log_content": "Traceback (most recent call last):\n  File 'pipeline.py', line 12, in run\nKeyError: 'customer_id'"
        },
    }
    call_res = client.post("/api/v1/mcp/call", json=call_payload, headers=headers)
    assert call_res.status_code == 200
    content = call_res.json().get("content", [])
    assert len(content) > 0
    assert "KeyError" in content[0]["text"]


def test_api_list_investigations():
    headers = _get_auth_headers("engineer@company.com", "Engineer@123")
    response = client.get("/api/v1/investigations", headers=headers)
    assert response.status_code == 200
    data = response.json()
    assert isinstance(data, list)
    assert len(data) >= 2
