# Development Log — Pipeline Investigator

## Phase 0: Workspace Inspection & Planning
- **Date**: 2026-10-26
- **Status**: Completed
- **Activities**:
  - Inspected existing repository structure (`AI_KICK_OFF`). Found course folders `week-01` to `week-12-capstone` and `basic_agent.py`.
  - Decided to isolate the new application in `data-pipeline-investigator/` to prevent overwriting learning material.
  - Automatically installed Node.js LTS (v24.22.1) and npm (v11.19.1) via `winget`.
  - Installed `fastapi`, `uvicorn`, `pydantic-settings`, and `pytest` in the workspace Python virtual environment (`.venv`).
  - Aligned on user preferences:
    - Dual LLM provider support (Gemini & Claude selectable via `.env`).
    - 2-second polling for investigation status tracking.
    - Dark / Light UI theme toggle with persistent enterprise aesthetic.

---

## Phase 1: UI Foundation & Synthetic Dashboard
- **Date**: 2026-10-26
- **Status**: Completed

---

## Phase 2 & 3: LangGraph Agent & Investigation Engine Integration
- **Date**: 2026-11-03
- **Status**: Completed
- **Architecture Implemented**:
  - **Framework**: `langgraph>=1.2.19` and `langchain-core>=1.7.4`
  - **Graph State**: `InvestigationState` in `backend/agent/state.py` tracking logs, stack trace, source snippet, schema comparison, and incident history.
  - **StateGraph Nodes** in `backend/agent/nodes.py`:
    1. `fetch_telemetry_node`: Extracts Airflow task status and execution logs.
    2. `parse_error_node`: Deterministically parses traceback, exception type, line numbers, and error messages.
    3. `fetch_source_code_node`: Reads target Python script around the error line.
    4. `inspect_schema_node`: Compares source vs destination schema definitions.
    5. `search_incidents_node`: Queries historical incident store (ChromaDB / vector similarity search).
    6. `evaluate_evidence_node`: Evaluates whether diagnostic evidence is sufficient or loop limits reached.
    7. `generate_structured_report`: Assembles validated Pydantic `InvestigationReport` with confirmed findings, root cause, confidence score, and tool activity audit.
  - **API Integration**:
    - `POST /api/v1/investigations`: Executes LangGraph agent workflow and persists report.
    - `GET /api/v1/investigations/{id}`: Retrieves full report.
    - `GET /api/v1/investigations`: Lists historical audits.
  - **Frontend Integration**:
    - Replaced mocked timeout with live `POST /api/v1/investigations` call in `InvestigationWorkspacePage.tsx`.
    - Real-time status badge: *"LangGraph Agent Reasoning..."*
    - Live report viewer displaying root cause, confidence badges, evidence excerpts, and tool audit trail.
- **Verification Results**:
  - `15 / 15` backend unit & integration tests passing (`pytest tests/ -v`).
  - Frontend TypeScript build: 0 errors (`npm run build`).
  - Both backend (port 8000) and frontend (port 5173) running live.
- **Artifacts Created**:
  - **Architecture & Planning Docs**:
    - `docs/architecture.md`: System layout, abstraction boundaries, security policies.
    - `docs/implementation_plan.md`: Phase status and acceptance tracking.
    - `docs/development_log.md`: Living record of decisions and test runs.
  - **Fixtures (`fixtures/`)**:
    - `airflow/runs.json`: 8 pipeline runs (6 distinct failure scenarios + 2 successful baseline runs).
    - `logs/`: Realistic tracebacks for missing column, schema mismatch, API timeout, invalid data type, duplicate records, and unknown failure (exit code 137).
    - `source_code/`: 6 realistic Python pipeline scripts (`transform_customers.py`, `load_fact_orders.py`, etc.).
    - `schemas/`: Input/output schema contracts and difference descriptors.
    - `incidents/`: Historical incident resolution knowledge base.
    - `expected_results/eval_ground_truth.json`: Evaluation criteria (kept strictly isolated from runtime agent).
  - **Backend Layer (`backend/`)**:
    - `config.py`: Environment configuration via Pydantic Settings.
    - `schemas/`: Pydantic models for runs, tasks, metrics, and investigation reports.
    - `adapters/`: `AirflowAdapterBase`, `CodeRepoAdapterBase`, `SyntheticAirflowAdapter` with path-traversal sandboxing.
    - `api/v1/`: `/health`, `/dashboard`, `/runs`, `/runs/{id}`, `/runs/{id}/tasks/{id}/logs`, `/source/{id}`, `/integrations/status`.
    - `main.py`: FastAPI server with CORS middleware.
  - **Frontend Layer (`frontend/`)**:
    - React 19 + TypeScript + Vite + Tailwind CSS v4.
    - Persistent **DEMO / SYNTHETIC DATA** banner on top navbar.
    - Dark & Light mode toggle with `localStorage` persistence.
    - Navigation sidebar with 6 distinct views.
    - Dashboard page displaying live KPI counts, category breakdown bars, and recent pipeline runs table.
    - Pipeline runs page with search, status filtering, and drill-down actions.
    - Settings page displaying synthetic mode status and future Airflow/GitHub/Server log integration matrix.
