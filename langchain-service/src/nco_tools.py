"""
NCO Tools for LangChain Agents

Custom tools for interacting with NCO API Gateway.
"""

import httpx
from langchain_core.tools import BaseTool
from pydantic import Field

from .settings import get_settings


class NCOTaskTool(BaseTool):
    """Tool for submitting tasks to NCO AI providers."""

    name: str = "nco_task"
    description: str = """Submit a task to an NCO AI provider.
Use this when you need to delegate work to a specific AI like:
- claude-code: Complex code analysis and generation
- gemini: Research and general knowledge
- codex: Code completion and generation
- ollama: Local model for quick responses
- opencode: Super provider with 75+ LLMs
"""
    provider: str = Field(default="gemini")

    async def _arun(self, query: str) -> str:
        """Async submit task to NCO."""
        settings = get_settings()
        async with httpx.AsyncClient() as client:
            response = await client.post(
                f"{settings.nco_api_url}/api/task",
                json={
                    "prompt": query,
                    "provider": self.provider,
                    "mode": "langchain",
                },
                timeout=120.0,
            )
            if response.status_code != 200:
                return f"Error: NCO API returned {response.status_code}"

            data = response.json()
            return data.get("result", data.get("error", "No response"))

    def _run(self, query: str) -> str:
        """Sync wrapper for _arun."""
        import asyncio
        return asyncio.run(self._arun(query))


class NCOCodeReviewTool(BaseTool):
    """Tool for AI-powered code review."""

    name: str = "nco_code_review"
    description: str = """Request an AI code review.
Use this when you need to review code for:
- Best practices
- Security issues
- Performance improvements
- Code style
"""

    async def _arun(self, code: str) -> str:
        """Async request code review."""
        settings = get_settings()
        async with httpx.AsyncClient() as client:
            response = await client.post(
                f"{settings.nco_api_url}/api/task",
                json={
                    "prompt": f"Review this code and provide feedback:\n\n```\n{code}\n```",
                    "provider": "claude-code",
                    "mode": "code_review",
                },
                timeout=180.0,
            )
            if response.status_code != 200:
                return f"Error: Code review failed with {response.status_code}"

            data = response.json()
            return data.get("result", "No review generated")

    def _run(self, code: str) -> str:
        """Sync wrapper."""
        import asyncio
        return asyncio.run(self._arun(code))


class NCOSearchTool(BaseTool):
    """Tool for searching in NCO knowledge base."""

    name: str = "nco_search"
    description: str = """Search the NCO knowledge base and codebase.
Use this when you need to:
- Find information about NCO features
- Search for code patterns
- Look up documentation
"""

    async def _arun(self, query: str) -> str:
        """Async search NCO."""
        settings = get_settings()
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{settings.nco_api_url}/api/search",
                params={"q": query, "limit": 5},
                timeout=30.0,
            )
            if response.status_code != 200:
                return f"Search failed: {response.status_code}"

            data = response.json()
            results = data.get("results", [])
            if not results:
                return "No results found"

            formatted = []
            for r in results:
                formatted.append(f"- {r.get('title', 'Untitled')}: {r.get('snippet', '')}")
            return "\n".join(formatted)

    def _run(self, query: str) -> str:
        """Sync wrapper."""
        import asyncio
        return asyncio.run(self._arun(query))


class NCOHealthTool(BaseTool):
    """Tool for checking NCO system health."""

    name: str = "nco_health"
    description: str = """Check NCO system health and AI provider status.
Use this when you need to:
- Verify system is operational
- Check which AI providers are available
- Monitor rate limits
"""

    async def _arun(self, _: str = "") -> str:
        """Async check health."""
        settings = get_settings()
        async with httpx.AsyncClient() as client:
            try:
                response = await client.get(
                    f"{settings.nco_api_url}/health",
                    timeout=10.0,
                )
                if response.status_code != 200:
                    return f"NCO unhealthy: {response.status_code}"

                data = response.json()
                status = data.get("status", "unknown")
                providers = data.get("providers", {})

                result = f"NCO Status: {status}\n"
                result += "Available Providers:\n"
                for name, info in providers.items():
                    state = "online" if info.get("available") else "offline"
                    result += f"  - {name}: {state}\n"
                return result

            except httpx.RequestError as e:
                return f"Cannot reach NCO: {str(e)}"

    def _run(self, query: str = "") -> str:
        """Sync wrapper."""
        import asyncio
        return asyncio.run(self._arun(query))


def get_nco_tools() -> list[BaseTool]:
    """Get all NCO tools."""
    return [
        NCOTaskTool(),
        NCOCodeReviewTool(),
        NCOSearchTool(),
        NCOHealthTool(),
    ]


def get_nco_tool_by_name(name: str) -> BaseTool | None:
    """Get a specific tool by name."""
    tools = {
        "nco_task": NCOTaskTool(),
        "nco_code_review": NCOCodeReviewTool(),
        "nco_search": NCOSearchTool(),
        "nco_health": NCOHealthTool(),
    }
    return tools.get(name)
