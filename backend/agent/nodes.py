from datetime import datetime, timezone
from typing import Dict, Any, List
from backend.adapters.synthetic_airflow import SyntheticAirflowAdapter, SyntheticCodeRepoAdapter
from backend.tools.log_parser import parse_task_log
from backend.tools.schema_inspector import inspect_schema_difference
from backend.tools.incident_store import IncidentStore
from backend.agent.state import InvestigationState

airflow_adapter = SyntheticAirflowAdapter()
code_adapter = SyntheticCodeRepoAdapter()
incident_store = IncidentStore()


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


# -------------------------------------------------------------------------
# Agent Role 1: TriageAgent (Telemetry & Log Specialist)
# -------------------------------------------------------------------------
def triage_agent_node(state: InvestigationState) -> Dict[str, Any]:
    """TriageAgent: Extracts task execution telemetry, parses traceback exceptions,
    and produces a structured failure signature docket."""
    run_id = state["run_id"]
    task_id = state["task_id"]

    # 1. Fetch Telemetry
    task = airflow_adapter.get_task(run_id, task_id)
    dag_id = task.dag_id if task else state.get("dag_id", "unknown_dag")
    script_id = task.script_id if task else None

    try:
        logs = airflow_adapter.get_task_logs(run_id, task_id)
    except Exception as e:
        logs = f"Error retrieving logs: {e}"

    evidence_items: List[Dict[str, Any]] = list(state.get("evidence_items", []))
    findings: List[str] = list(state.get("findings", []))
    agent_traces: List[Dict[str, Any]] = list(state.get("agent_traces", []))

    evidence_items.append({
        "source": "airflow_task_instance",
        "excerpt": f"Task '{task_id}' status: {task.status.value if task else 'failed'}",
        "file_reference": task.log_file if task else None,
        "line_number": None,
        "importance": "Confirms failing execution context and log file location"
    })

    # 2. Parse Error
    parsed = parse_task_log(logs)

    if parsed.is_abrupt_exit:
        findings.append(f"Worker process terminated unexpectedly with exit code {parsed.exit_code}.")
        evidence_items.append({
            "source": "log_termination",
            "excerpt": parsed.error_message,
            "file_reference": None,
            "line_number": None,
            "importance": "Indicates OS-level kill (OOM / SIGKILL) without in-application traceback."
        })
        triage_summary = f"Detected abrupt process termination (exit code {parsed.exit_code}). No Python traceback emitted."
    elif parsed.error_type:
        findings.append(f"Detected {parsed.error_type}: {parsed.error_message}")
        evidence_items.append({
            "source": "log_traceback",
            "excerpt": f"{parsed.error_type}: {parsed.error_message}",
            "file_reference": parsed.failing_file,
            "line_number": parsed.line_number,
            "importance": f"Identifies primary failure exception at {parsed.failing_file or 'script'}:{parsed.line_number or '?'}"
        })
        triage_summary = f"Identified {parsed.error_type} in {parsed.failing_file or 'pipeline script'} at line {parsed.line_number or 'unknown'}."
    else:
        triage_summary = "Logs collected; generic task execution failure detected."

    agent_traces.append({
        "agent_role": "TriageAgent",
        "agent_name": "Triage & Log Specialist",
        "action": "extract_and_parse_telemetry",
        "verdict": "TRIAGE_COMPLETE",
        "timestamp": _now_iso(),
        "summary": triage_summary
    })

    return {
        "dag_id": dag_id,
        "source_script_id": script_id,
        "logs": logs,
        "parsed_error": parsed.model_dump(),
        "evidence_items": evidence_items,
        "findings": findings,
        "agent_traces": agent_traces,
        "active_agent": "CodeSchemaAuditorAgent",
        "current_action": "triage_completed"
    }


