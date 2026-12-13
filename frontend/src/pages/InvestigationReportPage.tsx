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
} from 'lucide-react';
import type { PipelineRun, InvestigationReport } from '../types';
import { submitRemediationDecision } from '../services/api';

interface InvestigationReportPageProps {
  selectedRun: PipelineRun | null;
  report: InvestigationReport | null;
  onBack: () => void;
}

export const InvestigationReportPage: React.FC<InvestigationReportPageProps> = ({
  selectedRun,
  report: incomingReport,
  onBack,
}) => {
  const [copied, setCopied] = useState(false);
  const [approvalLoading, setApprovalLoading] = useState(false);

  // Fallback default report if opened directly without a new investigation
  const initialReport: InvestigationReport = incomingReport || {
    investigation_id: 'INV-20261025-01',
    environment: 'SYNTHETIC / DEMO',
    status: 'completed',
    created_at: new Date().toISOString(),
    dag_id: selectedRun?.dag_id || 'customer_analytics_daily',
    run_id: selectedRun?.run_id || 'run_cust_20261025_0100',
    task_id: selectedRun?.tasks.find((t) => t.status === 'failed')?.task_id || 'transform_customer_metrics',
    failure_timestamp: '2026-10-25T01:02:25Z',
    concise_summary:
      "Task failed due to KeyError: 'customer_id' during pandas DataFrame aggregation. Upstream staging schema renamed column to 'cust_uuid'.",
    observed_errors: [
      "KeyError: 'customer_id'",
      "KeyError: Expected column 'customer_id' was not present in the input DataFrame schema. Found columns: ['cust_uuid', 'first_name', 'last_name', 'email', 'signup_date', 'total_transactions']",
    ],
    confirmed_findings: [
      "Input DataFrame loaded from raw.stg_customers contains 'cust_uuid' instead of 'customer_id'.",
      'Transform script explicitly references df.groupby("customer_id") on line 42.',
      'Schema evolution in upstream extraction task omitted backward compatibility alias.',
    ],
    likely_root_cause:
      "Schema discrepancy between raw extraction and transformation stages: the primary customer identifier was modified to 'cust_uuid' without updating the downstream aggregation query.",
    root_cause_confidence: 'high',
    confidence_explanation:
      'High confidence: Log traceback explicitly enumerates the existing schema columns and confirms customer_id is absent while cust_uuid is present.',
    evidence: [
      {
        source: 'log_traceback',
        excerpt: "KeyError: 'customer_id' at pandas/core/groupby/grouper.py line 888",
        file_reference: 'transform_customers.py',
        line_number: 42,
        importance: 'Pinpoints exact code location failing to find column.',
      },
      {
        source: 'source_code',
        excerpt: 'grouped_df = df.groupby("customer_id").agg({"total_transactions": "sum"})',
        file_reference: 'transform_customers.py',
        line_number: 42,
        importance: 'Confirms hard dependency on customer_id field name.',
      },
    ],
    alternative_hypotheses: ["Upstream extraction script dropped column accidentally"],
    recommended_checks: ["Verify upstream schema contract"],
    suggested_fix:
      "Update transform_customers.py to rename 'cust_uuid' to 'customer_id' upon reading, or update the groupby statement to use 'cust_uuid'.",
    verification_steps: [
      'Run dry-run unit test on transform_customers.py with synthetic input batch.',
      'Verify raw.stg_customers catalog definition for future schema migrations.',
    ],
    missing_information: [],
    limitations: ["Investigation performed in synthetic development prototype mode."],
    tools_used: [
      { tool_name: "fetch_telemetry", arguments: {}, timestamp: new Date().toISOString(), success: true, summary: "Retrieved task execution logs" },
      { tool_name: "parse_task_log", arguments: {}, timestamp: new Date().toISOString(), success: true, summary: "Identified KeyError" },
      { tool_name: "fetch_source_code", arguments: {}, timestamp: new Date().toISOString(), success: true, summary: "Extracted line 42 snippet" },
    ],
    agent_traces: [
      { agent_role: "TriageAgent", agent_name: "Triage & Log Specialist", action: "extract_and_parse_telemetry", verdict: "TRIAGE_COMPLETE", timestamp: new Date().toISOString(), summary: "Extracted task telemetry and identified KeyError: 'customer_id'." },
      { agent_role: "CodeSchemaAuditorAgent", agent_name: "Source & Schema Auditor", action: "audit_source_schema_and_precedents", verdict: "AUDIT_COMPLETE", timestamp: new Date().toISOString(), summary: "Audited transform_customers.py line 42 and matched schema evolution in staging table." },
      { agent_role: "ReviewerCriticAgent", agent_name: "Evidence & Confidence Critic", action: "critique_and_validate", verdict: "APPROVED", timestamp: new Date().toISOString(), summary: "Corroborated traceback with source code and catalog schema. High confidence approved." }
    ],
    remediation_approval_status: 'pending'
  };

  const [report, setReport] = useState<InvestigationReport>(initialReport);

  const handleCopy = () => {
    navigator.clipboard.writeText(JSON.stringify(report, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRemediationAction = async (decision: 'approved' | 'rejected') => {
    setApprovalLoading(true);
    try {
      const res = await submitRemediationDecision(
        report.investigation_id,
        decision,
        'Lead Data Platform Engineer',
        decision === 'approved' ? 'Operational sign-off granted for automated fix deployment.' : 'Rejected remediation: Requested manual senior review.'
      );
      setReport((prev) => ({
        ...prev,
        remediation_approval_status: res.remediation_approval_status as 'approved' | 'rejected',
        remediation_approved_by: 'Lead Data Platform Engineer',
        remediation_approved_at: new Date().toISOString(),
      }));
    } catch (err) {
      console.error('Failed to submit remediation decision:', err);
    } finally {
      setApprovalLoading(false);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${report.investigation_id}_report.json`;
    a.click();
  };

  const handleDownloadMarkdown = () => {
    const md = [
      `# Incident Investigation Report: ${report.investigation_id}`,
      ``,
      `**Environment:** ${report.environment}  `,
      `**Status:** ${report.status.toUpperCase()}  `,
      `**DAG ID:** \`${report.dag_id}\`  `,
      `**Run ID:** \`${report.run_id}\`  `,
      `**Task ID:** \`${report.task_id}\`  `,
      `**Failure Timestamp:** ${report.failure_timestamp}  `,
      `**Investigation Generated:** ${new Date(report.created_at).toLocaleString()}  `,
      `**Human Sign-Off Status:** \`${(report.remediation_approval_status || 'PENDING').toUpperCase()}\`  `,
      report.remediation_approved_by ? `**Approved By:** ${report.remediation_approved_by} (${report.remediation_approved_at || ''})  ` : '',
      ``,
      `---`,
      ``,
      `## 1. Executive Summary`,
      report.concise_summary,
      ``,
      `## 2. Multi-Agent Collaborative Diagnostic Docket (Week 10 Architecture)`,
      ...(report.agent_traces?.map(
        (tr) => `- **[${tr.agent_role}] ${tr.agent_name}:** ${tr.summary} *(Verdict: ${tr.verdict || 'OK'})*`
      ) || ['- Standard sequential diagnostic trace recorded.']),
      ``,
      `## 3. Diagnosed Root Cause`,
      `**Diagnosis:** ${report.likely_root_cause}  `,
      `**Confidence:** \`${report.root_cause_confidence.toUpperCase()}\`  `,
      `**Confidence Explanation:** ${report.confidence_explanation}`,
      ``,
      `## 4. Confirmed Findings`,
      ...(report.confirmed_findings?.map((f) => `- ${f}`) || ['- No confirmed findings recorded.']),
      ``,
      `## 5. Suggested Fix & Remediation Plan`,
      report.suggested_fix,
      ``,
      `### Recommended Verification Steps`,
      ...(report.verification_steps?.map((s) => `- [ ] ${s}`) || ['- [ ] Run test verification.']),
      ``,
      `## 6. Supporting Diagnostic Evidence`,
      ...(report.evidence?.map(
        (e) => `### [${e.source}] ${e.file_reference || ''} ${e.line_number ? `Line ${e.line_number}` : ''}\n> ${e.excerpt}\n*Significance:* ${e.importance}\n`
      ) || ['No raw evidence attached.']),
      ``,
      `## 7. Alternative Hypotheses Considered`,
      ...(report.alternative_hypotheses?.map((h) => `- ${h}`) || ['- None']),
      ``,
      `## 8. Missing Telemetry & Limitations`,
      ...(report.missing_information?.length
        ? report.missing_information.map((m) => `- Missing: ${m}`)
        : ['- No missing telemetry detected.']),
      ``,
      `---`,
      `*Report generated by LangGraph Multi-Agent Pipeline Investigator (TriageAgent + CodeSchemaAuditorAgent + ReviewerCriticAgent).*`
    ].filter(Boolean).join('\n');

    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${report.investigation_id}_report.md`;
    a.click();
  };

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header with Export Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="space-y-1">
          <div className="flex items-center space-x-2">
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
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Investigation Report
            </h2>
          </div>
          <div className="text-xs text-slate-500 flex items-center space-x-4">
            <span>DAG: <strong className="text-slate-700 dark:text-slate-300">{report.dag_id}</strong></span>
            <span>Task: <strong className="text-slate-700 dark:text-slate-300">{report.task_id}</strong></span>
            <span>Environment: <strong>{report.environment}</strong></span>
          </div>
        </div>

        {/* Copy and Download Buttons */}
        <div className="flex items-center space-x-2">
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

      {/* Human-in-the-Loop Operational Sign-Off Action Bar (Week 11) */}
      <div className="p-4 rounded-xl bg-gradient-to-r from-slate-50 to-indigo-50/30 dark:from-slate-800/80 dark:to-indigo-950/20 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center space-x-3">
          <div className="p-2 rounded-lg bg-indigo-100 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                Human-in-the-Loop Operational Gate:
              </span>
              <span className={`px-2 py-0.5 rounded text-[11px] font-bold uppercase ${
                report.remediation_approval_status === 'approved'
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300'
                  : report.remediation_approval_status === 'rejected'
                  ? 'bg-red-100 text-red-800 dark:bg-red-950/80 dark:text-red-300'
                  : 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300'
              }`}>
                {report.remediation_approval_status || 'PENDING APPROVAL'}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {report.remediation_approval_status === 'approved'
                ? `Remediation approved by ${report.remediation_approved_by || 'Data Platform Lead'}. Operational sign-off granted.`
                : report.remediation_approval_status === 'rejected'
                ? 'Remediation plan rejected. Additional manual engineering inspection requested.'
                : 'Review the diagnosed cause and proposed fix below before approving automated pipeline remediation.'}
            </p>
          </div>
        </div>

        {report.remediation_approval_status !== 'approved' && report.remediation_approval_status !== 'rejected' && (
          <div className="flex items-center space-x-2 shrink-0">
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
          </div>
        )}
      </div>

      {/* Multi-Agent Collaboration Trace Docket (Week 10) */}
      <div className="p-5 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Users className="w-4 h-4 text-purple-500" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Multi-Agent Collaboration Trace ({report.agent_traces?.length || 3} Roles Coordinated)
            </h3>
          </div>
          <span className="text-[11px] font-mono text-slate-400">LangGraph Supervisor Handoff</span>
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
                <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
                  agent.verdict === 'APPROVED' || agent.verdict === 'TRIAGE_COMPLETE' || agent.verdict === 'AUDIT_COMPLETE'
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                }`}>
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

      {/* Root Cause & Confidence Card */}
      <div className="p-5 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Search className="w-4 h-4 text-blue-500" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Diagnosed Root Cause
            </h3>
          </div>
          <span className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded text-xs font-bold uppercase ${
            report.root_cause_confidence === 'high'
              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
              : report.root_cause_confidence === 'medium'
              ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300'
              : 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
          }`}>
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

      {/* Confirmed Findings & Fix */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Confirmed Findings */}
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

        {/* Suggested Fix & Verification */}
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

      {/* Missing Information & Limitations (Crucial for Scenario 6) */}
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

      {/* Detailed Evidence Log */}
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

      {/* Tool Call Activity Audit Log */}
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
