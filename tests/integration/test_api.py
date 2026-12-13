from fastapi.testclient import TestClient
from backend.main import app

client = TestClient(app)


def test_api_health():
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert data["environment"] == "SYNTHETIC"


def test_api_dashboard():
    response = client.get("/api/v1/dashboard")
    assert response.status_code == 200
    data = response.json()
    assert data["total_runs"] >= 8
    assert data["failed_runs"] == 6
    assert data["environment"] == "SYNTHETIC / DEMO DATA"
    assert len(data["failure_distribution"]) >= 6


def test_api_list_runs():
    response = client.get("/api/v1/runs")
    assert response.status_code == 200
    data = response.json()
    assert data["total"] >= 8
    assert len(data["runs"]) >= 8


def test_api_get_run_detail():
    response = client.get("/api/v1/runs/run_cust_20261025_0100")
    assert response.status_code == 200
    data = response.json()
    assert data["dag_id"] == "customer_analytics_daily"
    assert data["status"] == "failed"


def test_api_get_task_logs():
    response = client.get("/api/v1/runs/run_cust_20261025_0100/tasks/transform_customer_metrics/logs")
    assert response.status_code == 200
    data = response.json()
    assert "KeyError: 'customer_id'" in data["log_content"]


def test_api_integrations_status():
    response = client.get("/api/v1/integrations/status")
    assert response.status_code == 200
    data = response.json()
    assert data["mode"] == "DEMO / SYNTHETIC DATA"
    assert len(data["integrations"]) == 3


def test_api_create_and_get_investigation():
    payload = {
        "run_id": "run_cust_20261025_0100",
        "task_id": "transform_customer_metrics"
    }
    response = client.post("/api/v1/investigations", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert "investigation_id" in data
    assert data["status"] == "completed"
    assert "customer_id" in data["report"]["likely_root_cause"]
    
    # Verify Multi-Agent collaboration traces (Week 10)
    traces = data["report"].get("agent_traces", [])
    assert len(traces) == 3
    roles = [t["agent_role"] for t in traces]
    assert "TriageAgent" in roles
    assert "CodeSchemaAuditorAgent" in roles
    assert "ReviewerCriticAgent" in roles

    inv_id = data["investigation_id"]
    get_res = client.get(f"/api/v1/investigations/{inv_id}")
    assert get_res.status_code == 200
    assert get_res.json()["investigation_id"] == inv_id


def test_api_human_in_the_loop_remediation():
    """Verify Human-in-the-Loop Operational Sign-Off (Week 11)."""
    # 1. Create investigation
    payload = {
        "run_id": "run_cust_20261025_0100",
        "task_id": "transform_customer_metrics"
    }
    create_res = client.post("/api/v1/investigations", json=payload)
    inv_id = create_res.json()["investigation_id"]

    # 2. Approve remediation plan
    approval_payload = {
        "decision": "approved",
        "reviewer_name": "Lead Data Platform Engineer",
        "notes": "Verified transformation fix in staging environment."
    }
    appr_res = client.post(f"/api/v1/investigations/{inv_id}/remediation", json=approval_payload)
    assert appr_res.status_code == 200
    data = appr_res.json()
    assert data["remediation_approval_status"] == "approved"
    assert data["remediation_approved_by"] == "Lead Data Platform Engineer"


def test_api_mcp_tools_discovery_and_execution():
    """Verify Model Context Protocol (MCP) tool discovery and call (Week 8)."""
    # 1. Discover tools
    disc_res = client.get("/api/v1/mcp/tools")
    assert disc_res.status_code == 200
    tools = disc_res.json().get("tools", [])
    tool_names = [t["name"] for t in tools]
    assert "fetch_telemetry" in tool_names
    assert "parse_task_log" in tool_names
    assert "fetch_source_code" in tool_names
    assert "inspect_schema" in tool_names
    assert "search_incidents" in tool_names

    # 2. Execute MCP tool call
    call_payload = {
        "name": "parse_task_log",
        "arguments": {
            "log_content": "Traceback (most recent call last):\n  File 'pipeline.py', line 12, in run\nKeyError: 'customer_id'"
        }
    }
    call_res = client.post("/api/v1/mcp/call", json=call_payload)
    assert call_res.status_code == 200
    content = call_res.json().get("content", [])
    assert len(content) > 0
    assert "KeyError" in content[0]["text"]


def test_api_list_investigations():
    response = client.get("/api/v1/investigations")
    assert response.status_code == 200
    data = response.json()
    assert isinstance(data, list)
    assert len(data) >= 2