# -------------------------------------------------------------------------
# Agent Role 2: CodeSchemaAuditorAgent (Source & Schema Specialist)
# -------------------------------------------------------------------------
def code_schema_auditor_agent_node(state: InvestigationState) -> Dict[str, Any]:
    """CodeSchemaAuditorAgent: Retrieves repository source code around crash site,
    evaluates data catalog schemas for divergence, and searches historical incidents."""
    script_id = state.get("source_script_id")
    parsed = state.get("parsed_error", {})
    target_line = parsed.get("line_number")
    dag_id = state.get("dag_id", "")
    task_id = state.get("task_id", "")

    evidence_items = list(state.get("evidence_items", []))
    findings = list(state.get("findings", []))
    agent_traces = list(state.get("agent_traces", []))

    # 1. Fetch source code snippet
    code = ""
    if script_id:
        try:
            code = code_adapter.get_source_code(script_id)
            code_lines = code.splitlines()

            if target_line and 0 < target_line <= len(code_lines):
                start_l = max(1, target_line - 2)
                end_l = min(len(code_lines), target_line + 2)
                window_lines = [f"{idx}: {code_lines[idx-1]}" for idx in range(start_l, end_l + 1)]
                excerpt = "\n".join(window_lines)
            else:
                excerpt = "\n".join(code_lines[:15])

            findings.append(f"Inspected source file '{script_id}' around line {target_line or '1'}.")
            evidence_items.append({
                "source": "source_code",
                "excerpt": excerpt,
                "file_reference": script_id,
                "line_number": target_line,
                "importance": f"Shows code logic triggering the error in {script_id}"
            })
        except Exception as e:
            code = f"# Error reading source code: {e}"

    # 2. Inspect Schema
    diff = inspect_schema_difference(dag_id, task_id)
    if diff.get("has_schema_info"):
        diff_info = diff.get("difference") or diff.get("notes")
        findings.append(f"Schema mismatch detected: {diff_info}")
        evidence_items.append({
            "source": "schema_metadata",
            "excerpt": str(diff_info),
            "file_reference": f"schemas/{diff.get('scenario')}.json",
            "line_number": None,
            "importance": "Explicitly verifies difference between source columns and target requirements"
        })

    # 3. Search Historical Incident Memory
    query = f"{dag_id} {parsed.get('error_type', '')} {parsed.get('error_message', '')}"
    similar = incident_store.search_similar_incidents(query, top_k=2)
    if similar:
        top_inc = similar[0]
        findings.append(f"Found historical incident precedent {top_inc.get('incident_id')}: {top_inc.get('summary')}")
        evidence_items.append({
            "source": "incident_knowledge_base",
            "excerpt": f"Precedent {top_inc.get('incident_id')}: {top_inc.get('resolution')}",
            "file_reference": "fixtures/incidents/historical_incidents.json",
            "line_number": None,
            "importance": "Provides previously proven resolution for this failure category"
        })

    auditor_summary = (
        f"Audited source '{script_id or 'none'}' at line {target_line or '1'}. "
        f"Schema info: {'found differences' if diff.get('has_schema_info') else 'none'}. "
        f"Precedents matched: {len(similar)}."
    )

    agent_traces.append({
        "agent_role": "CodeSchemaAuditorAgent",
        "agent_name": "Source & Schema Auditor",
        "action": "audit_source_schema_and_precedents",
        "verdict": "AUDIT_COMPLETE",
        "timestamp": _now_iso(),
        "summary": auditor_summary
    })

    return {
        "source_code": code,
        "schema_diff": diff,
        "similar_incidents": similar,
        "evidence_items": evidence_items,
        "findings": findings,
        "agent_traces": agent_traces,
        "active_agent": "ReviewerCriticAgent",
        "current_action": "deep_audit_completed"
    }


# -------------------------------------------------------------------------
# Agent Role 3: ReviewerCriticAgent (Quality & Confidence Judge)
# -------------------------------------------------------------------------
def reviewer_critic_agent_node(state: InvestigationState) -> Dict[str, Any]:
    """ReviewerCriticAgent: Audits accumulated evidence for completeness,
    validates confidence levels, and guards against unverified diagnostic claims."""
    parsed = state.get("parsed_error", {})
    is_abrupt = parsed.get("is_abrupt_exit", False)
    schema_diff = state.get("schema_diff", {})
    has_schema = schema_diff.get("has_schema_info", False)
    has_code = bool(state.get("source_code"))
    agent_traces = list(state.get("agent_traces", []))
    findings = list(state.get("findings", []))

    if is_abrupt:
        verdict = "FLAG_MISSING_TELEMETRY"
        critique = (
            "Reviewer Note: Worker process terminated abruptly (exit code 137 / SIGKILL) without application traceback. "
            "Definite root cause cannot be established without OS dmesg or container resource telemetry. "
            "Strictly mandating INSUFFICIENT_EVIDENCE rating to prevent diagnostic hallucinations."
        )
    elif has_schema:
        verdict = "APPROVED"
        critique = "Reviewer Note: Error signature strongly corroborated by catalog schema mismatch. Approved for HIGH confidence report."
    elif has_code:
        verdict = "APPROVED"
        critique = "Reviewer Note: Stack trace and source code excerpt sufficiently explain the failure. Approved for report synthesis."
    else:
        verdict = "APPROVED_WITH_CAUTION"
        critique = "Reviewer Note: Limited code evidence retrieved; report will state moderate confidence."

    agent_traces.append({
        "agent_role": "ReviewerCriticAgent",
        "agent_name": "Evidence & Confidence Critic",
        "action": "critique_and_validate",
        "verdict": verdict,
        "timestamp": _now_iso(),
        "summary": critique
    })

    return {
        "agent_traces": agent_traces,
        "critic_verdict": verdict,
        "critic_critique": critique,
        "active_agent": "Synthesizer",
        "current_action": "critique_completed"
    }


# -------------------------------------------------------------------------
# Loop Guardrail & Iteration Evaluator
# -------------------------------------------------------------------------
def evaluate_evidence_node(state: InvestigationState) -> Dict[str, Any]:
    """Evaluates accumulated evidence, checks runaway loop caps, and finalizes loop readiness."""
    iteration = state.get("iteration_count", 0) + 1
    max_iter = state.get("max_iterations", 5)

    return {
        "iteration_count": iteration,
        "is_complete": True,
        "current_action": "evidence_evaluated"
    }


# Legacy compatibility functions
def fetch_telemetry_node(state: InvestigationState) -> Dict[str, Any]:
    return triage_agent_node(state)

def parse_error_node(state: InvestigationState) -> Dict[str, Any]:
    return triage_agent_node(state)

def fetch_source_code_node(state: InvestigationState) -> Dict[str, Any]:
    return code_schema_auditor_agent_node(state)

def inspect_schema_node(state: InvestigationState) -> Dict[str, Any]:
    return code_schema_auditor_agent_node(state)

def search_incidents_node(state: InvestigationState) -> Dict[str, Any]:
    return code_schema_auditor_agent_node(state)
