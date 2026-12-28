import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import pytest
from backend.agent.graph import investigation_agent, investigation_checkpointer, should_continue_router
from backend.agent.reporter import _parse_and_validate_llm_json, _call_llm_synthesizer
from backend.config import settings
from backend.schemas.report import ConfidenceLevel


def test_langgraph_agent_scenario_1_missing_column():
    """Verify Multi-Agent LangGraph system investigates Scenario 1 (Missing Column) correctly."""
    initial_state = {
        "investigation_id": "INV-TEST-001",
        "run_id": "run_cust_20261025_0100",
        "task_id": "transform_customer_metrics",
        "dag_id": "customer_analytics_daily",
        "logs": "",
        "source_script_id": None,
        "source_code": None,
        "parsed_error": {},
        "schema_diff": {},
        "similar_incidents": [],
        "evidence_items": [],
        "findings": [],
        "agent_traces": [],
        "active_agent": "TriageAgent",
        "critic_verdict": None,
        "critic_critique": None,
        "remediation_approval_status": "pending",
        "remediation_approved_by": None,
        "remediation_approved_at": None,
        "remediation_notes": None,
        "iteration_count": 0,
        "max_iterations": 3,
        "current_action": "init",
        "is_complete": False,
        "final_report": None,
    }

    final_state = investigation_agent.invoke(initial_state)
    report = final_state.get("final_report")

    assert report is not None
    assert report["dag_id"] == "customer_analytics_daily"
    assert report["task_id"] == "transform_customer_metrics"
    assert "customer_id" in report["likely_root_cause"]
    assert report["root_cause_confidence"] == ConfidenceLevel.HIGH.value
    assert len(report["evidence"]) >= 2
    assert len(report["tools_used"]) >= 4

    traces = report.get("agent_traces", [])
    assert len(traces) == 3
    agent_roles = [t["agent_role"] for t in traces]
    assert "TriageAgent" in agent_roles
    assert "CodeSchemaAuditorAgent" in agent_roles
    assert "ReviewerCriticAgent" in agent_roles


def test_langgraph_agent_scenario_6_unknown_failure():
    """Verify LangGraph agent handles Scenario 6 (abrupt exit code 137) with INSUFFICIENT_EVIDENCE."""
    initial_state = {
        "investigation_id": "INV-TEST-006",
        "run_id": "run_feat_20261025_0600",
        "task_id": "build_user_embeddings",
        "dag_id": "ml_feature_store_refresh",
        "logs": "",
        "source_script_id": None,
        "source_code": None,
        "parsed_error": {},
        "schema_diff": {},
        "similar_incidents": [],
        "evidence_items": [],
        "findings": [],
        "agent_traces": [],
        "active_agent": "TriageAgent",
        "critic_verdict": None,
        "critic_critique": None,
        "remediation_approval_status": "pending",
        "remediation_approved_by": None,
        "remediation_approved_at": None,
        "remediation_notes": None,
        "iteration_count": 0,
        "max_iterations": 3,
        "current_action": "init",
        "is_complete": False,
        "final_report": None,
    }

    final_state = investigation_agent.invoke(initial_state)
    report = final_state.get("final_report")

    assert report is not None
    assert report["root_cause_confidence"] == ConfidenceLevel.INSUFFICIENT_EVIDENCE.value
    assert "137" in report["likely_root_cause"]
    assert len(report["missing_information"]) > 0

    # Critic should have flagged missing telemetry
    traces = report.get("agent_traces", [])
    critic_trace = next(t for t in traces if t["agent_role"] == "ReviewerCriticAgent")
    assert critic_trace["verdict"] == "FLAG_MISSING_TELEMETRY"


def test_checkpoint_persists_state_by_thread_id():
    """SCN-30: MemorySaver persists graph state under investigation_id thread_id."""
    snapshot = investigation_agent.get_state({"configurable": {"thread_id": "INV-TEST-001"}})
    assert snapshot is not None
    assert snapshot.values.get("investigation_id") == "INV-TEST-001"
    assert snapshot.values.get("is_complete") is True


def test_loop_guardrail_router():
    """SCN-31: Router loops while incomplete below max_iterations and stops at limit."""
    assert should_continue_router({"is_complete": False, "iteration_count": 1, "max_iterations": 3}) == "deep_investigator_agent"
    assert should_continue_router({"is_complete": False, "iteration_count": 3, "max_iterations": 3}) == "generate_report"
    assert should_continue_router({"is_complete": True, "iteration_count": 1, "max_iterations": 3}) == "generate_report"


def test_llm_fence_cleanup_and_pydantic_validation():
    """SCN-34: Strip ```json fences and validate fields via Pydantic."""
    fenced = """```json
    {
      "concise_summary": "Column renamed.",
      "likely_root_cause": "customer_id renamed to cust_uuid",
      "root_cause_confidence": "HIGH",
      "verification_steps": ["Run unit test"]
    }
    ```"""
    parsed = _parse_and_validate_llm_json(fenced)
    assert parsed["concise_summary"] == "Column renamed."
    assert parsed["root_cause_confidence"] == "high"
    assert parsed["verification_steps"] == ["Run unit test"]

    # Wrong field type raises ValidationError
    with pytest.raises(Exception):
        _parse_and_validate_llm_json('{"verification_steps": "not-a-list"}')


def test_offline_fallback_without_api_key(monkeypatch):
    """SCN-33: Graceful deterministic fallback when LLM key is missing or provider is offline."""
    default_diag = {"concise_summary": "Deterministic summary", "root_cause_confidence": ConfidenceLevel.HIGH}
    monkeypatch.setattr(settings, "llm_provider", "offline")
    assert _call_llm_synthesizer({}, default_diag) == default_diag

    monkeypatch.setattr(settings, "llm_provider", "gemini")
    monkeypatch.setattr(settings, "gemini_api_key", "")
    assert _call_llm_synthesizer({}, default_diag) == default_diag
