import type { InvestigationReport } from '../types';

export function downloadTextFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function formatReportAsMarkdown(report: InvestigationReport): string {
  return [
    `# Incident Investigation Report: ${report.investigation_id}`,
    ``,
    `**Environment:** ${report.environment}  `,
    `**Status:** ${report.status.toUpperCase()}  `,
    `**Lifecycle Status:** ${(report.lifecycle_status || 'investigated').toUpperCase()}  `,
    `**DAG ID:** \`${report.dag_id}\`  `,
    `**Run ID:** \`${report.run_id}\`  `,
    `**Task ID:** \`${report.task_id}\`  `,
    `**Failure Timestamp:** ${report.failure_timestamp}  `,
    `**Investigation Generated:** ${new Date(report.created_at).toLocaleString()}  `,
    `**Human Sign-Off Status:** \`${(report.remediation_approval_status || 'PENDING').toUpperCase()}\`  `,
    report.remediation_approved_by
      ? `**Approved By:** ${report.remediation_approved_by} (${report.remediation_approved_at || ''})  `
      : '',
    ``,
    `---`,
    ``,
    `## 1. Executive Summary`,
    report.concise_summary,
    ``,
    `## 2. Multi-Agent Collaborative Trace`,
    ...(report.agent_traces?.map(
      (tr) => `- **[${tr.agent_role}] ${tr.agent_name}:** ${tr.summary} *(Verdict: ${tr.verdict || 'OK'})*`
    ) || ['- Standard diagnostic trace recorded.']),
    ``,
    `## 3. Diagnosed Root Cause`,
    `**Diagnosis:** ${report.likely_root_cause}  `,
    `**Confidence:** \`${report.root_cause_confidence.toUpperCase()}\`  `,
    `**Confidence Explanation:** ${report.confidence_explanation}`,
    ``,
    `## 4. Confirmed Findings`,
    ...report.confirmed_findings.map((f) => `- ${f}`),
    ``,
    `## 5. Observed Errors`,
    ...report.observed_errors.map((e) => `- \`${e}\``),
    ``,
    `## 6. Recommended Fix & Verification Steps`,
    `**Suggested Fix:** ${report.suggested_fix || 'None provided.'}`,
    ``,
    `**Verification Steps:**`,
    ...report.verification_steps.map((v) => `- ${v}`),
    ``,
    `## 7. Engineering Comments`,
    ...(report.comments && report.comments.length > 0
      ? report.comments.map((c) => `- **${c.author} (${c.role}):** ${c.comment}`)
      : ['- No comments recorded.']),
    ``,
    `## 8. Supporting Evidence`,
    ...report.evidence.map(
      (ev) =>
        `### [${ev.source.toUpperCase()}] ${ev.file_reference || ''}${ev.line_number ? ` (Line ${ev.line_number})` : ''}\n\`\`\`\n${ev.excerpt}\n\`\`\`\n*Importance:* ${ev.importance}\n`
    ),
  ].join('\n');
}

