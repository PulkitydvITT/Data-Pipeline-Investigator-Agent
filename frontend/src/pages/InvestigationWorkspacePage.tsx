import React, { useEffect, useState } from 'react';
import {
  FileCode,
  Terminal,
  AlertTriangle,
  RefreshCw,
  ArrowLeft,
  Bot,
} from 'lucide-react';
import type { PipelineRun, InvestigationReport } from '../types';
import { fetchTaskLogs, fetchSourceCode, createInvestigation } from '../services/api';

interface InvestigationWorkspacePageProps {
  selectedRun: PipelineRun | null;
  selectedTaskId?: string;
  onBack: () => void;
  onNavigateReport: (report?: InvestigationReport) => void;
}

export const InvestigationWorkspacePage: React.FC<InvestigationWorkspacePageProps> = ({
  selectedRun,
  selectedTaskId,
  onBack,
  onNavigateReport,
}) => {
  const [activeTab, setActiveTab] = useState<'logs' | 'source'>('logs');
  const [logs, setLogs] = useState<string>('');
  const [sourceCode, setSourceCode] = useState<string>('');
  const [loadingContent, setLoadingContent] = useState(false);
  const [investigating, setInvestigating] = useState(false);
  const [investigationError, setInvestigationError] = useState<string | null>(null);

  const failedTask =
    selectedRun?.tasks.find((t) => (selectedTaskId ? t.task_id === selectedTaskId : t.status === 'failed')) ||
    selectedRun?.tasks[0];

  useEffect(() => {
    if (selectedRun && failedTask) {
      setLoadingContent(true);
      Promise.all([
        fetchTaskLogs(selectedRun.run_id, failedTask.task_id).catch(() => ({ log_content: 'No log output available.' })),
        failedTask.script_id
          ? fetchSourceCode(failedTask.script_id).catch(() => ({ source_code: '# Source code unavailable.' }))
          : Promise.resolve({ source_code: '# No script identifier mapped.' }),
      ]).then(([logsRes, codeRes]) => {
        setLogs(logsRes.log_content);
        setSourceCode(codeRes.source_code);
        setLoadingContent(false);
      });
    }
  }, [selectedRun, failedTask?.task_id]);

  const handleStartInvestigation = async () => {
    if (!selectedRun || !failedTask) return;
    setInvestigating(true);
    setInvestigationError(null);
    try {
      const result = await createInvestigation(selectedRun.run_id, failedTask.task_id);
      setInvestigating(false);
      onNavigateReport(result.report);
    } catch (err: unknown) {
      setInvestigating(false);
      const errMsg = err instanceof Error ? err.message : 'Unknown error during investigation';
      setInvestigationError(errMsg);
    }
  };

  if (!selectedRun) {
    return (
      <div className="p-12 text-center space-y-4">
        <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto" />
        <h3 className="text-base font-semibold text-slate-900 dark:text-white">
          No Pipeline Run Selected
        </h3>
        <p className="text-xs text-slate-500 max-w-sm mx-auto">
          Please select a failed pipeline run from the Dashboard or Pipeline Runs page to inspect its logs and source code.
        </p>
        <button
          onClick={onBack}
          className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs shadow-xs cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Runs</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Bar with Run Info & Action Button */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="space-y-1">
          <div className="flex items-center space-x-2">
            <button
              onClick={onBack}
              className="p-1 rounded text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300">
              {failedTask?.status.toUpperCase() || 'FAILED'}
            </span>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {selectedRun.dag_id} / {failedTask?.task_id}
            </h2>
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center space-x-4">
            <span>Run: <code className="font-mono">{selectedRun.run_id}</code></span>
            <span>Target: <code className="font-mono">{failedTask?.target_table || 'N/A'}</code></span>
            <span>Category: <span className="font-semibold">{failedTask?.failure_category || 'unknown'}</span></span>
          </div>
        </div>

        {/* Investigate Failure Button */}
        <div className="flex flex-col items-end space-y-1">
          <button
            onClick={handleStartInvestigation}
            disabled={investigating}
            className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold text-xs shadow-md shadow-blue-500/20 transition-all cursor-pointer"
          >
            {investigating ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>LangGraph Agent Reasoning...</span>
              </>
            ) : (
              <>
                <Bot className="w-4 h-4" />
                <span>Investigate Failure (LangGraph)</span>
              </>
            )}
          </button>
          {investigating && (
            <span className="text-[11px] text-blue-500 animate-pulse font-medium">
              Executing state graph: telemetry &rarr; parse &rarr; code &rarr; schema &rarr; report...
            </span>
          )}
        </div>
      </div>

      {investigationError && (
        <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center space-x-2">
          <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
          <span>Investigation Error: {investigationError}</span>
        </div>
      )}

      {/* Tabs: Logs vs Source Code */}
      <div className="rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="flex border-b border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/50 px-4">
          <button
            onClick={() => setActiveTab('logs')}
            className={`inline-flex items-center space-x-2 py-3 px-4 text-xs font-medium border-b-2 cursor-pointer transition-colors ${
              activeTab === 'logs'
                ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Terminal className="w-4 h-4" />
            <span>Task Execution Logs</span>
            <span className="text-[10px] font-mono text-slate-400">({failedTask?.log_file || 'log'})</span>
          </button>
          <button
            onClick={() => setActiveTab('source')}
            className={`inline-flex items-center space-x-2 py-3 px-4 text-xs font-medium border-b-2 cursor-pointer transition-colors ${
              activeTab === 'source'
                ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <FileCode className="w-4 h-4" />
            <span>Python Source Script</span>
            <span className="text-[10px] font-mono text-slate-400">({failedTask?.script_id || 'script.py'})</span>
          </button>
        </div>

        {/* Tab Content Viewer */}
        <div className="p-4">
          {loadingContent ? (
            <div className="py-16 flex flex-col items-center justify-center space-y-2 text-slate-400">
              <RefreshCw className="w-6 h-6 animate-spin text-blue-500" />
              <span className="text-xs">Reading telemetry fixtures...</span>
            </div>
          ) : activeTab === 'logs' ? (
            <div className="rounded-lg bg-slate-950 p-4 text-slate-200 font-mono text-xs overflow-x-auto max-h-[500px] leading-relaxed border border-slate-800">
              <pre className="whitespace-pre-wrap">{logs}</pre>
            </div>
          ) : (
            <div className="rounded-lg bg-slate-950 p-4 text-emerald-400 font-mono text-xs overflow-x-auto max-h-[500px] leading-relaxed border border-slate-800">
              <pre className="whitespace-pre-wrap">{sourceCode}</pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
