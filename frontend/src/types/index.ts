export type UserRole = 'ENGINEER' | 'LEAD' | 'ADMIN';

export interface UserPublic {
  user_id: string;
  username: string;
  email: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: UserPublic;
}

export interface CommentRecord {
  comment_id: string;
  author: string;
  role: string;
  comment: string;
  created_at: string;
}

export interface AuditLogEntry {
  event_id: string;
  timestamp: string;
  actor: string;
  role: string;
  action: string;
  target?: string;
  details?: string;
}

export interface RunbookEntry {
  incident_id: string;
  dag_id: string;
  failure_category: string;
  summary: string;
  resolution: string;
  resolved_at: string;
  promoted_by?: string;
}

export type TaskStatus = 'success' | 'failed' | 'running' | 'upstream_failed' | 'queued';

export type FailureCategory =
  | 'missing_column'
  | 'schema_mismatch'
  | 'api_timeout'
  | 'invalid_data_type'
  | 'duplicate_records'
  | 'unknown_failure';

export interface TaskInstance {
  task_id: string;
  dag_id: string;
  run_id: string;
  status: TaskStatus;
  start_time: string;
  end_time?: string;
  duration_seconds?: number;
  failure_category?: FailureCategory;
  error_type?: string;
  error_message?: string;
  log_file?: string;
  script_id?: string;
  target_table?: string;
}

export interface PipelineRun {
  run_id: string;
  dag_id: string;
  dag_name: string;
  execution_date: string;
  status: TaskStatus;
  duration_seconds?: number;
  tasks: TaskInstance[];
  has_failure: boolean;
  failure_category?: FailureCategory;
}

export interface RunListResponse {
  total: number;
  runs: PipelineRun[];
}

export interface CategoryMetric {
  category: FailureCategory;
  label: string;
  count: number;
  percentage: number;
}

export interface RecentInvestigationSummary {
  investigation_id: string;
  run_id: string;
  dag_id: string;
  task_id: string;
  failure_category?: FailureCategory;
  status: string;
  created_at: string;
  likely_root_cause?: string;
  confidence?: string;
  root_cause_confidence?: string;
  concise_summary?: string;
  remediation_approval_status?: string;
  lifecycle_status?: string;
}

export interface DashboardStats {
  environment: string;
  total_pipelines: number;
  total_runs: number;
  failed_runs: number;
  successful_runs: number;
  failed_tasks: number;
  investigated_incidents: number;
  unresolved_incidents: number;
  failure_distribution: CategoryMetric[];
  recent_runs: PipelineRun[];
  recent_investigations: RecentInvestigationSummary[];
}

export interface EvidenceItem {
  source: string;
  excerpt: string;
  file_reference?: string;
  line_number?: number;
  importance: string;
}

export interface ToolCallRecord {
  tool_name: string;
  arguments: Record<string, unknown>;
  timestamp: string;
  success: boolean;
  summary: string;
}

export interface AgentTraceRecord {
  agent_role: string;
  agent_name: string;
  action: string;
  verdict?: string;
  timestamp: string;
  summary: string;
}

export interface InvestigationReport {
  environment: string;
  investigation_id: string;
  status: string;
  created_at: string;
  dag_id: string;
  run_id: string;
  task_id: string;
  failure_timestamp: string;
  concise_summary: string;
  observed_errors: string[];
  evidence: EvidenceItem[];
  confirmed_findings: string[];
  likely_root_cause: string;
  root_cause_confidence: 'high' | 'medium' | 'low' | 'insufficient_evidence';
  confidence_explanation: string;
  alternative_hypotheses: string[];
  recommended_checks: string[];
  suggested_fix?: string;
  verification_steps: string[];
  missing_information: string[];
  limitations: string[];
  tools_used: ToolCallRecord[];
  agent_traces?: AgentTraceRecord[];
  remediation_approval_status?: 'pending' | 'approved' | 'rejected';
  remediation_approved_by?: string;
  remediation_approved_at?: string;
  remediation_notes?: string;
  lifecycle_status?: 'open' | 'investigated' | 'resolved' | 'escalated';
  comments?: CommentRecord[];
}

export interface IntegrationItem {
  name: string;
  status: 'NOT_CONNECTED' | 'NOT_CONFIGURED' | 'CONNECTED';
  mode: string;
  required_permissions: string;
  future_auth: string;
}

export interface IntegrationsStatusResponse {
  mode: string;
  description: string;
  llm_provider: {
    active_provider: string;
    gemini_configured: boolean;
    claude_configured: boolean;
    note: string;
  };
  integrations: IntegrationItem[];
}
