import json
from pathlib import Path
import pytest
from backend.agent.graph import investigation_agent
from backend.config import settings

ROOT = Path(__file__).resolve().parent.parent.parent
GROUND_TRUTH_FILE = ROOT / "fixtures" / "expected_results" / "eval_ground_truth.json"


@pytest.fixture(scope="module")
def ground_truth():
    with open(GROUND_TRUTH_FILE, "r", encoding="utf-8") as f:
        return json.load(f)


SCENARIOS = [
    {
        "scenario_key": "scenario_1",
        "run_id": "run_cust_20261025_0100",
        "task_id": "transform_customer_metrics",
        "dag_id": "customer_analytics_daily",
    },
    {
        "scenario_key": "scenario_2",
        "run_id": "run_ord_20261025_0200",
        "task_id": "load_fact_orders",
        "dag_id": "orders_warehouse_sync",
    },
    {
        "scenario_key": "scenario_3",
        "run_id": "run_fx_20261025_0300",
        "task_id": "fetch_latest_rates",
        "dag_id": "fx_rates_ingestion",
    },
    {
        "scenario_key": "scenario_4",
        "run_id": "run_inv_20261025_0400",
        "task_id": "parse_warehouse_stock",
        "dag_id": "inventory_snapshot_etl",
    },
    {
        "scenario_key": "scenario_5",
        "run_id": "run_pay_20261025_0500",
        "task_id": "validate_transaction_uniqueness",
        "dag_id": "payment_transactions_stream",
    },
    {
        "scenario_key": "scenario_6",
        "run_id": "run_feat_20261025_0600",
        "task_id": "build_user_embeddings",
        "dag_id": "ml_feature_store_refresh",
    },
]


@pytest.mark.parametrize("scenario", SCENARIOS, ids=[s["scenario_key"] for s in SCENARIOS])
def test_evaluate_synthetic_scenario(scenario, ground_truth):
    """Evaluates LangGraph agent diagnostics against ground truth expected results."""
    key = scenario["scenario_key"]
    expected = ground_truth[key]

    initial_state = {
        "investigation_id": f"EVAL-{key.upper()}",
        "run_id": scenario["run_id"],
        "task_id": scenario["task_id"],
        "dag_id": scenario["dag_id"],
        "logs": "",
        "source_script_id": None,
        "source_code": None,
        "parsed_error": {},
        "schema_diff": {},
        "similar_incidents": [],
        "evidence_items": [],
        "findings": [],
        "iteration_count": 0,
        "max_iterations": 3,
        "current_action": "init",
        "is_complete": False,
        "final_report": None,
    }

    final_state = investigation_agent.invoke(initial_state)
    report = final_state.get("final_report")

    assert report is not None, f"Report generation failed for {key}"
    assert report["dag_id"] == expected["dag_id"]
    assert report["task_id"] == expected["task_id"]

    # Validate Confidence
    raw_actual = report.get("root_cause_confidence")
    actual_conf = (raw_actual.value if hasattr(raw_actual, "value") else str(raw_actual)).lower()
    expected_conf = expected["expected_confidence"].lower()
    assert actual_conf == expected_conf, (
        f"Confidence mismatch for {key}: expected '{expected_conf}', got '{actual_conf}'"
    )

    # Combine text fields to verify essential terms
    combined_text = " ".join([
        report.get("concise_summary", ""),
        report.get("likely_root_cause", ""),
        report.get("confidence_explanation", ""),
        " ".join(report.get("observed_errors", [])),
        " ".join(report.get("confirmed_findings", [])),
        " ".join(report.get("missing_information", []))
    ]).lower()

    for term in expected["must_mention"]:
        assert term.lower() in combined_text, (
            f"Scenario {key} failed to mention required diagnostic term '{term}' in report."
        )

    # Validate Evidence & Tools
    assert len(report["evidence"]) >= 1, f"No evidence attached for {key}"
    assert len(report["tools_used"]) >= 4, f"Insufficient tools recorded for {key}"
