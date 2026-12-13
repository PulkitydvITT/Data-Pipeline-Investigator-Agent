from enum import Enum
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field


class ConfidenceLevel(str, Enum):
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"
    INSUFFICIENT_EVIDENCE = "insufficient_evidence"


class InvestigationStatus(str, Enum):
    QUEUED = "queued"
    ANALYZING = "analyzing"
    COMPLETED = "completed"
    FAILED = "failed"


class RemediationApprovalStatus(str, Enum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"


class EvidenceItem(BaseModel):
    source: str = Field(..., description="e.g. 'log_traceback', 'source_code', 'schema_diff'")
    excerpt: str = Field(..., description="The exact observed text or line")
    file_reference: Optional[str] = Field(None, description="Filename or script identifier")
    line_number: Optional[int] = Field(None, description="Verified line number")
    importance: str = Field(..., description="Why this evidence supports the diagnosis")


class ToolCallRecord(BaseModel):
    tool_name: str
    arguments: dict
    timestamp: str
    success: bool
    summary: str


class AgentTraceRecord(BaseModel):
    agent_role: str = Field(..., description="Role title, e.g. 'TriageAgent', 'CodeSchemaAuditorAgent', 'ReviewerCriticAgent'")
    agent_name: str = Field(..., description="Descriptive name")
    action: str = Field(..., description="Action completed by this agent")
    verdict: Optional[str] = Field(None, description="Critique or assessment verdict")
    timestamp: str
    summary: str


class InvestigationReport(BaseModel):
    environment: str = "SYNTHETIC"
    investigation_id: str
    status: InvestigationStatus
    created_at: str
    dag_id: str
    run_id: str
    task_id: str
    failure_timestamp: str

    concise_summary: str
    observed_errors: list[str] = Field(default_factory=list)
    evidence: list[EvidenceItem] = Field(default_factory=list)
    confirmed_findings: list[str] = Field(default_factory=list)

    likely_root_cause: str
    root_cause_confidence: ConfidenceLevel
    confidence_explanation: str

    alternative_hypotheses: list[str] = Field(default_factory=list)
    recommended_checks: list[str] = Field(default_factory=list)
    suggested_fix: Optional[str] = None
    verification_steps: list[str] = Field(default_factory=list)
    missing_information: list[str] = Field(default_factory=list)
    limitations: list[str] = Field(default_factory=list)
    tools_used: list[ToolCallRecord] = Field(default_factory=list)

    # Multi-Agent collaboration trace (Week 10)
    agent_traces: list[AgentTraceRecord] = Field(default_factory=list)

    # Human-in-the-Loop Operational Sign-Off (Week 11)
    remediation_approval_status: RemediationApprovalStatus = RemediationApprovalStatus.PENDING
    remediation_approved_by: Optional[str] = None
    remediation_approved_at: Optional[str] = None
    remediation_notes: Optional[str] = None


class InvestigationCreateRequest(BaseModel):
    run_id: str
    task_id: str


class RemediationDecisionRequest(BaseModel):
    decision: RemediationApprovalStatus
    reviewer_name: str = "Data Platform Lead"
    notes: Optional[str] = "Approved after operational verification."
