from typing import TypedDict, Optional, List, Dict, Any


class InvestigationState(TypedDict):
    """LangGraph State object passed across all nodes in the multi-agent investigation graph."""
    investigation_id: str
    run_id: str
    task_id: str
    dag_id: str
    
    # Telemetry and raw artifacts
    logs: str
    source_script_id: Optional[str]
    source_code: Optional[str]
    
    # Structured analysis
    parsed_error: Dict[str, Any]
    schema_diff: Dict[str, Any]
    similar_incidents: List[Dict[str, Any]]
    
    # Evidence accumulation
    evidence_items: List[Dict[str, Any]]
    findings: List[str]
    
    # Multi-Agent Coordination & Traces (Week 10)
    agent_traces: List[Dict[str, Any]]
    active_agent: str
    critic_verdict: Optional[str]
    critic_critique: Optional[str]

    # Human-in-the-Loop Operational Sign-Off (Week 11)
    remediation_approval_status: str
    remediation_approved_by: Optional[str]
    remediation_approved_at: Optional[str]
    remediation_notes: Optional[str]

    # Control flow & loop guardrails (Week 9)
    iteration_count: int
    max_iterations: int
    current_action: str
    is_complete: bool
    
    # Final generated report
    final_report: Optional[Dict[str, Any]]
