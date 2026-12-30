# Pipeline Investigator — AI-Powered Data Pipeline Incident Analysis Agent

> **Enterprise Prototype** | Built with **LangGraph**, **FastAPI**, and **React 19 + TypeScript + Tailwind CSS**  
> Persistent Indicator: `DEMO / SYNTHETIC DATA` mode enabled.

---

## 🌟 Overview

**Pipeline Investigator** is an agentic AI system designed to automate root-cause diagnosis for failed data pipelines (such as Apache Airflow DAGs). When a pipeline task crashes, the investigator:
1. Gathers execution telemetry and task execution logs.
2. Parses traceback exceptions, error messages, and abrupt termination signals (e.g. Exit Code 137 / OOM).
3. Inspects the exact Python source code and line number where the error occurred.
4. Performs schema diff comparisons between staging tables and warehouse targets.
5. Queries historical incident memory for relevant runbooks and resolution precedents.
6. Evaluates collected evidence to establish confidence.
7. Generates an evidence-backed Pydantic investigation report with actionable remediation steps and verification checklists.

---

## 🏗️ Architecture

The system uses a **LangGraph Multi-Agent Collaborative System (Weeks 6, 9, 10)**:

```
+-------------------------------------------------------------+
|              LangGraph Multi-Agent Workflow                 |
+-------------------------------------------------------------+
  |
  +--> [1. TriageAgent]              -> Telemetry & traceback signature specialist
  |
  +--> [2. CodeSchemaAuditorAgent]   -> Source script & table schema auditor
  |
  +--> [3. ReviewerCriticAgent]      -> Quality, evidence scrutiny & confidence critic
  |
  +--> [4. State Checkpointer]       -> MemorySaver thread-level session persistence
  |
  +--> [5. Report Synthesizer]       -> Evidence-backed report with human gate
```

### Pluggable Adapter Pattern & MCP Server
- **MCP (Model Context Protocol) Server (Week 8):** Exposes tools via standard MCP schemas (`/api/v1/mcp/tools` & `/api/v1/mcp/call`).
- **Human-in-the-Loop Operational Gate (Week 11):** Platform engineers review and approve/reject remediation plans before deployment.
- **Airflow & Code Adapters:** Clean interfaces (`AirflowAdapterBase`, `CodeRepoAdapterBase`) for switching between synthetic test data and live company clusters.

---

## 🧪 6 Supported Failure Scenarios

| Scenario | DAG ID | Task ID | Category | Expected Diagnosis | Confidence |
|---|---|---|---|---|---|
| **1** | `customer_analytics_daily` | `transform_customer_metrics` | `missing_column` | `KeyError: 'customer_id'` due to upstream rename to `'cust_uuid'`. | `HIGH` |
| **2** | `orders_warehouse_sync` | `load_fact_orders` | `schema_mismatch` | `SchemaMismatchError`: Warehouse expects 12 columns, CDC stream provided 11 (missing `tax_amount`). | `HIGH` |
| **3** | `fx_rates_ingestion` | `fetch_latest_rates` | `api_timeout` | `ConnectTimeout` (30s timeout) to partner gateway without assuming remote server down. | `MEDIUM` |
| **4** | `inventory_snapshot_etl` | `parse_warehouse_stock` | `invalid_data_type` | `ValueError`: literal string `'N/A'` cannot be cast to float for `SKU-499120`. | `HIGH` |
| **5** | `payment_transactions_stream` | `validate_transaction_uniqueness` | `duplicate_records` | Primary key uniqueness violation: 48 duplicate occurrences of `'TXN-984210'`. | `HIGH` |
| **6** | `ml_feature_store_refresh` | `build_user_embeddings` | `unknown_failure` | Abrupt termination (`exit code 137` / SIGKILL / OOM). Invariant guardrail strictly enforces `INSUFFICIENT_EVIDENCE`. | `INSUFFICIENT_EVIDENCE` |

---

## 🚀 Quick Start

### 1. Prerequisites
- Python 3.12+
- Node.js v20+ / v24+ & npm

### 2. Install Dependencies (From Scratch)
```powershell
# From the repository root (AI_KICK_OFF):
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r data-pipeline-investigator/requirements.txt
npm install --prefix data-pipeline-investigator/frontend
Copy-Item data-pipeline-investigator/.env.example data-pipeline-investigator/.env
```
*(Optional: add `GEMINI_API_KEY`, `ANTHROPIC_API_KEY`, or `JWT_SECRET` in `data-pipeline-investigator/.env`. Everything still works offline without keys.)*

### 3. Run Backend (FastAPI)
```powershell
# From AI_KICK_OFF root:
$env:PYTHONPATH="data-pipeline-investigator"
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```
- API Health Check: `http://127.0.0.1:8000/api/v1/health`
- Interactive OpenAPI Docs: `http://127.0.0.1:8000/docs`

### 4. Run Frontend (React + Vite)
```powershell
# In another terminal:
npm run dev --prefix data-pipeline-investigator/frontend -- --host 127.0.0.1
```
- Open browser at: `http://localhost:5173`

### 5. Seeded Demo Accounts (Auto-Created in `data/users.json`)
| Role | Email | Password |
|---|---|---|
| `ENGINEER` | `engineer@company.com` | `Engineer@123` |
| `LEAD` | `lead@company.com` | `Lead@123` |
| `ADMIN` | `admin@company.com` | `Admin@123` |

---

## 🧪 Running Automated Tests

Run the full automated test suite (unit tests, API integration tests, and full 6-scenario evaluation harness):

```powershell
.\.venv\Scripts\python.exe -m pytest data-pipeline-investigator/tests -v
```

Expected result: **37 passed** (unit, API/RBAC integration, and 6-scenario evaluation harness).

---

## ⚙️ Configuration (`.env`)

Configuration settings are read from `data-pipeline-investigator/.env`:

```ini
LLM_PROVIDER=gemini        # "gemini" or "claude"
GEMINI_API_KEY=            # Optional: for live LLM summary synthesis
ANTHROPIC_API_KEY=         # Optional: for Claude live synthesis
ENVIRONMENT=SYNTHETIC      # Keeps DEMO / SYNTHETIC DATA safety banner active
PORT=8000
HOST=127.0.0.1
```

> **Note on Offline Independence:** The application works 100% offline without any API keys. If keys are omitted or offline, the agent smoothly uses verified deterministic diagnostic rules.

---

## 📂 Project Structure

```
data-pipeline-investigator/
├── backend/
│   ├── adapters/          # Pluggable Airflow & Code Repo adapters
│   ├── agent/             # LangGraph StateGraph, nodes, router & reporter
│   ├── api/v1/            # FastAPI REST endpoints
│   ├── schemas/           # Pydantic data models
│   ├── tools/             # Log parser, schema inspector, incident memory
│   ├── config.py          # Pydantic Settings
│   └── main.py            # FastAPI application entrypoint
├── frontend/
│   ├── src/
│   │   ├── components/    # Navbar, Sidebar, status pills
│   │   ├── pages/         # Dashboard, Runs, Workspace, Report, History, Settings
│   │   ├── services/      # Axios/Fetch API client
│   │   └── types/         # TypeScript interfaces
│   └── package.json
├── fixtures/              # Synthetic Airflow runs, logs, schemas & code
├── tests/
│   ├── evaluation/        # 6-scenario automated evaluation harness
│   ├── integration/       # FastAPI REST endpoint integration tests
│   └── unit/              # Adapters and LangGraph agent unit tests
└── docs/
    ├── architecture.md
    ├── implementation_plan.md
    ├── development_log.md
    └── future_real_integration.md
```

