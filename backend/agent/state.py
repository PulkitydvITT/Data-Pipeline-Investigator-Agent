from typing import TypedDict, Optional, List, Dict, Any


class InvestigationState(TypedDict):
    """LangGraph State object passed across all nodes in the multi-agent investigation graph."""
    investigation_id: str
    run_id: str
    task_id: str
    dag_id: str
    
    logs: str
    source_script_id: Optional[str]
    source_code: Optional[str]
    
    parsed_error: Dict[str, Any]
    schema_diff: Dict[str, Any]
    similar_incidents: List[Dict[str, Any]]
    
    evidence_items: List[Dict[str, Any]]
    findings: List[str]
    
    agent_traces: List[Dict[str, Any]]
    active_agent: str
    critic_verdict: Optional[str]
    critic_critique: Optional[str]

    remediation_approval_status: str
    remediation_approved_by: Optional[str]
    remediation_approved_at: Optional[str]
    remediation_notes: Optional[str]

    iteration_count: int
    max_iterations: int
    current_action: str
    is_complete: bool
    
    final_report: Optional[Dict[str, Any]]
