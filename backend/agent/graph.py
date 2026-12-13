from typing import Any, Dict, Optional
from langgraph.graph import StateGraph, START, END
from langgraph.checkpoint.memory import MemorySaver
from backend.agent.state import InvestigationState
from backend.agent.nodes import (
    triage_agent_node,
    code_schema_auditor_agent_node,
    reviewer_critic_agent_node,
    evaluate_evidence_node,
    # Legacy aliases
    fetch_telemetry_node,
    parse_error_node,
    fetch_source_code_node,
    inspect_schema_node,
    search_incidents_node,
)
from backend.agent.reporter import generate_structured_report


def should_continue_router(state: InvestigationState) -> str:
    """Conditional edge router: validates loop cap and routes to report generation."""
    if state.get("is_complete", False):
        return "generate_report"

    # Loop guardrail (Week 9): if max iterations reached, force report generation
    if state.get("iteration_count", 0) >= state.get("max_iterations", 5):
        return "generate_report"

    return "generate_report"


# State Checkpointer instance for thread-level session persistence (Week 9)
investigation_checkpointer = MemorySaver()


class CheckpointedAgentWrapper:
    """Enterprise wrapper that transparently manages LangGraph thread session checkpoints."""
    def __init__(self, compiled_graph):
        self._graph = compiled_graph

    def invoke(self, state: Dict[str, Any], config: Optional[Dict[str, Any]] = None, **kwargs) -> Dict[str, Any]:
        conf = dict(config or {})
        configurable = conf.setdefault("configurable", {})
        if "thread_id" not in configurable:
            configurable["thread_id"] = str(state.get("investigation_id") or "investigation_default_session")
        return self._graph.invoke(state, config=conf, **kwargs)

    def get_state(self, config: Dict[str, Any]):
        return self._graph.get_state(config)

    def get_state_history(self, config: Dict[str, Any]):
        return self._graph.get_state_history(config)

    def __getattr__(self, name):
        return getattr(self._graph, name)


def build_investigation_graph(with_checkpointer: bool = True):
    """Constructs and compiles the Multi-Agent LangGraph StateGraph (Weeks 6, 9, 10)."""
    workflow = StateGraph(InvestigationState)

    # Register Multi-Agent Nodes (Week 10)
    workflow.add_node("triage_agent", triage_agent_node)
    workflow.add_node("deep_investigator_agent", code_schema_auditor_agent_node)
    workflow.add_node("reviewer_critic_agent", reviewer_critic_agent_node)
    workflow.add_node("evaluate_evidence", evaluate_evidence_node)
    workflow.add_node("generate_report", generate_structured_report)

    # Connect Edges: Sequential collaborative agent handoffs
    workflow.add_edge(START, "triage_agent")
    workflow.add_edge("triage_agent", "deep_investigator_agent")
    workflow.add_edge("deep_investigator_agent", "reviewer_critic_agent")
    workflow.add_edge("reviewer_critic_agent", "evaluate_evidence")

    # Conditional Routing from evaluate_evidence
    workflow.add_conditional_edges(
        "evaluate_evidence",
        should_continue_router,
        {
            "generate_report": "generate_report"
        }
    )

    workflow.add_edge("generate_report", END)

    # Compile the graph with checkpointer
    if with_checkpointer:
        compiled = workflow.compile(checkpointer=investigation_checkpointer)
        return CheckpointedAgentWrapper(compiled)
    else:
        return workflow.compile()


# Singleton compiled multi-agent graph instance
investigation_agent = build_investigation_graph(with_checkpointer=True)
