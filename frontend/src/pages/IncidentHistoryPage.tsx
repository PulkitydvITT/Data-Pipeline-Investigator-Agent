import React, { useEffect, useState } from 'react';
import { ArrowRight, BookMarked, CheckCircle2, History, Shield, RefreshCw } from 'lucide-react';
import type { AuditLogEntry, RecentInvestigationSummary, RunbookEntry, UserPublic } from '../types';
import { fetchAuditLogs, fetchInvestigationHistory, fetchRunbooks } from '../services/api';

interface IncidentHistoryPageProps {
  currentUser: UserPublic | null;
  onOpenReport: (invId: string) => void;
}

export const IncidentHistoryPage: React.FC<IncidentHistoryPageProps> = ({
  currentUser,
  onOpenReport,
}) => {
  const [activeTab, setActiveTab] = useState<'investigations' | 'runbooks' | 'audit'>('investigations');
  const [investigations, setInvestigations] = useState<RecentInvestigationSummary[]>([]);
  const [runbooks, setRunbooks] = useState<RunbookEntry[]>([]);
  const [auditEvents, setAuditEvents] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const loadHistory = async () => {
    setLoading(true);
    try {
      const [invList, rbRes, auditRes] = await Promise.all([
        fetchInvestigationHistory(),
        fetchRunbooks().catch(() => ({ total: 0, runbooks: [] })),
        fetchAuditLogs().catch(() => ({ total: 0, events: [] })),
      ]);
      setInvestigations(invList);
      setRunbooks(rbRes.runbooks);
      setAuditEvents(auditRes.events);
    } catch (err) {
      console.error('Failed to load history/audit:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchInvestigationHistory(),
      fetchRunbooks().catch(() => ({ total: 0, runbooks: [] })),
      fetchAuditLogs().catch(() => ({ total: 0, events: [] })),
    ])
      .then(([invList, rbRes, auditRes]) => {
        if (!active) return;
        setInvestigations(invList);
        setRunbooks(rbRes.runbooks);
        setAuditEvents(auditRes.events);
      })
      .catch((err) => {
        console.error('Failed to load history/audit:', err);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Incident History & Activity Audit
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Persistent history of AI incident reports and role-governed user activity logs.
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold">
            <button
              onClick={() => setActiveTab('investigations')}
              className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-md cursor-pointer ${
                activeTab === 'investigations'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>Investigations ({investigations.length})</span>
            </button>
            <button
              onClick={() => setActiveTab('runbooks')}
              className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-md cursor-pointer ${
                activeTab === 'runbooks'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <BookMarked className="w-3.5 h-3.5" />
              <span>Runbooks ({runbooks.length})</span>
            </button>
            <button
              onClick={() => setActiveTab('audit')}
              className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-md cursor-pointer ${
                activeTab === 'audit'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Activity Audit Log ({auditEvents.length})</span>
            </button>
          </div>
          <button
            onClick={loadHistory}
            className="p-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-800 cursor-pointer"
            title="Reload logs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {activeTab === 'investigations' ? (
        <div className="rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-400 uppercase tracking-wider font-semibold">
                  <th className="py-3 px-4">Investigation ID</th>
                  <th className="py-3 px-4">Approval / Status</th>
                  <th className="py-3 px-4">DAG ID & Task</th>
                  <th className="py-3 px-4">Run ID</th>
                  <th className="py-3 px-4">Diagnosed Root Cause</th>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {investigations.map((inv) => (
                  <tr
                    key={inv.investigation_id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono font-bold text-blue-600 dark:text-blue-400">
                      {inv.investigation_id}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded text-[11px] font-semibold uppercase ${
                          inv.remediation_approval_status === 'approved'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                            : inv.remediation_approval_status === 'rejected'
                            ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                        }`}
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        <span>{inv.remediation_approval_status || inv.status}</span>
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900 dark:text-white">{inv.dag_id}</div>
                      <div className="text-[11px] text-slate-400 font-mono">{inv.task_id}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-500">{inv.run_id}</td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300 max-w-md truncate">
                      {inv.likely_root_cause || inv.concise_summary}
                    </td>
                    <td className="py-3 px-4 text-slate-500">
                      {inv.created_at ? new Date(inv.created_at).toLocaleString() : '—'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => onOpenReport(inv.investigation_id)}
                        className="inline-flex items-center space-x-1 text-blue-600 hover:text-blue-700 font-semibold cursor-pointer"
                      >
                        <span>View</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : activeTab === 'runbooks' ? (
        <div className="rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-400 uppercase tracking-wider font-semibold">
                  <th className="py-3 px-4">Incident ID</th>
                  <th className="py-3 px-4">DAG ID</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Summary</th>
                  <th className="py-3 px-4">Verified Resolution</th>
                  <th className="py-3 px-4">Saved By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {runbooks.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400 italic">
                      No historical runbooks available yet.
                    </td>
                  </tr>
                ) : (
                  runbooks.map((rb) => (
                    <tr key={rb.incident_id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-mono font-bold text-indigo-600 dark:text-indigo-400">
                        {rb.incident_id}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-800 dark:text-slate-200">
                        {rb.dag_id}
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                          {rb.failure_category}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300 max-w-xs">
                        {rb.summary}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300 max-w-sm">
                        {rb.resolution}
                      </td>
                      <td className="py-3 px-4 text-slate-500">
                        {rb.promoted_by || 'system'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 flex items-center justify-between text-xs text-slate-500">
            <span>
              {currentUser?.role === 'ENGINEER'
                ? `Showing audit actions performed by ${currentUser.username} (Own Actions scope)`
                : 'Showing full system security & operational audit ledger'}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-400 uppercase tracking-wider font-semibold">
                  <th className="py-3 px-4">Event ID</th>
                  <th className="py-3 px-4">Actor & Role</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Target</th>
                  <th className="py-3 px-4">Details</th>
                  <th className="py-3 px-4">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {auditEvents.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400 italic">
                      No audit events recorded yet.
                    </td>
                  </tr>
                ) : (
                  auditEvents.map((ev) => (
                    <tr key={ev.event_id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-4 font-mono text-slate-500">{ev.event_id}</td>
                      <td className="py-2.5 px-4">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">{ev.actor}</span>{' '}
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                          {ev.role}
                        </span>
                      </td>
                      <td className="py-2.5 px-4">
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold ${
                            ev.action === 'ACCESS_DENIED' || ev.action === 'FAILED_LOGIN' || ev.action === 'REMEDIATION_REJECTED'
                              ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300'
                              : 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300'
                          }`}
                        >
                          {ev.action}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 font-mono text-slate-600 dark:text-slate-300">
                        {ev.target || '—'}
                      </td>
                      <td className="py-2.5 px-4 text-slate-500 dark:text-slate-400 max-w-sm truncate">
                        {ev.details || '—'}
                      </td>
                      <td className="py-2.5 px-4 text-slate-400">
                        {new Date(ev.timestamp).toLocaleString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