- **Verification Results**:
  - **Backend Tests**: 11 passed in 1.44s (`pytest tests/ -v`).
  - **Frontend Compilation**: `npm run build` completed with 0 errors (`dist/` generated).
  - **Server Endpoints**:
    - Backend: `http://127.0.0.1:8000/api/v1/health` -> HTTP 200 `{"status": "healthy", "environment": "SYNTHETIC"}`
    - Backend: `http://127.0.0.1:8000/api/v1/dashboard` -> HTTP 200 (real synthetic metrics delivered)
    - Frontend: `http://127.0.0.1:5173/` -> HTTP 200 OK

---

## Phase 4, 5, 6 & 7: Dual LLM Synthesis, Evaluation Harness & Real-Data Architecture
- **Date**: 2026-11-18
- **Status**: Completed
- **Activities & Achievements**:
  1. **Dual LLM Synthesis Hook (`backend/agent/reporter.py`)**:
     - Configured support for both Google Gemini (`gemini-3.8-flash`) and Anthropic Claude (`claude-3-7-sonnet-20250219`).
     - Safety boundary tags: Enclosed raw logs and source code in `<untrusted_logs>` and `<untrusted_source_code>`.
     - Invariant guardrail: Enforced that abrupt process kills (Exit Code 137 / SIGKILL) remain classified as `INSUFFICIENT_EVIDENCE` without LLM hallucinations.
     - Fault tolerance: Added graceful fallback to deterministic diagnostic rules on API quota limits, model timeouts, or network disconnection.
  2. **Automated Scenario Evaluation Harness (`tests/evaluation/test_scenarios_eval.py`)**:
     - Created automated parametric evaluation test suite executing all 6 failure scenarios through `investigation_agent.invoke()`.
     - Tested against ground truth expectations in `fixtures/expected_results/eval_ground_truth.json`:
       - Scenario 1 (Missing Column): verified `customer_id`, `cust_uuid`, `KeyError` (High confidence).
       - Scenario 2 (Schema Mismatch): verified `tax_amount`, column count discrepancy (High confidence).
       - Scenario 3 (API Timeout): verified `ConnectTimeout`, 30s timeout without assuming remote server down (Medium confidence).
       - Scenario 4 (Invalid Data Type): verified `ValueError`, `N/A`, `float` for `SKU-499120` (High confidence).
       - Scenario 5 (Duplicate Records): verified `TXN-984210` duplicate key violation (High confidence).
       - Scenario 6 (Unknown Failure): verified `insufficient_evidence`, `exit code 137`, and missing telemetry enumeration.
  3. **Frontend Report Polish (`InvestigationReportPage.tsx` & `IncidentHistoryPage.tsx`)**:
     - Added "Download Markdown (.md)" export button alongside "Download JSON" and "Copy Report".
     - Implemented clean Markdown template formatting with findings, evidence blockquotes, and verification checklists.
     - Verified history reopening workflow (`handleOpenReportFromHistory`) connecting `GET /api/v1/investigations/{id}` directly into the report viewer.
     - Frontend compilation verified: `npm run build` completed with 0 errors.
  4. **Future Real-Data Integration Guide (`docs/future_real_integration.md`)**:
     - Documented `RealAirflowRestAdapter` and `RealGitHubAdapter` interface implementations.
     - Specified authentication scopes, token storage, and read-only repository permissions.
     - Detailed Airflow `on_failure_callback` setup for instant automated incident investigation dispatch.
