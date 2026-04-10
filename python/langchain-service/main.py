"""
NCO LangChain Service

FastAPI service providing LangChain-powered endpoints for:
- Conversational RAG
- Agent execution with NCO tools
- Session memory management

Port: 6210
"""

import logging
from contextlib import asynccontextmanager
from typing import Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from config.settings import settings, LANGCHAIN_CONFIG
from memory.redis_memory import memory_manager
from chains.conversational_rag import conversational_rag
from tools.nco_tools import get_tools, get_tool_descriptions

# Configure logging
logging.basicConfig(
    level=logging.INFO if not settings.debug else logging.DEBUG,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger(__name__)


# Lifespan for startup/shutdown
@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup and shutdown events"""
    logger.info(f"Starting {settings.app_name} v{settings.app_version}")
    logger.info(f"Redis URL: {settings.redis_url}")
    logger.info(f"Default provider: {settings.default_provider}")
    yield
    # Shutdown
    logger.info("Shutting down...")
    await memory_manager.close()


# FastAPI app
app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="LangChain-powered AI service for NCO",
    lifespan=lifespan,
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Request/Response models
class ChatRequest(BaseModel):
    """Request for conversational RAG"""
    question: str = Field(..., description="User question")
    session_id: str = Field(..., description="Session identifier")
    provider: str = Field(default="ollama", description="LLM provider")
    use_rag: bool = Field(default=True, description="Enable RAG retrieval")
    memory_window: Optional[int] = Field(default=None, description="Memory window size")


class ChatResponse(BaseModel):
    """Response from conversational RAG"""
    answer: str
    sources: list
    session_id: str
    provider: str


class AgentRequest(BaseModel):
    """Request for agent execution"""
    input: str = Field(..., description="Agent input/task")
    session_id: str = Field(..., description="Session identifier")
    provider: str = Field(default="ollama", description="LLM provider")
    tools: Optional[list] = Field(default=None, description="Tool names to use")


class AgentResponse(BaseModel):
    """Response from agent execution"""
    output: str
    tools_used: list
    steps: int
    session_id: str


class MemoryResponse(BaseModel):
    """Response for memory operations"""
    session_id: str
    messages: list
    count: int


# Helper to get LLM
def get_llm(provider: str = "ollama"):
    """Get LLM instance based on provider"""
    if provider == "ollama":
        from langchain_community.llms import Ollama
        return Ollama(
            base_url=settings.ollama_base_url,
            model=settings.ollama_model,
        )
    elif provider == "openai" and settings.openai_api_key:
        from langchain_openai import ChatOpenAI
        return ChatOpenAI(
            api_key=settings.openai_api_key,
            model=settings.openai_model,
        )
    else:
        raise ValueError(f"Unknown or unconfigured provider: {provider}")


# Health endpoint
@app.get("/health")
async def health():
    """Health check endpoint"""
    try:
        memory_stats = await memory_manager.get_stats()
        rag_stats = conversational_rag.get_collection_stats()
    except Exception as e:
        memory_stats = {"error": str(e)}
        rag_stats = {"error": str(e)}

    return {
        "status": "healthy",
        "service": settings.app_name,
        "version": settings.app_version,
        "memory": memory_stats,
        "rag": rag_stats,
        "config": {
            "default_provider": settings.default_provider,
            "memory_window": LANGCHAIN_CONFIG["memory"]["window_size"],
        },
    }


# Conversational RAG endpoint
@app.post("/api/langchain/chat", response_model=ChatResponse)
async def chat(request: ChatRequest):
    """
    Conversational RAG endpoint.

    Queries the knowledge base with conversation context.
    """
    try:
        llm = get_llm(request.provider)

        result = await conversational_rag.query(
            question=request.question,
            session_id=request.session_id,
            llm=llm,
            memory_window=request.memory_window,
        )

        return ChatResponse(
            answer=result["answer"],
            sources=result["sources"],
            session_id=result["session_id"],
            provider=request.provider,
        )

    except Exception as e:
        logger.error(f"Chat error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# Agent endpoint
@app.post("/api/langchain/agent", response_model=AgentResponse)
async def agent(request: AgentRequest):
    """
    Agent execution endpoint.

    Executes agent with NCO tools.
    """
    try:
        from langchain.agents import AgentExecutor, create_react_agent
        from langchain_core.prompts import PromptTemplate

        llm = get_llm(request.provider)
        tools = get_tools()
        memory = memory_manager.get_memory(request.session_id)

        # Create agent prompt
        prompt = PromptTemplate.from_template(
            """You are an AI assistant for the NCO (Neural CLI Orchestrator) system.
You have access to tools for searching Kanban tasks, analyzing code, finding plans, and accessing session memory.

Available tools:
{tool_descriptions}

Use these tools to help users understand and manage their NCO projects.
Always search for relevant context before answering.

Previous conversation:
{chat_history}

Question: {input}

{agent_scratchpad}"""
        )

        # Create and execute agent
        agent = create_react_agent(llm, tools, prompt)
        executor = AgentExecutor(
            agent=agent,
            tools=tools,
            memory=memory,
            verbose=settings.debug,
            max_iterations=LANGCHAIN_CONFIG["agent"]["max_iterations"],
            return_intermediate_steps=True,
        )

        result = await executor.ainvoke({
            "input": request.input,
            "tool_descriptions": get_tool_descriptions(),
        })

        tools_used = [
            step[0].tool for step in result.get("intermediate_steps", [])
        ]

        return AgentResponse(
            output=result["output"],
            tools_used=tools_used,
            steps=len(result.get("intermediate_steps", [])),
            session_id=request.session_id,
        )

    except Exception as e:
        logger.error(f"Agent error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# Memory endpoints
@app.get("/api/langchain/memory/{session_id}", response_model=MemoryResponse)
async def get_memory(session_id: str, limit: int = 20):
    """Get conversation history for session"""
    try:
        history = await memory_manager.get_history(session_id)
        return MemoryResponse(
            session_id=session_id,
            messages=history[-limit:] if limit else history,
            count=len(history),
        )
    except Exception as e:
        logger.error(f"Memory retrieval error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.delete("/api/langchain/memory/{session_id}")
async def clear_memory(session_id: str):
    """Clear conversation history for session"""
    try:
        await memory_manager.clear_session(session_id)
        return {"status": "cleared", "session_id": session_id}
    except Exception as e:
        logger.error(f"Memory clear error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# Search endpoint (RAG without conversation)
@app.get("/api/langchain/search")
async def search(query: str, k: int = 5):
    """Search knowledge base without conversation context"""
    try:
        results = await conversational_rag.search_similar(query, k=k)
        return {
            "query": query,
            "results": results,
            "count": len(results),
        }
    except Exception as e:
        logger.error(f"Search error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# Run with uvicorn
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "main:app",
        host=settings.host,
        port=settings.port,
        reload=settings.debug,
    )
