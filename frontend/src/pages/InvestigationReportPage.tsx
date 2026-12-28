import React, { useState } from 'react';
import {
  FileText,
  Copy,
  Download,
  CheckCircle2,
  XCircle,
  Wrench,
  Search,
  ArrowLeft,
  Activity,
  Users,
  ShieldCheck,
  MessageSquare,
  BookMarked,
  Send,
  Lock,
  AlertTriangle,
} from 'lucide-react';
import type { PipelineRun, InvestigationReport, UserPublic } from '../types';
import {
  submitRemediationDecision,
  addInvestigationComment,
  updateIncidentLifecycleStatus,
  saveToRunbooks,
} from '../services/api';
import { downloadTextFile, formatReportAsMarkdown } from '../utils/reportExport';

interface InvestigationReportPageProps {
  selectedRun: PipelineRun | null;
  report: InvestigationReport | null;
  currentUser: UserPublic | null;
  onBack: () => void;
}

export const InvestigationReportPage: React.FC<InvestigationReportPageProps> = ({
  selectedRun,
  report: incomingReport,
  currentUser,
  onBack,
}) => {
  const [copied, setCopied] = useState(false);
  const [approvalLoading, setApprovalLoading] = useState(false);
  const [reviewNotes, setReviewNotes] = useState('');
  const [commentText, setCommentText] = useState('');
  const [commentLoading, setCommentLoading] = useState(false);
  const [runbookSaved, setRunbookSaved] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [report, setReport] = useState<InvestigationReport | null>(incomingReport);

  const canApproveOrPromote = currentUser?.role === 'LEAD' || currentUser?.role === 'ADMIN';

  if (!report) {
    return (
      <div className="p-12 text-center space-y-4">
        <FileText className="w-10 h-10 text-slate-400 mx-auto" />
        <h3 className="text-base font-semibold text-slate-900 dark:text-white">
          No Investigation Report Selected
        </h3>
        <p className="text-xs text-slate-500 max-w-sm mx-auto">
          Run a new AI investigation from the Investigation Workspace or open a past report from Incident History.
        </p>
        <button
          onClick={onBack}
          className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs shadow-xs cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Workspace</span>
        </button>
      </div>
    );
  }

  const handleCopy = () => {
    navigator.clipboard.writeText(JSON.stringify(report, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRemediationAction = async (decision: 'approved' | 'rejected') => {
    setApprovalLoading(true);
    setActionError(null);
    const notesToSave =
      reviewNotes.trim() ||
      (decision === 'approved'
        ? 'Operational sign-off granted for automated fix deployment.'
        : 'Rejected remediation: Requested manual senior review.');
    try {
      const res = await submitRemediationDecision(
        report.investigation_id,
        decision,
        currentUser?.username,
        notesToSave
      );
      setReport((prev) =>
        prev
          ? {
              ...prev,
              remediation_approval_status: res.remediation_approval_status as 'approved' | 'rejected',
              remediation_approved_by: res.remediation_approved_by || currentUser?.username,
              remediation_approved_at: res.remediation_approved_at || new Date().toISOString(),
              remediation_notes: notesToSave,
            }
          : prev
      );
      setReviewNotes('');
    } catch (err: any) {
      setActionError(err?.message || 'Failed to submit remediation decision.');
    } finally {
      setApprovalLoading(false);
    }
  };

  const handleLifecycleChange = async (nextStatus: 'resolved' | 'escalated') => {
    setActionError(null);
    try {
      await updateIncidentLifecycleStatus(
        report.investigation_id,
        nextStatus,
        reviewNotes.trim() || undefined
      );
      setReport((prev) => (prev ? { ...prev, lifecycle_status: nextStatus } : prev));
      setReviewNotes('');
    } catch (err: any) {
      setActionError(err?.message || 'Failed to update lifecycle status.');
    }
  };

  const handleSaveRunbook = async () => {
    setActionError(null);
    try {
      await saveToRunbooks({
        dag_id: report.dag_id,
        failure_category: selectedRun?.failure_category || 'general_failure',
        summary: report.concise_summary,
        resolution: report.suggested_fix || report.likely_root_cause,
      });
      setRunbookSaved(true);
    } catch (err: any) {
      setActionError(err?.message || 'Failed to save runbook.');
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setCommentLoading(true);
    setActionError(null);
    try {
      const created = await addInvestigationComment(report.investigation_id, commentText.trim());
      setReport((prev) =>
        prev
          ? {
              ...prev,
              comments: [...(prev.comments || []), created],
            }
          : prev
      );
      setCommentText('');
    } catch (err: any) {
      setActionError(err?.message || 'Failed to add comment.');
    } finally {
      setCommentLoading(false);
    }
  };

  const handleDownload = () => {
    downloadTextFile(
      JSON.stringify(report, null, 2),
      `${report.investigation_id}_report.json`,
      'application/json'
    );
  };

  const handleDownloadMarkdown = () => {
    downloadTextFile(
      formatReportAsMarkdown(report),
      `${report.investigation_id}_report.md`,
      'text/markdown;charset=utf-8'
    );
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={onBack}
              className="p-1 rounded text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded bg-blue-100 text-blue-800 dark:bg-blue-950/80 dark:text-blue-300">
              {report.investigation_id}
            </span>
            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-purple-100 text-purple-800 dark:bg-purple-950/80 dark:text-purple-300 flex items-center space-x-1">
              <Users className="w-3 h-3" />
              <span>Multi-Agent Governed</span>
            </span>
            <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200">
              {report.lifecycle_status || 'INVESTIGATED'}
            </span>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Investigation Report
            </h2>
          </div>
          <div className="text-xs text-slate-500 flex flex-wrap items-center gap-4">
            <span>DAG: <strong className="text-slate-700 dark:text-slate-300">{report.dag_id}</strong></span>
            <span>Task: <strong className="text-slate-700 dark:text-slate-300">{report.task_id}</strong></span>
            <span>Environment: <strong>{report.environment}</strong></span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleCopy}
            className="inline-flex items-center space-x-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 shadow-xs cursor-pointer"
          >
            {copied ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied JSON' : 'Copy Report'}</span>
          </button>
          <button
            onClick={handleDownloadMarkdown}
            className="inline-flex items-center space-x-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Download Markdown</span>
          </button>
          <button
            onClick={handleDownload}
            className="inline-flex items-center space-x-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white shadow-xs cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download JSON</span>
          </button>
        </div>
      </div>

      {actionError && (
        <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
          {actionError}
        </div>
      )}

      <div className="p-4 rounded-xl bg-gradient-to-r from-slate-50 to-indigo-50/30 dark:from-slate-800/80 dark:to-indigo-950/20 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center space-x-3">
            <div className="p-2 rounded-lg bg-indigo-100 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                  Human-in-the-Loop Operational Gate:
                </span>
                <span
                  className={`px-2 py-0.5 rounded text-[11px] font-bold uppercase ${
                    report.remediation_approval_status === 'approved'
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300'
                      : report.remediation_approval_status === 'rejected'
                      ? 'bg-red-100 text-red-800 dark:bg-red-950/80 dark:text-red-300'
                      : 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300'
                  }`}
                >
                  {report.remediation_approval_status || 'PENDING APPROVAL'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {report.remediation_approval_status === 'approved'
                  ? `Remediation approved by ${report.remediation_approved_by || 'Lead Engineer'}. Operational sign-off granted.`
                  : report.remediation_approval_status === 'rejected'
                  ? `Remediation rejected by ${report.remediation_approved_by || 'Lead Engineer'}. Additional manual engineering inspection requested.`
                  : 'Review the diagnosed cause and proposed fix below before approving automated pipeline remediation.'}
              </p>
              {report.remediation_notes && (
                <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1 italic">
                  Review notes: {report.remediation_notes}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!canApproveOrPromote ? (
              <span className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-xs font-medium border border-slate-200 dark:border-slate-700">
                <Lock className="w-3.5 h-3.5" />
                <span>Lead Engineer / Admin required to approve</span>
              </span>
            ) : (
              <>
                {report.remediation_approval_status !== 'approved' &&
                  report.remediation_approval_status !== 'rejected' && (
                    <>
                      <button
                        onClick={() => handleRemediationAction('rejected')}
                        disabled={approvalLoading}
                        className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900/50 bg-white dark:bg-slate-800 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Reject Fix</span>
                      </button>
                      <button
                        onClick={() => handleRemediationAction('approved')}
                        disabled={approvalLoading}
                        className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Approve Remediation</span>
                      </button>
                    </>
                  )}

                {report.lifecycle_status !== 'resolved' && (
                  <button
                    onClick={() => handleLifecycleChange('resolved')}
                    className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 bg-white dark:bg-slate-800 hover:bg-emerald-50 text-xs font-semibold cursor-pointer"
                  >
                    <span>Mark Resolved</span>
                  </button>
                )}

                {report.lifecycle_status !== 'escalated' && (
                  <button
                    onClick={() => handleLifecycleChange('escalated')}
                    className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 bg-white dark:bg-slate-800 hover:bg-amber-50 text-xs font-semibold cursor-pointer"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Mark Escalated</span>
                  </button>
                )}

                <button
                  onClick={handleSaveRunbook}
                  disabled={runbookSaved}
                  className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs cursor-pointer disabled:opacity-60"
                >
                  <BookMarked className="w-3.5 h-3.5" />
                  <span>{runbookSaved ? 'Saved to Runbooks!' : 'Save to Runbooks'}</span>
                </button>
              </>
            )}
          </div>
        </div>

        {canApproveOrPromote && (
          <input
            type="text"
            value={reviewNotes}
            onChange={(e) => setReviewNotes(e.target.value)}
            placeholder="Optional review notes for Approve / Reject / Resolve / Escalate..."
            className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
          />
        )}
      </div>

      <div className="p-5 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Users className="w-4 h-4 text-purple-500" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Multi-Agent Collaboration Trace ({report.agent_traces?.length || 3} Roles Coordinated)
            </h3>
          </div>
          <span className="text-[11px] font-mono text-slate-400">LangGraph State Handoff</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {report.agent_traces?.map((agent, idx) => (
            <div
              key={idx}
              className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-700/60 space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  {agent.agent_role}
                </span>
                <span
                  className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
                    agent.verdict === 'APPROVED' ||
                    agent.verdict === 'TRIAGE_COMPLETE' ||
                    agent.verdict === 'AUDIT_COMPLETE'
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                  }`}
                >
                  {agent.verdict || 'DONE'}
                </span>
              </div>
              <div className="text-[11px] text-slate-400 font-medium">{agent.agent_name}</div>
              <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3">
                {agent.summary}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="p-5 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Search className="w-4 h-4 text-blue-500" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Diagnosed Root Cause
            </h3>
          </div>
          <span
            className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded text-xs font-bold uppercase ${
              report.root_cause_confidence === 'high'
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                : report.root_cause_confidence === 'medium'
                ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300'
                : 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{report.root_cause_confidence.replace('_', ' ')} Confidence</span>
          </span>
        </div>
        <p className="text-sm text-slate-800 dark:text-slate-200 font-medium leading-relaxed bg-slate-50 dark:bg-slate-900/50 p-4 rounded-lg border border-slate-200 dark:border-slate-700">
          {report.likely_root_cause}
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          <span className="font-semibold text-slate-600 dark:text-slate-300">Reasoning: </span>
          {report.confidence_explanation}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="p-5 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            <span>Confirmed Findings</span>
          </h3>
          <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
            {report.confirmed_findings.map((finding, idx) => (
              <li key={idx} className="flex items-start space-x-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                <span>{finding}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center space-x-2">
            <Wrench className="w-4 h-4 text-amber-500" />
            <span>Recommended Fix</span>
          </h3>
          <p className="text-xs text-slate-700 dark:text-slate-300 bg-amber-50/50 dark:bg-amber-950/20 p-3 rounded-lg border border-amber-200 dark:border-amber-900/40">
            {report.suggested_fix || 'No specific automated fix suggested.'}
          </p>
          <div className="text-xs text-slate-500">
            <span className="font-semibold">Verification Steps:</span>
            <ul className="list-disc pl-4 mt-1 space-y-1">
              {report.verification_steps.map((step, idx) => (
                <li key={idx}>{step}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {report.missing_information && report.missing_information.length > 0 && (
        <div className="p-5 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/40 space-y-2">
          <h4 className="text-xs font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wider">
            Missing Information / Next Steps for Full Diagnosis:
          </h4>
          <ul className="list-disc pl-4 text-xs text-amber-700 dark:text-amber-300 space-y-1">
            {report.missing_information.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="p-5 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex items-center space-x-2">
          <MessageSquare className="w-4 h-4 text-blue-500" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Engineering Triage Notes & Comments ({report.comments?.length || 0})
          </h3>
        </div>

        <div className="space-y-2">
          {report.comments && report.comments.length > 0 ? (
            report.comments.map((cmt) => (
              <div
                key={cmt.comment_id}
                className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700/70 text-xs space-y-1"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{cmt.author}</span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300">
                      {cmt.role}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400">
                    {new Date(cmt.created_at).toLocaleString()}
                  </span>
                </div>
                <p className="text-slate-600 dark:text-slate-300">{cmt.comment}</p>
              </div>
            ))
          ) : (
            <p className="text-xs text-slate-400 italic">No engineering comments posted yet.</p>
          )}
        </div>

        <form onSubmit={handlePostComment} className="flex items-center space-x-2">
          <input
            type="text"
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            placeholder="Add investigation note or context for Lead Engineer..."
            className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="submit"
            disabled={commentLoading || !commentText.trim()}
            className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{commentLoading ? 'Saving...' : 'Post Note'}</span>
          </button>
        </form>
      </div>

      <div className="p-5 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center space-x-2">
          <FileText className="w-4 h-4 text-purple-500" />
          <span>Supporting Evidence Artifacts ({report.evidence.length})</span>
        </h3>
        <div className="space-y-3">
          {report.evidence.map((ev, idx) => (
            <div
              key={idx}
              className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-700/60 space-y-1 text-xs"
            >
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 font-mono text-[11px]">
                <span className="uppercase font-semibold text-blue-600 dark:text-blue-400">[{ev.source}]</span>
                <span>{ev.file_reference ? `${ev.file_reference} ${ev.line_number ? `(line ${ev.line_number})` : ''}` : ''}</span>
              </div>
              <pre className="font-mono text-slate-800 dark:text-slate-200 whitespace-pre-wrap bg-white dark:bg-slate-950 p-2.5 rounded border border-slate-200 dark:border-slate-800">
                {ev.excerpt}
              </pre>
              <div className="text-[11px] text-slate-500 italic">{ev.importance}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="p-5 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center space-x-2">
            <Activity className="w-4 h-4 text-emerald-500" />
            <span>Agent Tool Activity Audit ({report.tools_used?.length || 0} Invocations)</span>
          </h3>
          <span className="text-[11px] text-slate-400 font-mono">Model Context Protocol (MCP) Compatible</span>
        </div>
        <div className="space-y-2">
          {report.tools_used && report.tools_used.length > 0 ? (
            report.tools_used.map((tool, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900/30 border border-slate-100 dark:border-slate-800 text-xs"
              >
                <div className="flex items-center space-x-2">
                  <span className="font-mono font-bold text-slate-700 dark:text-slate-300 bg-slate-200/60 dark:bg-slate-800 px-2 py-0.5 rounded">
                    {tool.tool_name}
                  </span>
                  <span className="text-slate-600 dark:text-slate-400">{tool.summary}</span>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="text-[11px] text-slate-400 font-mono">
                    {new Date(tool.timestamp).toLocaleTimeString()}
                  </span>
                  <span className="w-2 h-2 rounded-full bg-emerald-500" title="Success" />
                </div>
              </div>
            ))
          ) : (
            <p className="text-xs text-slate-400 italic">No tools recorded.</p>
          )}
        </div>
      </div>
    </div>
  );
};
