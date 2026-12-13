from typing import Any, Dict, List
from backend.adapters.synthetic_airflow import (
    SyntheticAirflowAdapter,
    SyntheticCodeRepoAdapter,
    SyntheticIncidentKnowledgeAdapter,
)

synthetic_airflow = SyntheticAirflowAdapter()
synthetic_repo = SyntheticCodeRepoAdapter()
synthetic_incidents = SyntheticIncidentKnowledgeAdapter()


class MCPToolServer:
    """Model Context Protocol (MCP) compatible Tool Server.
    
    Exposes investigator diagnostic tools using the standard MCP JSON Schema format.
    """

    def list_tools(self) -> List[Dict[str, Any]]:
        return [
            {
                "name": "fetch_telemetry",
                "description": "Fetch pipeline metadata, task status, execution dates, and error summaries.",
                "inputSchema": {
                    "type": "object",
                    "properties": {
                        "run_id": {"type": "string", "description": "The execution run ID (e.g. run_001)"}
                    },
                    "required": ["run_id"]
                }
            },
            {
                "name": "parse_task_log",
                "description": "Extract raw execution log lines for a specific failed task.",
                "inputSchema": {
                    "type": "object",
                    "properties": {
                        "run_id": {"type": "string", "description": "The execution run ID"},
                        "task_id": {"type": "string", "description": "The task ID (e.g. aggregate_metrics)"}
                    },
                    "required": ["run_id", "task_id"]
                }
            },
            {
                "name": "fetch_source_code",
                "description": "Retrieve repository source code at a crash line to audit logic.",
                "inputSchema": {
                    "type": "object",
                    "properties": {
                        "script_id": {"type": "string", "description": "Script file name (e.g. transform_users.py)"}
                    },
                    "required": ["script_id"]
                }
            },
            {
                "name": "inspect_schema",
                "description": "Inspect and compare table schemas for divergence or evolution differences.",
                "inputSchema": {
                    "type": "object",
                    "properties": {
                        "dag_id": {"type": "string", "description": "Pipeline DAG identifier"},
                        "task_id": {"type": "string", "description": "Task identifier"}
                    },
                    "required": ["dag_id", "task_id"]
                }
            },
            {
                "name": "search_incidents",
                "description": "Query historical incident knowledge base and post-mortems using semantic search.",
                "inputSchema": {
                    "type": "object",
                    "properties": {
                        "query": {"type": "string", "description": "Search query or error snippet"}
                    },
                    "required": ["query"]
                }
            }
        ]

    def call_tool(self, name: str, arguments: Dict[str, Any]) -> Any:
        if name == "fetch_telemetry":
            run_id = arguments.get("run_id", "")
            run = synthetic_airflow.get_run(run_id)
            return run.model_dump() if run else None
        elif name == "parse_task_log":
            from backend.tools.log_parser import parse_task_log as parse_log_fn
            if "log_content" in arguments:
                return parse_log_fn(arguments["log_content"]).model_dump()
            run_id = arguments.get("run_id", "")
            task_id = arguments.get("task_id", "")
            raw_logs = synthetic_airflow.get_task_logs(run_id=run_id, task_id=task_id)
            return parse_log_fn(raw_logs).model_dump()
        elif name == "fetch_source_code":
            return synthetic_repo.get_source_code(
                script_id=arguments.get("script_id", "")
            )
        elif name == "inspect_schema":
            from backend.tools.schema_inspector import inspect_schema_difference
            return inspect_schema_difference(
                dag_id=arguments.get("dag_id", ""),
                task_id=arguments.get("task_id", "")
            )
        elif name == "search_incidents":
            return synthetic_incidents.search_incidents(
                query=arguments.get("query", "")
            )
        else:
            raise ValueError(f"Unknown tool: '{name}'")
