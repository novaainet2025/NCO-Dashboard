"""
NCO Custom Tools for LangChain Agent

Provides tools for interacting with NCO system components:
- Kanban task search
- Code analysis
- Plan search
- Session memory access
"""

from typing import Optional, Type
import httpx
from langchain.tools import BaseTool
from pydantic import BaseModel, Field

from config.settings import settings


class KanbanSearchInput(BaseModel):
    """Input schema for Kanban search"""
    query: str = Field(description="Search query for Kanban tasks")
    workspace: str = Field(default="NCO-Dashboard", description="Workspace name")
    status: Optional[str] = Field(
        default=None,
        description="Filter by status: pending, in_progress, completed, blocked"
    )


class KanbanSearchTool(BaseTool):
    """Search NCO Kanban board for tasks"""
    name: str = "kanban_search"
    description: str = "Search the NCO Kanban board for tasks. Use this to find pending work, check task status, or find tasks by keyword."
    args_schema: Type[BaseModel] = KanbanSearchInput

    async def _arun(
        self,
        query: str,
        workspace: str = "NCO-Dashboard",
        status: Optional[str] = None,
    ) -> str:
        """Search Kanban tasks via NCO API"""
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                params = {"workspace": workspace, "search": query}
                if status:
                    params["status"] = status

                response = await client.get(
                    f"{settings.nco_dashboard_url}/api/kanban/tasks",
                    params=params,
                )

                if response.status_code != 200:
                    return f"Error accessing Kanban API: {response.status_code}"

                data = response.json()
                tasks = data.get("tasks", [])

                if not tasks:
                    return f"No tasks found for query: {query}"

                # Format results
                results = []
                for task in tasks[:5]:  # Limit to 5
                    results.append(
                        f"- [{task.get('status', 'unknown')}] {task.get('title', 'Untitled')}"
                        f" (ID: {task.get('id', 'N/A')})"
                    )

                return f"Found {len(tasks)} tasks:\n" + "\n".join(results)

        except Exception as e:
            return f"Error searching Kanban: {str(e)}"

    def _run(self, *args, **kwargs) -> str:
        """Sync version - not recommended"""
        import asyncio
        return asyncio.run(self._arun(*args, **kwargs))


class CodeAnalysisInput(BaseModel):
    """Input schema for code analysis"""
    file_path: str = Field(description="Path to the file to analyze (relative to project root)")


class CodeAnalysisTool(BaseTool):
    """Analyze code files in the project"""
    name: str = "code_analysis"
    description: str = "Read and analyze a code file. Use this to understand code structure, find implementations, or check file contents."
    args_schema: Type[BaseModel] = CodeAnalysisInput

    async def _arun(self, file_path: str) -> str:
        """Analyze a code file via NCO API"""
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                response = await client.get(
                    f"{settings.nco_dashboard_url}/api/file-tree/read",
                    params={"path": file_path},
                )

                if response.status_code != 200:
                    return f"Error reading file: {response.status_code}"

                data = response.json()
                content = data.get("content", "")

                if not content:
                    return f"File is empty or not found: {file_path}"

                # Truncate if too long
                if len(content) > 2000:
                    content = content[:2000] + "\n... (truncated)"

                # Basic analysis
                lines = content.split("\n")
                return (
                    f"File: {file_path}\n"
                    f"Lines: {len(lines)}\n"
                    f"Size: {len(content)} chars\n"
                    f"---\n{content}"
                )

        except Exception as e:
            return f"Error analyzing file: {str(e)}"

    def _run(self, *args, **kwargs) -> str:
        import asyncio
        return asyncio.run(self._arun(*args, **kwargs))


class PlanSearchInput(BaseModel):
    """Input schema for plan search"""
    query: str = Field(description="Search query for plans")
    workspace: Optional[str] = Field(default=None, description="Filter by workspace")


class PlanSearchTool(BaseTool):
    """Search NCO plans and project documentation"""
    name: str = "plan_search"
    description: str = "Search NCO plans for project documentation, specifications, and AI collaboration records."
    args_schema: Type[BaseModel] = PlanSearchInput

    async def _arun(
        self,
        query: str,
        workspace: Optional[str] = None,
    ) -> str:
        """Search plans via NCO API"""
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                params = {"search": query}
                if workspace:
                    params["workspace"] = workspace

                response = await client.get(
                    f"{settings.nco_dashboard_url}/api/plans",
                    params=params,
                )

                if response.status_code != 200:
                    return f"Error accessing Plans API: {response.status_code}"

                data = response.json()
                plans = data.get("plans", [])

                if not plans:
                    return f"No plans found for query: {query}"

                # Format results
                results = []
                for plan in plans[:3]:  # Limit to 3
                    title = plan.get("title", "Untitled")
                    status = plan.get("status", "unknown")
                    completeness = plan.get("completeness", 0)
                    results.append(f"- [{status}] {title} ({completeness}% complete)")

                return f"Found {len(plans)} plans:\n" + "\n".join(results)

        except Exception as e:
            return f"Error searching plans: {str(e)}"

    def _run(self, *args, **kwargs) -> str:
        import asyncio
        return asyncio.run(self._arun(*args, **kwargs))


class SessionMemoryInput(BaseModel):
    """Input schema for session memory"""
    session_id: str = Field(description="Session ID to retrieve history for")
    limit: int = Field(default=10, description="Number of recent messages to retrieve")


class SessionMemoryTool(BaseTool):
    """Access NCO session memory"""
    name: str = "session_memory"
    description: str = "Retrieve conversation history from a session. Use this to recall previous discussions or context."
    args_schema: Type[BaseModel] = SessionMemoryInput

    async def _arun(
        self,
        session_id: str,
        limit: int = 10,
    ) -> str:
        """Get session history"""
        try:
            from memory.redis_memory import memory_manager

            history = await memory_manager.get_history(session_id)

            if not history:
                return f"No history found for session: {session_id}"

            # Format recent messages
            recent = history[-limit:]
            results = []
            for msg in recent:
                msg_type = msg.get("type", "unknown")
                content = msg.get("data", {}).get("content", "")[:100]
                role = "User" if msg_type == "human" else "AI"
                results.append(f"[{role}]: {content}...")

            return f"Session {session_id} history ({len(history)} total):\n" + "\n".join(results)

        except Exception as e:
            return f"Error retrieving session: {str(e)}"

    def _run(self, *args, **kwargs) -> str:
        import asyncio
        return asyncio.run(self._arun(*args, **kwargs))


# Tool registry - all available NCO tools
NCO_TOOLS = [
    KanbanSearchTool(),
    CodeAnalysisTool(),
    PlanSearchTool(),
    SessionMemoryTool(),
]


def get_tools() -> list:
    """Get all NCO tools"""
    return NCO_TOOLS


def get_tool_descriptions() -> str:
    """Get formatted tool descriptions for prompt"""
    descriptions = []
    for tool in NCO_TOOLS:
        descriptions.append(f"- {tool.name}: {tool.description}")
    return "\n".join(descriptions)
