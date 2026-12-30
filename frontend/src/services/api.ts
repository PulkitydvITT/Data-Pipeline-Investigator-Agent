import type {
  AuthResponse,
  AuditLogEntry,
  CommentRecord,
  DashboardStats,
  IntegrationsStatusResponse,
  InvestigationReport,
  PipelineRun,
  RecentInvestigationSummary,
  RunListResponse,
  RunbookEntry,
  UserPublic,
  UserRole,
} from '../types';

const API_BASE = 'http://127.0.0.1:8000/api/v1';
const TOKEN_KEY = 'pi_auth_token';

let onUnauthorizedCallback: (() => void) | null = null;

export function setOnUnauthorized(cb: () => void) {
  onUnauthorizedCallback = cb;
}

export function getAuthToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setAuthToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearAuthToken() {
  localStorage.removeItem(TOKEN_KEY);
}

async function authFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const token = getAuthToken();
  const headers = new Headers(options.headers || {});
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  const res = await fetch(url, { ...options, headers });
  if (res.status === 401 && onUnauthorizedCallback) {
    clearAuthToken();
    onUnauthorizedCallback();
  }
  return res;
}

async function parseErrorDetail(res: Response, fallback: string): Promise<string> {
  try {
    const data = await res.json();
    if (data?.detail) return String(data.detail);
  } catch {
  }
  return `${fallback}: ${res.statusText}`;
}

export async function fetchHealth(): Promise<{ status: string; environment: string }> {
  const res = await fetch(`${API_BASE}/health`);
  if (!res.ok) throw new Error(`Health check failed: ${res.statusText}`);
  return res.json();
}

export async function loginUser(email: string, password: string): Promise<AuthResponse> {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw new Error(await parseErrorDetail(res, 'Login failed'));
  const data: AuthResponse = await res.json();
  setAuthToken(data.access_token);
  return data;
}

export async function registerUser(
  username: string,
  email: string,
  password: string
): Promise<{ message: string; user: UserPublic }> {
  const res = await fetch(`${API_BASE}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, email, password }),
  });
  if (!res.ok) throw new Error(await parseErrorDetail(res, 'Registration failed'));
  return res.json();
}

export async function fetchCurrentUser(): Promise<UserPublic> {
  const res = await authFetch(`${API_BASE}/auth/me`);
  if (!res.ok) throw new Error(await parseErrorDetail(res, 'Session expired'));
  return res.json();
}

export async function fetchDashboard(): Promise<DashboardStats> {
  const res = await authFetch(`${API_BASE}/dashboard`);
  if (!res.ok) throw new Error(await parseErrorDetail(res, 'Failed to load dashboard'));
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
  const res = await authFetch(url);
  if (!res.ok) throw new Error(await parseErrorDetail(res, 'Failed to fetch runs'));
  return res.json();
}

export async function fetchRunDetail(runId: string): Promise<PipelineRun> {
  const res = await authFetch(`${API_BASE}/runs/${runId}`);
  if (!res.ok) throw new Error(await parseErrorDetail(res, `Failed to fetch run '${runId}'`));
  return res.json();
}

export async function fetchTaskLogs(
  runId: string,
  taskId: string
): Promise<{ run_id: string; task_id: string; log_content: string }> {
  const res = await authFetch(`${API_BASE}/runs/${runId}/tasks/${taskId}/logs`);
  if (!res.ok) throw new Error(await parseErrorDetail(res, 'Failed to fetch logs'));
  return res.json();
}

export async function fetchSourceCode(
  scriptId: string
): Promise<{ script_id: string; source_code: string; language: string }> {
  const res = await authFetch(`${API_BASE}/source/${scriptId}`);
  if (!res.ok) throw new Error(await parseErrorDetail(res, 'Failed to fetch source'));
  return res.json();
}

export async function fetchIntegrations(): Promise<IntegrationsStatusResponse> {
  const res = await authFetch(`${API_BASE}/integrations/status`);
  if (!res.ok) throw new Error(await parseErrorDetail(res, 'Failed to fetch integrations'));
  return res.json();
}

export async function createInvestigation(
  runId: string,
  taskId: string
): Promise<{ investigation_id: string; status: string; report: InvestigationReport }> {
  const res = await authFetch(`${API_BASE}/investigations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ run_id: runId, task_id: taskId }),
  });
  if (!res.ok) throw new Error(await parseErrorDetail(res, 'Investigation failed'));
  return res.json();
}

