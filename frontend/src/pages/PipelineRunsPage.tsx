import React, { useState } from 'react';
import {
  Search,
  Filter,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  RefreshCw,
  FolderOpen,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import type { PipelineRun } from '../types';

interface PipelineRunsPageProps {
  runs: PipelineRun[];
  loading: boolean;
  onRefresh: () => void;
  onSelectRun: (runId: string, taskId?: string) => void;
}

export const PipelineRunsPage: React.FC<PipelineRunsPageProps> = ({
  runs,
  loading,
  onRefresh,
  onSelectRun,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'failed' | 'success'>('all');
  const [expandedRunId, setExpandedRunId] = useState<string | null>(null);

  const filteredRuns = runs.filter((run) => {
    const matchesSearch =
      run.dag_id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      run.run_id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      run.dag_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (run.failure_category && run.failure_category.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesStatus =
      statusFilter === 'all' ? true : run.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Pipeline Executions
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Search, filter, and drill into synthetic Airflow DAG execution logs and task states.
          </p>
        </div>
        <button
          onClick={onRefresh}
          className="inline-flex items-center space-x-2 px-3 py-2 text-xs font-medium rounded-lg bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 shadow-xs cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Reload Runs</span>
        </button>
      </div>

      <div className="p-4 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="relative w-full md:w-96">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search DAG ID, run ID, or failure type..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-blue-500 transition-all"
          />
        </div>

        <div className="flex items-center space-x-2 w-full md:w-auto">
          <Filter className="w-4 h-4 text-slate-400" />
          <span className="text-xs font-medium text-slate-500">Status:</span>
          {(['all', 'failed', 'success'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-all cursor-pointer ${
                statusFilter === st
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        {filteredRuns.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <FolderOpen className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
            <h4 className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              No matching pipeline runs found
            </h4>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Try adjusting your search criteria or clearing active filters to see all available pipeline executions.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-400 dark:text-slate-500 uppercase tracking-wider font-semibold">
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">DAG ID & Description</th>
                  <th className="py-3 px-4">Run ID</th>
                  <th className="py-3 px-4">Task Breakdown</th>
                  <th className="py-3 px-4">Execution Time</th>
                  <th className="py-3 px-4">Duration</th>
                  <th className="py-3 px-4">Failure Category</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredRuns.map((run) => {
                  const failedTask = run.tasks.find((t) => t.status === 'failed');
                  const isExpanded = expandedRunId === run.run_id;
                  return (
                    <React.Fragment key={run.run_id}>
                      <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-3 px-4">
                          <div className="flex items-center space-x-2">
                            <button
                              type="button"
                              onClick={() => setExpandedRunId(isExpanded ? null : run.run_id)}
                              className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400 cursor-pointer"
                              title="Toggle task breakdown"
                            >
                              {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                            </button>
                            {run.status === 'failed' ? (
                              <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded text-[11px] font-semibold bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300">
                                <AlertTriangle className="w-3 h-3 text-rose-500" />
                                <span>FAILED</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded text-[11px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                                <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                                <span>SUCCESS</span>
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {run.dag_id}
                          </div>
                          <div className="text-[11px] text-slate-400">{run.dag_name}</div>
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400">
                          {run.run_id}
                        </td>
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => setExpandedRunId(isExpanded ? null : run.run_id)}
                            className="flex items-center space-x-1.5 cursor-pointer hover:underline"
                          >
                            {run.tasks.map((task) => (
                              <span
                                key={task.task_id}
                                title={`${task.task_id} (${task.status})`}
                                className={`w-2.5 h-2.5 rounded-full ${
                                  task.status === 'success'
                                    ? 'bg-emerald-500'
                                    : task.status === 'failed'
                                    ? 'bg-rose-500 ring-2 ring-rose-300 dark:ring-rose-800'
                                    : 'bg-slate-300 dark:bg-slate-600'
                                }`}
                              />
                            ))}
                            <span className="text-[11px] text-slate-400 ml-1">
                              {run.tasks.length} task{run.tasks.length > 1 ? 's' : ''}
                            </span>
                          </button>
                        </td>
                        <td className="py-3 px-4 text-slate-500">
                          {new Date(run.execution_date).toLocaleString()}
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400">
                          {run.duration_seconds}s
                        </td>
                        <td className="py-3 px-4">
                          {run.failure_category ? (
                            <span className="inline-block px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                              {run.failure_category}
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          {run.status === 'failed' ? (
                            <button
                              onClick={() => onSelectRun(run.run_id, failedTask?.task_id)}
                              className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs shadow-xs transition-colors cursor-pointer"
                            >
                              <Sparkles className="w-3 h-3" />
                              <span>Investigate</span>
                            </button>
                          ) : (
                            <button
                              onClick={() => onSelectRun(run.run_id)}
                              className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 font-medium text-xs cursor-pointer"
                            >
                              Details
                            </button>
                          )}
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className="bg-slate-50/70 dark:bg-slate-900/40">
                          <td colSpan={8} className="px-6 py-3">
                            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                              Task Instances for {run.run_id}
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                              {run.tasks.map((task) => (
                                <div
                                  key={task.task_id}
                                  className="p-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-between"
                                >
                                  <div>
                                    <div className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                                      {task.task_id}
                                    </div>
                                    <div className="text-[11px] text-slate-400">
                                      Script: {task.script_id || 'N/A'} {task.error_type ? `• ${task.error_type}` : ''}
                                    </div>
                                  </div>
                                  <span
                                    className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                      task.status === 'failed'
                                        ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                                        : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                    }`}
                                  >
                                    {task.status}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
