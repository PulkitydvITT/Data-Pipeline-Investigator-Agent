from typing import Any, Dict
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from backend.mcp.tool_server import MCPToolServer

router = APIRouter(prefix="/mcp", tags=["mcp"])
mcp_server = MCPToolServer()


class CallToolRequest(BaseModel):
    name: str = Field(..., description="Name of the MCP tool to call")
    arguments: Dict[str, Any] = Field(default_factory=dict, description="Tool arguments")


@router.get("/tools")
def list_tools() -> Dict[str, Any]:
    """List available tools conforming to the MCP Specification."""
    return {"tools": mcp_server.list_tools()}


@router.post("/call")
def call_tool(req: CallToolRequest) -> Dict[str, Any]:
    """Execute an MCP tool by name and arguments."""
    try:
        result = mcp_server.call_tool(req.name, req.arguments)
        return {
            "result": result,
            "content": [
                {
                    "type": "text",
                    "text": str(result)
                }
            ]
        }
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"MCP Tool execution error: {str(e)}")
from typing import Any, Dict
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from backend.mcp.tool_server import MCPToolServer

router = APIRouter(prefix="/mcp", tags=["mcp"])
mcp_server = MCPToolServer()


class CallToolRequest(BaseModel):
    name: str = Field(..., description="Name of the MCP tool to call")
    arguments: Dict[str, Any] = Field(default_factory=dict, description="Tool arguments")


@router.get("/tools")
def list_tools() -> Dict[str, Any]:
    """List available tools conforming to the MCP Specification."""
    return {"tools": mcp_server.list_tools()}


@router.post("/call")
def call_tool(req: CallToolRequest) -> Dict[str, Any]:
    """Execute an MCP tool by name and arguments."""
    try:
        result = mcp_server.call_tool(req.name, req.arguments)
        return {
            "result": result,
            "content": [
                {
                    "type": "text",
                    "text": str(result)
                }
            ]
        }
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"MCP Tool execution error: {str(e)}")