export async function fetchInvestigation(investigationId: string): Promise<InvestigationReport> {
  const res = await authFetch(`${API_BASE}/investigations/${investigationId}`);
  if (!res.ok) throw new Error(await parseErrorDetail(res, 'Failed to load investigation'));
  return res.json();
}

export async function fetchInvestigationHistory(): Promise<RecentInvestigationSummary[]> {
  const res = await authFetch(`${API_BASE}/investigations`);
  if (!res.ok) throw new Error(await parseErrorDetail(res, 'Failed to load history'));
  return res.json();
}

export async function submitRemediationDecision(
  investigationId: string,
  decision: 'approved' | 'rejected',
  reviewerName?: string,
  notes?: string
): Promise<{
  investigation_id: string;
  remediation_approval_status: string;
  remediation_approved_by?: string;
  remediation_approved_at?: string;
  report?: InvestigationReport;
}> {
  const res = await authFetch(`${API_BASE}/investigations/${investigationId}/remediation`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ decision, reviewer_name: reviewerName, notes }),
  });
  if (!res.ok) throw new Error(await parseErrorDetail(res, 'Failed to submit remediation decision'));
  return res.json();
}

export async function addInvestigationComment(
  investigationId: string,
  comment: string
): Promise<CommentRecord> {
  const res = await authFetch(`${API_BASE}/investigations/${investigationId}/comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ comment }),
  });
  if (!res.ok) throw new Error(await parseErrorDetail(res, 'Failed to post comment'));
  return res.json();
}

export async function updateIncidentLifecycleStatus(
  investigationId: string,
  lifecycleStatus: 'open' | 'investigated' | 'resolved' | 'escalated',
  notes?: string
): Promise<{ investigation_id: string; lifecycle_status: string; status: string }> {
  const res = await authFetch(`${API_BASE}/investigations/${investigationId}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ lifecycle_status: lifecycleStatus, notes }),
  });
  if (!res.ok) throw new Error(await parseErrorDetail(res, 'Failed to update lifecycle status'));
  return res.json();
}

export async function fetchRunbooks(): Promise<{ total: number; runbooks: RunbookEntry[] }> {
  const res = await authFetch(`${API_BASE}/runbooks`);
  if (!res.ok) throw new Error(await parseErrorDetail(res, 'Failed to fetch runbooks'));
  return res.json();
}

export async function saveToRunbooks(payload: {
  dag_id: string;
  failure_category: string;
  summary: string;
  resolution: string;
}): Promise<{ message: string; runbook: RunbookEntry }> {
  const res = await authFetch(`${API_BASE}/runbooks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await parseErrorDetail(res, 'Failed to save runbook'));
  return res.json();
}

export async function fetchAuditLogs(action?: string): Promise<{ total: number; events: AuditLogEntry[] }> {
  const qs = action ? `?action=${encodeURIComponent(action)}` : '';
  const res = await authFetch(`${API_BASE}/audit-logs${qs}`);
  if (!res.ok) throw new Error(await parseErrorDetail(res, 'Failed to fetch audit logs'));
  return res.json();
}

export async function fetchAdminUsers(): Promise<UserPublic[]> {
  const res = await authFetch(`${API_BASE}/admin/users`);
  if (!res.ok) throw new Error(await parseErrorDetail(res, 'Failed to fetch users'));
  return res.json();
}

export async function updateAdminUserRole(userId: string, role: UserRole): Promise<UserPublic> {
  const res = await authFetch(`${API_BASE}/admin/users/${userId}/role`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role }),
  });
  if (!res.ok) throw new Error(await parseErrorDetail(res, 'Failed to update user role'));
  return res.json();
}

export async function updateAdminUserStatus(userId: string, isActive: boolean): Promise<UserPublic> {
  const res = await authFetch(`${API_BASE}/admin/users/${userId}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ is_active: isActive }),
  });
  if (!res.ok) throw new Error(await parseErrorDetail(res, 'Failed to update user status'));
  return res.json();
}

export async function updateAdminAiConfig(
  llmProvider: 'gemini' | 'claude' | 'offline'
): Promise<{ status: string; llm_provider: string }> {
  const res = await authFetch(`${API_BASE}/admin/config`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ llm_provider: llmProvider }),
  });
  if (!res.ok) throw new Error(await parseErrorDetail(res, 'Failed to update AI provider'));
  return res.json();
}