- **Verification Outcomes**:
  - Full backend test suite: **21 passed out of 21 tests** (`pytest data-pipeline-investigator/tests -v`).
  - Frontend production bundle: **0 TypeScript / Vite compilation errors**.

---

## Phase 8 & 9: Enterprise Multi-Agent System, MCP Server, Checkpointing & Human-in-the-Loop
- **Date**: 2026-11-25
- **Status**: Completed
- **Activities & Achievements**:
  1. **Multi-Agent Collaborative System (Week 10 Curriculum)**:
     - Implemented 3 distinct agent roles within LangGraph StateGraph:
       - `TriageAgent`: Extracts pipeline run telemetry and parses traceback signatures.
       - `CodeSchemaAuditorAgent`: Audits repository source code at crash lines, inspects table schemas for divergence, and queries historical incident runbooks.
       - `ReviewerCriticAgent`: Evaluates evidence sufficiency, validates confidence, and enforces guardrails (e.g. Exit Code 137 missing telemetry).
     - Full multi-agent coordination traces recorded in `report["agent_traces"]`.
  2. **Thread-Level State Checkpointing (Week 9 Curriculum)**:
     - Integrated LangGraph `MemorySaver` into compiled graph.
     - Implemented `CheckpointedAgentWrapper` providing automatic thread session management and checkpoint retrieval per investigation ID.
  3. **Model Context Protocol (MCP) Interface (Week 8 Curriculum)**:
     - Built `backend/mcp/tool_server.py` exposing all 5 tools (`fetch_telemetry`, `parse_task_log`, `fetch_source_code`, `inspect_schema`, `search_incidents`) in standard MCP JSON Schema format.
     - Created REST routes: `GET /api/v1/mcp/tools` (tool discovery catalog) and `POST /api/v1/mcp/call` (standard tool execution).
  4. **Human-in-the-Loop Operational Gate (Week 11 Curriculum)**:
     - Added operational remediation approval endpoints: `POST /api/v1/investigations/{id}/remediation`.
     - Integrated interactive approval UI in `InvestigationReportPage.tsx` with "Approve Remediation" and "Reject Fix" buttons, sign-off status pills, and audit attribution.
  5. **Verification & Testing**:
     - Automated test suite expanded to **23 tests**: all 23 passing (`pytest data-pipeline-investigator/tests -v`).
     - Frontend production bundle compiled cleanly with 0 TypeScript errors (`npm run build`).

---

## Phase 10: Auth, RBAC, Runbooks & Full Specification Alignment
- **Date**: 2026-12-27
- **Status**: Completed
- **Fixes Applied**:
  1. **Default `ENGINEER` Registration (`SCN-01`)**: Removed role dropdown from `LoginPage.tsx` and enforced `UserRole.ENGINEER` server-side in `AuthService.register()` and `RegisterRequest`.
  2. **Strict `403 Forbidden` Path Traversal (`F-08`, `SCN-19`)**: Rejected `..` / absolute paths via `is_relative_to()` + `PermissionError` in `SyntheticAirflowAdapter` / `SyntheticCodeRepoAdapter`, and switched `/source/{script_id:path}` so encoded traversal attempts return HTTP 403.
  3. **LLM Fence Cleanup & Pydantic Validation (`SCN-34`)**: Added `LLMSynthesisPayload` validation inside `_call_llm_synthesizer()` try/except so invalid JSON or wrong field types cleanly fall back to deterministic rules.
  4. **LangGraph Loop Guardrail (`F-14`, `SCN-31`)**: Wired `should_continue_router` with conditional edge to `deep_investigator_agent` when incomplete and below `max_iterations`.
  5. **HITL Review Notes, Escalate Button, Runbooks Tab & Clean Empty State**: Added optional review notes input, `Mark Escalated` button, recorded notes display, empty-state guard (removed fake fallback report), and a `Runbooks` tab inside `IncidentHistoryPage.tsx`.
  6. **Sidebar Count & Cleanup**: Fixed sidebar badge to show `failed_tasks`; removed duplicated code in `backend/api/v1/mcp.py`.
  7. **Healthy Run Fixtures**: Added missing log and Python stub script fixtures for the 2 healthy runs and 4 successful subtasks referenced in `fixtures/airflow/runs.json`.
- **Verification**:
  - Backend `pytest`: **37/37 passed** (6 eval + 13 unit + 18 integration).
  - Frontend `npm run build` (`tsc -b && vite build`): **0 errors**.
