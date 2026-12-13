# Architecture Document — Pipeline Investigator

**Application Name:** Pipeline Investigator  
**Subtitle:** AI-Powered Multi-Agent Data Pipeline Failure Analysis  
**Environment:** DEMO / SYNTHETIC DATA (Enterprise Prototype)

---

## 1. High-Level Multi-Agent Architecture

Pipeline Investigator uses a **LangGraph-governed Multi-Agent System** with Model Context Protocol (MCP) tool integration and Human-in-the-Loop governance:

```
┌─────────────────────────────────────────────────────────────┐
│                      FRONTEND LAYER                         │
│  React 19 + TypeScript + Vite + Tailwind CSS                │
│  - Persistent "DEMO / SYNTHETIC DATA" banner               │
│  - Multi-Agent Collaboration Trace Docket (Week 10)         │
│  - Human-in-the-Loop Operational Remediation Gate (Week 11) │
│  - Markdown (.md) and JSON Report Export                   │
└──────────────────────────────┬──────────────────────────────┘
                               │ HTTP REST (JSON)
                               │ (CORS: localhost:5173)
┌──────────────────────────────▼──────────────────────────────┐
│                      BACKEND LAYER                          │
│  Python 3.12 + FastAPI + Pydantic v2                        │
│  - API Versioning (/api/v1/...)                             │
│  - Model Context Protocol (MCP) Server (/api/v1/mcp/...)   │
│  - Thread-level Session Checkpointing (MemorySaver)         │
│  - Human-in-the-Loop Remediation Sign-Off Endpoints         │
└──────────────────────────────┬──────────────────────────────┘
                               │
┌──────────────────────────────▼──────────────────────────────┐
│             LANGGRAPH MULTI-AGENT LAYER (Week 10)           │
│                                                             │
│   ┌─────────────────────────────────────────────────────┐   │
│   │ [1] TriageAgent                                     │   │
│   │ Role: Execution Telemetry & Stack Trace Specialist  │   │
│   └──────────────────────────┬──────────────────────────┘   │
│                              │ Sequential Handoff           │
│   ┌──────────────────────────▼──────────────────────────┐   │
│   │ [2] CodeSchemaAuditorAgent                          │   │
│   │ Role: Repository Source & Catalog Schema Auditor    │   │
│   └──────────────────────────┬──────────────────────────┘   │
│                              │ Diagnostic Docket Handoff    │
│   ┌──────────────────────────▼──────────────────────────┐   │
│   │ [3] ReviewerCriticAgent                             │   │
│   │ Role: Quality, Evidence Scrutiny & Confidence Judge │   │
│   │ Invariant: Strictly enforces INSUFFICIENT_EVIDENCE  │   │
│   │            on Exit Code 137 without OS telemetry.   │   │
│   └──────────────────────────┬──────────────────────────┘   │
│                              │ Evaluated & Approved Docket  │
│   ┌──────────────────────────▼──────────────────────────┐   │
│   │ [4] Report Synthesizer                              │   │
│   │ Generates validated Pydantic InvestigationReport    │   │
│   │ with XML boundary safety tags for untrusted logs.   │   │
│   └─────────────────────────────────────────────────────┘   │
└──────────────────────────────┬──────────────────────────────┘
                               │
┌──────────────────────────────▼──────────────────────────────┐
│           PLUGGABLE DATA & TOOL ADAPTER LAYER               │
│  - AirflowAdapterBase  -> SyntheticAirflowAdapter           │
│  - CodeRepoAdapterBase -> SyntheticCodeRepoAdapter          │
│  - IncidentStore       -> Vector similarity incident memory │
│  - MCP Tool Server     -> Exposes tools via MCP standard    │
└─────────────────────────────────────────────────────────────┘
```

---

## 2. Multi-Agent Roles & Collaboration Protocol (Week 10)

1. **`TriageAgent` (Failure Detection & Signature Specialist):**
   - Extracts task run logs and execution metadata via `fetch_telemetry`.
   - Parses Python tracebacks, exception types, and crash exit codes via `parse_task_log`.
   - Emits structured triage docket with failing script and line number references.

2. **`CodeSchemaAuditorAgent` (Deep Inspection & Context Specialist):**
   - Retrieves repository source code around crash sites via `fetch_source_code`.
   - Inspects table contracts and CDC staging definitions via `inspect_schema`.
   - Queries historical incident knowledge base via `search_incidents`.

3. **`ReviewerCriticAgent` (Evidence Scrutiny & Confidence Judge):**
   - Scrutinizes accumulated evidence to prevent hallucinations.
   - Guardrail: When an abrupt kill (`Exit Code 137`) occurs without traceback, strictly flags missing operating system/kernel telemetry and enforces `INSUFFICIENT_EVIDENCE` rating.
   - Approves evidence docket for report synthesis.

---

## 3. State Checkpointing & Error Recovery (Week 9)

- Built with LangGraph's `MemorySaver` checkpointer.
- Every investigation runs inside an isolated session thread (`thread_id`).
- Loop protection: `max_iterations = 3` cap prevents runaway cycles.
- Resilient recovery: If an external cloud LLM times out or rate-limits, the agent falls back to verified deterministic diagnostic rules without failing.

---

## 4. Model Context Protocol (MCP) Interface (Week 8)

The system exposes all 5 investigation tools in standard MCP specification format:
- Discovery: `GET /api/v1/mcp/tools` returns standard JSON-RPC tool schemas (`inputSchema`).
- Execution: `POST /api/v1/mcp/call` executes any tool via MCP standard packet format.

---

## 5. Security & Human-in-the-Loop Governance (Week 11)

1. **Untrusted Input Isolation:**
   - Untrusted raw logs and source code strings are wrapped in XML boundary tags (`<untrusted_logs>` and `<untrusted_source_code>`) before LLM synthesis to prevent prompt injection.
2. **Directory Traversal Sandboxing:**
   - Source code access is strictly locked to approved directories; `..` traversal is blocked.
3. **Human Operational Gate:**
   - Remediation plans remain in `pending` approval status until a data platform engineer provides operational sign-off via `POST /api/v1/investigations/{id}/remediation`.
