import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  GitBranch,
  Layers,
  ArrowRight,
  Clock,
  Sparkles,
  BarChart3,
  RefreshCw,
  Check,
} from 'lucide-react';
import type { DashboardStats, PipelineRun } from '../types';

interface DashboardPageProps {
  stats: DashboardStats | null;
  loading: boolean;
  onRefresh: () => void;
  onSelectRun: (runId: string, taskId?: string) => void;
  onNavigateRuns: () => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  stats,
  loading,
  onRefresh,
  onSelectRun,
  onNavigateRuns,
}) => {
  const [justRefreshed, setJustRefreshed] = useState(false);

  const handleRefreshClick = () => {
    onRefresh();
    setJustRefreshed(true);
    setTimeout(() => setJustRefreshed(false), 1500);
  };
  if (loading && !stats) {
    return (
      <div className="flex flex-col items-center justify-center py-24 space-y-4 text-slate-500">
        <RefreshCw className="w-8 h-8 animate-spin text-blue-500" />
        <p className="text-sm">Fetching metrics from synthetic backend...</p>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="p-8 text-center text-slate-500 dark:text-slate-400">
        Failed to load dashboard data. Ensure backend is running on port 8000.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Banner & Refresh */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Operational Overview
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Real-time telemetry and incident triage across Airflow DAG executions.
          </p>
        </div>
        <button
          onClick={handleRefreshClick}
          className="inline-flex items-center space-x-2 px-3 py-2 text-xs font-medium rounded-lg bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 shadow-xs cursor-pointer transition-all active:scale-95"
        >
          {justRefreshed ? (
            <Check className="w-3.5 h-3.5 text-emerald-500 animate-in fade-in" />
          ) : (
            <RefreshCw className={`w-3.5 h-3.5 text-slate-500 ${loading ? 'animate-spin' : ''}`} />
          )}
          <span>{justRefreshed ? 'Updated!' : 'Refresh Metrics'}</span>
        </button>
      </div>

      {/* KPI Metric Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {/* Total Pipelines */}
        <div className="p-4 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium mb-1">
            <span>Pipelines</span>
            <GitBranch className="w-4 h-4 text-blue-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white">{stats.total_pipelines}</div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Distinct DAGs</p>
        </div>

        {/* Total Runs */}
        <div className="p-4 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium mb-1">
            <span>Total Runs</span>
            <Layers className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white">{stats.total_runs}</div>
          <p className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1">
            {stats.successful_runs} successful
          </p>
        </div>

        {/* Failed Runs */}
        <div className="p-4 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium mb-1">
            <span>Failed Runs</span>
            <AlertTriangle className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-2xl font-bold text-rose-600 dark:text-rose-400">{stats.failed_runs}</div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Requires review</p>
        </div>

        {/* Failed Tasks */}
        <div className="p-4 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium mb-1">
            <span>Failed Tasks</span>
            <AlertTriangle className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">{stats.failed_tasks}</div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Task-level count</p>
        </div>

        {/* Investigated */}
        <div className="p-4 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium mb-1">
            <span>Investigated</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white">
            {stats.investigated_incidents}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">AI reports built</p>
        </div>

        {/* Unresolved */}
        <div className="p-4 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium mb-1">
            <span>Unresolved</span>
            <Clock className="w-4 h-4 text-purple-500" />
          </div>
          <div className="text-2xl font-bold text-purple-600 dark:text-purple-400">
            {stats.unresolved_incidents}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Awaiting triage</p>
        </div>
      </div>

      {/* Grid: Failure Distribution + Recent Investigations */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Failure Distribution by Category */}
        <div className="lg:col-span-2 p-5 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <BarChart3 className="w-4 h-4 text-blue-500" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Failure Distribution by Category
              </h3>
            </div>
            <span className="text-xs text-slate-400">6 Synthetic Failure Types</span>
          </div>

          <div className="space-y-3 pt-2">
            {stats.failure_distribution.map((metric) => (
              <div key={metric.category} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    {metric.label}
                  </span>
                  <span className="text-slate-500 dark:text-slate-400 font-mono">
                    {metric.count} run{metric.count > 1 ? 's' : ''} ({metric.percentage}%)
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-700/60 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-blue-600 dark:bg-blue-500 transition-all duration-500"
                    style={{ width: `${metric.percentage}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recent AI Investigations */}
        <div className="p-5 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Sparkles className="w-4 h-4 text-purple-500" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Recent AI Investigations
              </h3>
            </div>
            <span className="text-xs px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300 font-medium">
              Persisted
            </span>
          </div>

          <div className="space-y-3">
            {stats.recent_investigations.map((inv) => (
              <div
                key={inv.investigation_id}
                className="p-3 rounded-lg border border-slate-100 dark:border-slate-700/60 bg-slate-50/70 dark:bg-slate-900/40 space-y-1.5"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                    {inv.investigation_id}
                  </span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold uppercase text-[10px]">
                    {inv.status}
                  </span>
                </div>
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  {inv.dag_id} / {inv.task_id}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                  {inv.likely_root_cause}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Pipeline Runs Table */}
      <div className="p-5 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Recent Pipeline Executions
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Live status and quick failure investigation launcher
            </p>
          </div>
          <button
            onClick={onNavigateRuns}
            className="inline-flex items-center space-x-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
          >
            <span>View all runs</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-400 dark:text-slate-500 uppercase tracking-wider font-semibold">
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">DAG Identifier</th>
                <th className="py-2.5 px-3">Run ID</th>
                <th className="py-2.5 px-3">Execution Date</th>
                <th className="py-2.5 px-3">Duration</th>
                <th className="py-2.5 px-3">Failure Category</th>
                <th className="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {stats.recent_runs.map((run: PipelineRun) => {
                const failedTask = run.tasks.find((t) => t.status === 'failed');
                return (
                  <tr
                    key={run.run_id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-3">
                      {run.status === 'failed' ? (
                        <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300">
                          <AlertTriangle className="w-3 h-3 text-rose-500" />
                          <span>FAILED</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                          <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                          <span>SUCCESS</span>
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 font-medium text-slate-900 dark:text-white">
                      {run.dag_id}
                      <div className="text-[11px] text-slate-400 font-normal">{run.dag_name}</div>
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-600 dark:text-slate-400">
                      {run.run_id}
                    </td>
                    <td className="py-3 px-3 text-slate-500">
                      {new Date(run.execution_date).toLocaleString()}
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-600 dark:text-slate-400">
                      {run.duration_seconds}s
                    </td>
                    <td className="py-3 px-3">
                      {run.failure_category ? (
                        <span className="inline-block px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                          {run.failure_category}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right">
                      {run.status === 'failed' ? (
                        <button
                          onClick={() => onSelectRun(run.run_id, failedTask?.task_id)}
                          className="inline-flex items-center space-x-1 px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs shadow-xs transition-colors cursor-pointer"
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>Investigate</span>
                        </button>
                      ) : (
                        <button
                          onClick={() => onSelectRun(run.run_id)}
                          className="text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 font-medium text-xs cursor-pointer"
                        >
                          View Details
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
