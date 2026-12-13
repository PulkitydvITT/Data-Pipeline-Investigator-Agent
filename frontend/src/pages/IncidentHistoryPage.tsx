import React from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import type { RecentInvestigationSummary } from '../types';

interface IncidentHistoryPageProps {
  investigations: RecentInvestigationSummary[];
  onOpenReport: (invId: string) => void;
}

export const IncidentHistoryPage: React.FC<IncidentHistoryPageProps> = ({
  investigations,
  onOpenReport,
}) => {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Incident Investigation History
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Persistent audit log of diagnosed data pipeline failures and generated AI incident reports.
        </p>
      </div>

      {/* History Table */}
      <div className="rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-400 uppercase tracking-wider font-semibold">
                <th className="py-3 px-4">Investigation ID</th>
                <th className="py-3 px-4">Status</th>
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
                    <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                      <span>{inv.status.toUpperCase()}</span>
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-semibold text-slate-900 dark:text-white">{inv.dag_id}</div>
                    <div className="text-[11px] text-slate-400 font-mono">{inv.task_id}</div>
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-500">{inv.run_id}</td>
                  <td className="py-3 px-4 text-slate-700 dark:text-slate-300 max-w-xs truncate">
                    {inv.likely_root_cause}
                  </td>
                  <td className="py-3 px-4 text-slate-500">
                    {new Date(inv.created_at).toLocaleString()}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      onClick={() => onOpenReport(inv.investigation_id)}
                      className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-600 hover:text-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 dark:hover:bg-blue-600 font-medium text-xs transition-colors cursor-pointer"
                    >
                      <span>Reopen Report</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
