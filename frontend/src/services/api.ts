import type {
  DashboardStats,
  RunListResponse,
  PipelineRun,
  IntegrationsStatusResponse,
  InvestigationReport,
  RecentInvestigationSummary,
} from '../types';

const API_BASE = 'http://localhost:8000/api/v1';

export async function fetchHealth(): Promise<{ status: string; environment: string }> {
  const res = await fetch(`${API_BASE}/health`);
  if (!res.ok) throw new Error(`Health check failed: ${res.statusText}`);
  return res.json();
}

export async function fetchDashboard(): Promise<DashboardStats> {
  const res = await fetch(`${API_BASE}/dashboard`);
  if (!res.ok) throw new Error(`Failed to load dashboard: ${res.statusText}`);
  return res.json();
}

export async function fetchRuns(params?: {
  status?: string;
  dag_id?: string;
  search?: string;
}): Promise<RunListResponse> {
  const query = new URLSearchParams();
  if (params?.status) query.set('status', params.status);
  if (params?.dag_id) query.set('dag_id', params.dag_id);
  if (params?.search) query.set('search', params.search);

  const url = `${API_BASE}/runs${query.toString() ? `?${query.toString()}` : ''}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch runs: ${res.statusText}`);
  return res.json();
}

export async function fetchRunDetail(runId: string): Promise<PipelineRun> {
  const res = await fetch(`${API_BASE}/runs/${runId}`);
  if (!res.ok) throw new Error(`Failed to fetch run '${runId}': ${res.statusText}`);
  return res.json();
}

export async function fetchTaskLogs(
  runId: string,
  taskId: string
): Promise<{ run_id: string; task_id: string; log_content: string }> {
  const res = await fetch(`${API_BASE}/runs/${runId}/tasks/${taskId}/logs`);
  if (!res.ok) throw new Error(`Failed to fetch logs: ${res.statusText}`);
  return res.json();
}

export async function fetchSourceCode(
  scriptId: string
): Promise<{ script_id: string; source_code: string; language: string }> {
  const res = await fetch(`${API_BASE}/source/${scriptId}`);
  if (!res.ok) throw new Error(`Failed to fetch source: ${res.statusText}`);
  return res.json();
}

export async function fetchIntegrations(): Promise<IntegrationsStatusResponse> {
  const res = await fetch(`${API_BASE}/integrations/status`);
  if (!res.ok) throw new Error(`Failed to fetch integrations: ${res.statusText}`);
  return res.json();
}

export async function createInvestigation(
  runId: string,
  taskId: string
): Promise<{ investigation_id: string; status: string; report: InvestigationReport }> {
  const res = await fetch(`${API_BASE}/investigations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ run_id: runId, task_id: taskId }),
  });
  if (!res.ok) throw new Error(`Investigation failed: ${res.statusText}`);
  return res.json();
}

export async function fetchInvestigation(investigationId: string): Promise<InvestigationReport> {
  const res = await fetch(`${API_BASE}/investigations/${investigationId}`);
  if (!res.ok) throw new Error(`Failed to load investigation: ${res.statusText}`);
  return res.json();
}

export async function fetchInvestigationHistory(): Promise<RecentInvestigationSummary[]> {
  const res = await fetch(`${API_BASE}/investigations`);
  if (!res.ok) throw new Error(`Failed to load history: ${res.statusText}`);
  return res.json();
}

export async function submitRemediationDecision(
  investigationId: string,
  decision: 'approved' | 'rejected',
  reviewerName: string = 'Lead Data Platform Engineer',
  notes?: string
): Promise<{ investigation_id: string; remediation_approval_status: string; report?: InvestigationReport }> {
  const res = await fetch(`${API_BASE}/investigations/${investigationId}/remediation`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ decision, reviewer_name: reviewerName, notes }),
  });
  if (!res.ok) throw new Error(`Failed to submit remediation decision: ${res.statusText}`);
  return res.json();
}
