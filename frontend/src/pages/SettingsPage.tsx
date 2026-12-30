import React, { useEffect, useState } from 'react';
import {
  ShieldAlert,
  Cpu,
  Layers,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Users,
} from 'lucide-react';
import {
  fetchAdminUsers,
  fetchIntegrations,
  updateAdminAiConfig,
  updateAdminUserRole,
  updateAdminUserStatus,
} from '../services/api';
import type { IntegrationsStatusResponse, UserPublic, UserRole } from '../types';

interface SettingsPageProps {
  currentUser: UserPublic | null;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({ currentUser }) => {
  const [data, setData] = useState<IntegrationsStatusResponse | null>(null);
  const [users, setUsers] = useState<UserPublic[]>([]);
  const [loading, setLoading] = useState(true);
  const [adminMsg, setAdminMsg] = useState<string | null>(null);
  const [providerMsg, setProviderMsg] = useState<{ text: string; isWarning: boolean } | null>(null);

  const isAdmin = currentUser?.role === 'ADMIN';

  useEffect(() => {
    let active = true;
    const fetchAll = async () => {
      try {
        const integ = await fetchIntegrations();
        if (!active) return;
        setData(integ);
        if (isAdmin) {
          const userList = await fetchAdminUsers();
          if (active) setUsers(userList);
        }
      } catch (err) {
        console.error('Failed to load settings:', err);
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchAll();
    return () => {
      active = false;
    };
  }, [isAdmin]);

  const handleRoleChange = async (userId: string, newRole: UserRole) => {
    try {
      const updated = await updateAdminUserRole(userId, newRole);
      setUsers((prev) => prev.map((u) => (u.user_id === userId ? updated : u)));
      setAdminMsg(`Updated ${updated.username} role to ${updated.role}.`);
    } catch (err: any) {
      setAdminMsg(err?.message || 'Failed to update role.');
    }
  };

  const handleStatusToggle = async (user: UserPublic) => {
    try {
      const updated = await updateAdminUserStatus(user.user_id, !user.is_active);
      setUsers((prev) => prev.map((u) => (u.user_id === user.user_id ? updated : u)));
      setAdminMsg(`${updated.username} is now ${updated.is_active ? 'Active' : 'Disabled'}.`);
    } catch (err: any) {
      setAdminMsg(err?.message || 'Failed to toggle user status.');
    }
  };

  const handleSwitchProvider = async (provider: 'gemini' | 'claude' | 'offline') => {
    try {
      const res = await updateAdminAiConfig(provider);
      setData((prev) =>
        prev
          ? { ...prev, llm_provider: { ...prev.llm_provider, active_provider: res.llm_provider } }
          : prev
      );
      const missingKey =
        (provider === 'claude' && !data?.llm_provider.claude_configured) ||
        (provider === 'gemini' && !data?.llm_provider.gemini_configured);
      setProviderMsg({
        isWarning: missingKey,
        text: missingKey
          ? `Active provider set to '${res.llm_provider}', but its API key is not configured — new investigations will fall back to offline deterministic rules.`
          : `Active provider set to '${res.llm_provider}'. Applies to new investigations.`,
      });
    } catch (err: any) {
      setProviderMsg({ isWarning: true, text: err?.message || 'Failed to switch AI provider.' });
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Settings, Governance & Integrations
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Security parameters, AI provider mode, production adapter readiness, and Admin user access control.
        </p>
      </div>

      <div className="p-5 rounded-xl border border-amber-300 dark:border-amber-700/60 bg-amber-50/70 dark:bg-amber-950/30 space-y-2">
        <div className="flex items-center space-x-2 text-amber-800 dark:text-amber-300 font-semibold text-sm">
          <ShieldAlert className="w-5 h-5 text-amber-600 dark:text-amber-400" />
          <span>Active Prototype Environment: SYNTHETIC DATA MODE</span>
        </div>
        <p className="text-xs text-amber-700/90 dark:text-amber-300/80 leading-relaxed">
          The application is strictly operating using synthetic data fixtures. No connections are made to company
          production servers, internal Airflow databases, or private GitHub repositories.
        </p>
      </div>

      {adminMsg && (
        <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-xs text-blue-700 dark:text-blue-300">
          {adminMsg}
        </div>
      )}

      {isAdmin ? (
        <div className="p-5 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <div className="flex items-center space-x-2.5">
            <Users className="w-5 h-5 text-purple-500" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Administrator: User & Role Management
              </h3>
              <p className="text-xs text-slate-400">
                Assign ENGINEER, LEAD, or ADMIN roles and manage account activation.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-400 uppercase font-semibold">
                  <th className="py-2.5 px-3">Username</th>
                  <th className="py-2.5 px-3">Email</th>
                  <th className="py-2.5 px-3">Role</th>
                  <th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {users.map((u) => (
                  <tr key={u.user_id}>
                    <td className="py-2.5 px-3 font-semibold text-slate-800 dark:text-slate-200">
                      {u.username}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-500">{u.email}</td>
                    <td className="py-2.5 px-3">
                      <select
                        value={u.role}
                        onChange={(e) => handleRoleChange(u.user_id, e.target.value as UserRole)}
                        className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold"
                      >
                        <option value="ENGINEER">ENGINEER</option>
                        <option value="LEAD">LEAD</option>
                        <option value="ADMIN">ADMIN</option>
                      </select>
                    </td>
                    <td className="py-2.5 px-3">
                      <button
                        onClick={() => handleStatusToggle(u)}
                        disabled={u.user_id === currentUser?.user_id}
                        title={
                          u.user_id === currentUser?.user_id
                            ? 'You cannot disable your own account'
                            : 'Toggle account status'
                        }
                        className={`px-2.5 py-1 rounded text-[11px] font-bold disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer ${
                          u.is_active
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                            : 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300'
                        }`}
                      >
                        {u.is_active ? 'Active' : 'Disabled'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="p-4 rounded-xl bg-slate-100/70 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center space-x-2.5">
            <Users className="w-4 h-4 text-slate-400" />
            <span>
              <strong>User & Role Management</strong> is restricted to the <strong>ADMIN</strong> role (your current role: <strong>{currentUser?.role}</strong>).
            </span>
          </div>
        </div>
      )}

      <div className="p-5 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center space-x-2.5">
            <Cpu className="w-5 h-5 text-blue-500" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                AI Investigation Engine Configuration
              </h3>
              <p className="text-xs text-slate-400">
                Credentials remain strictly on the server; Administrators can switch active mode.
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            {isAdmin ? (
              (['gemini', 'claude', 'offline'] as const).map((prov) => (
                <button
                  key={prov}
                  onClick={() => handleSwitchProvider(prov)}
                  className={`px-2.5 py-1 rounded text-xs font-mono font-bold uppercase cursor-pointer ${
                    data?.llm_provider.active_provider === prov
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {prov}
                </button>
              ))
            ) : (
              <span className="text-xs font-mono font-bold uppercase px-2.5 py-1 rounded bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300">
                {data?.llm_provider.active_provider || 'gemini'}
              </span>
            )}
          </div>
        </div>

        {providerMsg && (
          <div
            className={`p-3 rounded-lg border text-xs ${
              providerMsg.isWarning
                ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300'
                : 'bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300'
            }`}
          >
            {providerMsg.text}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50/50 dark:bg-slate-900/40 space-y-2">
            <div className="flex items-center justify-between text-xs font-medium">
              <span className="text-slate-700 dark:text-slate-300">Google Gemini</span>
              {data?.llm_provider.gemini_configured ? (
                <span className="text-emerald-600 dark:text-emerald-400 inline-flex items-center space-x-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Configured</span>
                </span>
              ) : (
                <span className="text-slate-400 inline-flex items-center space-x-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>Not configured</span>
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500">
              Offline deterministic fallback remains active whenever API is unreachable.
            </p>
          </div>

          <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50/50 dark:bg-slate-900/40 space-y-2">
            <div className="flex items-center justify-between text-xs font-medium">
              <span className="text-slate-700 dark:text-slate-300">Anthropic Claude</span>
              {data?.llm_provider.claude_configured ? (
                <span className="text-emerald-600 dark:text-emerald-400 inline-flex items-center space-x-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Configured</span>
                </span>
              ) : (
                <span className="text-slate-400 inline-flex items-center space-x-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>Not configured</span>
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500">
              Configured via server-side .env environment variables.
            </p>
          </div>
        </div>
      </div>

      <div className="p-5 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex items-center space-x-2.5">
          <Layers className="w-5 h-5 text-purple-500" />
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Target Integration Readiness Matrix
            </h3>
            <p className="text-xs text-slate-400">
              Prerequisites and permission boundaries required for future production telemetry access.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="py-6 flex justify-center text-slate-400">
            <RefreshCw className="w-5 h-5 animate-spin" />
          </div>
        ) : (
          <div className="space-y-3 pt-2">
            {data?.integrations.map((item, idx) => (
              <div
                key={idx}
                className="p-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/40 dark:bg-slate-900/40 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <div className="font-semibold text-xs text-slate-900 dark:text-white">
                    {item.name}
                  </div>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                    {item.status} ({item.mode})
                  </span>
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-400">
                  <span className="font-medium text-slate-700 dark:text-slate-300">Required Permissions: </span>
                  {item.required_permissions}
                </div>
                <div className="text-[11px] text-slate-500 font-mono">
                  Future Auth Scheme: {item.future_auth}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
