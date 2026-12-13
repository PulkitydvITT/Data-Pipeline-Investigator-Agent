# Future Real-Data Integration Guide: Transitioning from Prototype to Production

This document outlines the concrete technical migration path for transitioning the **Data Pipeline Investigator** from the current synthetic fixture-based prototype into an enterprise production deployment connected to live Apache Airflow clusters and live Git version control repositories.

---

## 1. Adapter Abstraction Architecture

The application was intentionally architected using the **Hexagonal Adapter Pattern**. The LangGraph investigation agent and FastAPI backend depend solely on abstract interfaces:

```
+-----------------------------------------------------------+
|               LangGraph Single Agent Core                 |
+-----------------------------------------------------------+
                             |
         +-------------------+-------------------+
         |                                       |
+------------------------+             +------------------------+
|   AirflowAdapterBase   |             |  CodeRepoAdapterBase   |
+------------------------+             +------------------------+
    ^                ^                     ^                ^
    |                |                     |                |
+------------+  +--------------+     +------------+  +---------------+
| Synthetic  |  | Real Airflow |     | Synthetic  |  |  Real GitHub  |
|  Adapter   |  | REST Adapter |     |  Adapter   |  | /GitLab Adptr |
+------------+  +--------------+     +------------+  +---------------+
```

The runtime dynamically selects the adapter based on the `ENVIRONMENT` configuration flag:
- `ENVIRONMENT=SYNTHETIC`: Uses `SyntheticAirflowAdapter` & `SyntheticCodeRepoAdapter` (offline-safe fixtures).
- `ENVIRONMENT=PRODUCTION`: Uses `RealAirflowRestAdapter` & `RealGitHubAdapter`.

---

## 2. Real Airflow REST API Integration

### 2.1 Interface Implementation (`backend/adapters/real_airflow.py`)

```python
import httpx
from typing import List, Optional
from backend.adapters.base import AirflowAdapterBase
from backend.schemas.run import PipelineRun, TaskInstance

class RealAirflowRestAdapter(AirflowAdapterBase):
    def __init__(self, base_url: str, api_token: str):
        self.base_url = base_url.rstrip("/")
        self.headers = {
            "Authorization": f"Bearer {api_token}",
            "Content-Type": "application/json"
        }

    def list_pipeline_runs(self, limit: int = 50) -> List[PipelineRun]:
        url = f"{self.base_url}/api/v1/dags/~/dagRuns?limit={limit}&order_by=-execution_date"
        with httpx.Client(timeout=10.0) as client:
            resp = client.get(url, headers=self.headers)
            resp.raise_for_status()
            data = resp.json()
            # Map Airflow JSON schema to PipelineRun Pydantic models
            ...

    def get_task_logs(self, run_id: str, task_id: str, try_number: int = 1) -> str:
        url = f"{self.base_url}/api/v1/dags/{dag_id}/dagRuns/{run_id}/taskInstances/{task_id}/logs/{try_number}"
        with httpx.Client(timeout=15.0) as client:
            resp = client.get(url, headers=self.headers)
            resp.raise_for_status()
            return resp.text
```

### 2.2 Airflow Automated Trigger (`on_failure_callback`)

Instead of manual UI triggers, Airflow DAGs can automatically notify the investigator immediately when a task crashes:

```python
# airflow/plugins/investigator_callback.py
import requests

def notify_pipeline_investigator(context):
    dag_id = context['dag'].dag_id
    task_id = context['task_instance'].task_id
    run_id = context['run_id']
    
    payload = {
        "run_id": run_id,
        "task_id": task_id,
        "dag_id": dag_id,
        "environment": "PRODUCTION"
    }
    
    try:
        requests.post(
            "http://pipeline-investigator.internal/api/v1/investigations",
            json=payload,
            timeout=5.0
        )
    except Exception as exc:
        print(f"Failed to trigger investigator agent: {exc}")

# In DAG definition:
default_args = {
    'owner': 'data-engineering',
    'on_failure_callback': notify_pipeline_investigator,
}
```

---

## 3. Real Git Repository Integration

### 3.1 Interface Implementation (`backend/adapters/real_github.py`)

```python
import httpx
from typing import Optional
from backend.adapters.base import CodeRepoAdapterBase

class RealGitHubAdapter(CodeRepoAdapterBase):
    def __init__(self, github_token: str, default_org_repo: str):
        self.token = github_token
        self.default_repo = default_org_repo
        self.headers = {
            "Authorization": f"Bearer {github_token}",
            "Accept": "application/vnd.github.v3.raw"
        }

    def get_source_code(self, script_path: str, ref: str = "main") -> Optional[str]:
        # Scoped strictly to repository scripts directory (anti-directory traversal)
        clean_path = script_path.lstrip("/").replace("..", "")
        url = f"https://api.github.com/repos/{self.default_repo}/contents/{clean_path}?ref={ref}"
        
        with httpx.Client(timeout=8.0) as client:
            resp = client.get(url, headers=self.headers)
            if resp.status_code == 200:
                return resp.text
            return None
```

### 3.2 Required GitHub Permissions
- GitHub App or Fine-Grained Personal Access Token (PAT).
- Repository Permission: `Repository contents: Read-only`.
- Secret stored securely in production vault (never in code or git).

---

## 4. Production Vector Store for Runbooks

In the prototype, `incident_store.py` provides an offline-safe in-memory similarity matcher. For enterprise scale with thousands of historical postmortems and confluence runbooks:
- **Provider:** Pinecone, Qdrant, Milvus, or PostgreSQL with `pgvector`.
- **Embeddings:** `text-embedding-3-small` or internal self-hosted HuggingFace `all-MiniLM-L6-v2`.
- **Sync Pipeline:** Nightly ingestion of resolved Jira incident tickets, Slack `#data-ops-incidents` resolution threads, and Datadog incident summaries.

---

## 5. Security & Isolation Invariants

1. **Read-Only Telemetry:**
   The investigator agent possesses zero mutation rights in Airflow or Git. It cannot cancel runs, push commits, or modify databases.
2. **Untrusted Input Boundary Tags:**
   External logs and source code retrieved over the network are always wrapped in `<untrusted_logs>` and `<untrusted_source_code>` XML boundary tags before passing to the LLM to prevent prompt injection attacks.
3. **Deterministic Guardrails:**
   Abrupt termination (exit code 137 / SIGKILL) without tracebacks remains strictly categorized as `INSUFFICIENT_EVIDENCE` to prevent LLM hallucinations from misleading engineers.

