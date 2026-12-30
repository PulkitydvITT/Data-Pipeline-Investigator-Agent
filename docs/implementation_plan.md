# Implementation Plan — Pipeline Investigator

## Phase Overview

| Phase | Title | Status | Goal |
|---|---|---|---|
| **Phase 0** | Inspection & Architectural Planning | **COMPLETED** | Inspect workspace, confirm requirements, establish folder structure, verify tools (Python 3.12, Node.js 24 installed via winget). |
| **Phase 1** | UI Foundation & Synthetic Dashboard | **COMPLETED** | Built synthetic fixtures for 6 failure scenarios, FastAPI backend endpoints (`/health`, `/dashboard`, `/runs`, `/integrations`), React+Vite+Tailwind frontend dashboard with theme toggle and DEMO badge. Verified 11 backend tests + frontend build. |
| **Phase 2 & 3** | LangGraph Agent & Deterministic Investigation Engine | **COMPLETED** | Implemented StateGraph workflow (`fetch_telemetry` -> `parse_error` -> `fetch_source_code` -> `inspect_schema` -> `search_incidents` -> `evaluate_evidence` -> `generate_report`). Integrated with FastAPI & React UI. |
| **Phase 4** | Dual LLM Integration & Safety Boundaries | **COMPLETED** | Configured Gemini & Claude providers in reporter with safety tags (`<untrusted_logs>`, `<untrusted_source_code>`) and deterministic fallback with timeout protection. |
| **Phase 5** | Report Export & Incident History | **COMPLETED** | Investigation history persistence, reopening past incidents, report export in both JSON and Markdown (`.md`), Settings readiness screen. |
| **Phase 6** | E2E Testing & Scenario Evaluation Harness | **COMPLETED** | Automated evaluation harness (`test_scenarios_eval.py`) validating all 6 synthetic failure scenarios against ground truth. 23/23 tests passing. |
| **Phase 7** | Future Real-Data Integration Architecture | **COMPLETED** | Created comprehensive architectural guide (`docs/future_real_integration.md`) detailing `RealAirflowRestAdapter`, `RealGitHubAdapter`, permissions, and Airflow `on_failure_callback`. |
| **Phase 8** | Enterprise Multi-Agent Architecture (Week 10) | **COMPLETED** | Transformed agent into a 3-Agent Collaborative System (`TriageAgent`, `CodeSchemaAuditorAgent`, `ReviewerCriticAgent`) with LangGraph state handoffs and Critic confidence enforcement. |
| **Phase 9** | MCP Interface, Checkpointing & Human-in-the-Loop (Weeks 8, 9, 11) | **COMPLETED** | Implemented Model Context Protocol (MCP) server endpoints (`/api/v1/mcp/tools` & `/api/v1/mcp/call`), LangGraph `MemorySaver` thread session checkpointing, and Human-in-the-Loop remediation approval gate. |
| **Phase 10** | Auth, RBAC, Runbooks, Audit Log & Spec Alignment | **COMPLETED** | Default `ENGINEER` registration, strict `403` path traversal, Pydantic validation for LLM JSON outputs, real LangGraph loop-guardrail edge, Escalate/Review Notes & Runbooks UI tab, healthy-run fixtures, MCP cleanup, and expanded test suite (37/37 passing). |

---

## Acceptance Criteria Verification Checklist

- [x] Node.js LTS (v24.22.1) and Python 3.12 verified.
- [x] FastAPI (0.162.0) and Uvicorn installed and running on port 8000.
- [x] 6 realistic synthetic failure scenarios created across Airflow runs, logs, schemas, and source scripts.
- [x] Abstract adapter base classes (`AirflowAdapterBase`, `CodeRepoAdapterBase`, `IncidentKnowledgeAdapterBase`) and `SyntheticAirflowAdapter` implemented with directory sandboxing.
- [x] Versioned API endpoints created (`/api/v1/health`, `/dashboard`, `/runs`, `/source`, `/integrations/status`, `/investigations`, `/mcp/tools`, `/mcp/call`).
- [x] Multi-Agent Collaborative System: `TriageAgent`, `CodeSchemaAuditorAgent`, `ReviewerCriticAgent` coordinated via LangGraph StateGraph (Week 10).
- [x] LangGraph `MemorySaver` session checkpointing with thread isolation (Week 9).
- [x] Standard Model Context Protocol (MCP) discovery and execution server (Week 8).
- [x] Human-in-the-Loop Operational Remediation Sign-Off gate (Week 11).
- [x] Dual LLM synthesis hook (Gemini / Claude) with deterministic fallback and exit code 137 guardrail.
- [x] Full test suite: **37/37 tests passing** (unit, API/RBAC integration, multi-agent, MCP, security, and 6-scenario evaluation harness).
- [x] React 19 + TypeScript + Vite + Tailwind CSS v4 dashboard built with zero errors (`npm run build` passed).
- [x] Persistent **DEMO / SYNTHETIC DATA** banner visible on top navbar.
- [x] Dark / Light theme toggle implemented with `localStorage` persistence.
- [x] Workspace investigation triggering live agent investigation with visual reasoning state.
- [x] Investigation Report screen with verified findings, evidence snippets, multi-agent trace docket, JSON export, and Markdown (.md) download.
- [x] Incident History table with live report reopening.
- [x] Future Real-Data Integration Guide (`docs/future_real_integration.md`) completed.
