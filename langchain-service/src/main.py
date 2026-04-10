"""
LangChain NCO Service - FastAPI Application

REST API for LangChain-powered AI features in NCO Dashboard.
"""

import asyncio
import time
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from .conversational_rag import rag_service
from .nco_tools import get_nco_tools
from .redis_memory import memory_manager
from .settings import get_settings

# Metrics tracking
_metrics = {
    "requests_total": 0,
    "requests_success": 0,
    "rag_searches_total": 0,
    "context_sessions_active": 0,
    "errors_detected": 0,
    "errors_resolved": 0,
    "documents_indexed": 0,
    "last_auto_index": None,
    "started_at": time.time(),
}


# Request/Response Models
class ChatRequest(BaseModel):
    """Chat request payload."""
    session_id: str = Field(..., description="Session ID for memory")
    message: str = Field(..., description="User message")
    use_rag: bool = Field(True, description="Use RAG for context")
    system_prompt: str | None = Field(None, description="Optional system prompt")


class ChatResponse(BaseModel):
    """Chat response payload."""
    answer: str
    sources: list[dict[str, Any]] = []
    session_id: str
    rag_used: bool = False


class DocumentRequest(BaseModel):
    """Document ingestion request."""
    documents: list[dict[str, Any]] = Field(
        ..., description="List of {content, metadata} dicts"
    )


class SearchRequest(BaseModel):
    """Search request payload."""
    query: str
    k: int = Field(4, ge=1, le=20)
    filter: dict | None = None


class SessionStats(BaseModel):
    """Session statistics."""
    session_id: str
    message_count: int
    human_messages: int
    ai_messages: int
    has_context: bool
    ttl_seconds: int


# Auto-indexing configuration
AUTO_INDEX_PATHS = [
    # Project root docs
    ("CLAUDE.md", "project-instructions"),
    ("README.md", "documentation"),
    ("AGENTS.md", "agent-config"),
    # NCO rules
    (".nco-rules/TIER1-ABSOLUTE-RULES.md", "nco-rules"),
    (".nco-rules/TIER2-SESSION-RULES.md", "nco-rules"),
    (".nco-rules/TIER3-REFERENCE-INDEX.md", "nco-rules"),
    (".nco-rules/KANBAN-BOARD-RULES.md", "nco-rules"),
    # Workspace docs
    (".nco-workspace/plans.json", "plans"),
    # Docs folder
    ("docs/", "documentation"),
    (".nco-workspace/plans/", "plans"),
]


async def auto_index_workspace_docs() -> int:
    """Auto-index workspace documents into ChromaDB on startup."""
    settings = get_settings()

    # Find project root by locating CLAUDE.md
    # Start from the langchain-service directory and go up one level
    current_file = Path(__file__).resolve()  # /mnt/d/NCO-Dashboard/langchain-service/src/main.py
    langchain_dir = current_file.parent.parent  # /mnt/d/NCO-Dashboard/langchain-service
    project_root = langchain_dir.parent  # /mnt/d/NCO-Dashboard

    # Verify CLAUDE.md exists, otherwise try fallback
    if not (project_root / "CLAUDE.md").exists():
        print(f"[auto-index] Warning: CLAUDE.md not found at {project_root}")
        # Try to get project root from environment or use default
        import os
        project_root = Path(os.getenv("NCO_PROJECT_ROOT", "/mnt/d/NCO-Dashboard"))
        print(f"[auto-index] Using fallback project_root: {project_root}")

    print(f"[auto-index] Project root: {project_root}")
    print(f"[auto-index] Scanning {len(AUTO_INDEX_PATHS)} paths...")

    documents = []
    indexed_sources = set()

    for path_str, doc_type in AUTO_INDEX_PATHS:
        full_path = project_root / path_str
        print(f"[auto-index] Checking: {path_str} -> {full_path}")

        if full_path.is_dir():
            # Index all .md files in directory
            md_files = list(full_path.rglob("*.md"))
            print(f"[auto-index]   Found {len(md_files)} .md files in directory")
            for md_file in md_files:
                if md_file.stat().st_size > 0 and md_file.stat().st_size < 500_000:
                    try:
                        content = md_file.read_text(encoding="utf-8", errors="ignore")
                        source = str(md_file.relative_to(project_root))
                        if source not in indexed_sources:
                            # Split large files into chunks
                            chunks = _split_text(content, settings.chunk_size, settings.chunk_overlap)
                            print(f"[auto-index]   Indexing {source} ({len(chunks)} chunks)")
                            for i, chunk in enumerate(chunks):
                                documents.append({
                                    "content": chunk,
                                    "metadata": {
                                        "source": source,
                                        "type": doc_type,
                                        "chunk": i,
                                        "total_chunks": len(chunks),
                                    },
                                })
                            indexed_sources.add(source)
                    except Exception as e:
                        print(f"[auto-index] Failed to read {md_file}: {e}")

        elif full_path.is_file() and full_path.stat().st_size > 0:
            print(f"[auto-index]   File exists: {full_path.name}")
            try:
                content = full_path.read_text(encoding="utf-8", errors="ignore")
                source = str(full_path.relative_to(project_root))
                if source not in indexed_sources:
                    chunks = _split_text(content, settings.chunk_size, settings.chunk_overlap)
                    print(f"[auto-index]   Indexing {source} ({len(chunks)} chunks)")
                    for i, chunk in enumerate(chunks):
                        documents.append({
                            "content": chunk,
                            "metadata": {
                                "source": source,
                                "type": doc_type,
                                "chunk": i,
                                "total_chunks": len(chunks),
                            },
                        })
                    indexed_sources.add(source)
            except Exception as e:
                print(f"[auto-index] Failed to read {full_path}: {e}")
        else:
            print(f"[auto-index]   Not found or empty: {path_str}")

    if documents:
        try:
            count = await rag_service.add_documents(documents)
            _metrics["documents_indexed"] = count
            _metrics["last_auto_index"] = time.time()
            print(f"[auto-index] Indexed {count} chunks from {len(indexed_sources)} sources")
            return count
        except Exception as e:
            print(f"[auto-index] Failed to index documents: {e}")
            return 0

    print("[auto-index] No documents found to index")
    return 0


def _split_text(text: str, chunk_size: int = 1000, chunk_overlap: int = 200) -> list[str]:
    """Split text into chunks by paragraphs/sections."""
    if len(text) <= chunk_size:
        return [text]

    chunks = []
    # Split by double newlines (paragraphs/sections)
    paragraphs = text.split("\n\n")
    current_chunk = ""

    for para in paragraphs:
        if len(current_chunk) + len(para) + 2 > chunk_size and current_chunk:
            chunks.append(current_chunk.strip())
            # Keep overlap from end of previous chunk
            overlap_text = current_chunk[-chunk_overlap:] if len(current_chunk) > chunk_overlap else current_chunk
            current_chunk = overlap_text + "\n\n" + para
        else:
            current_chunk = current_chunk + "\n\n" + para if current_chunk else para

    if current_chunk.strip():
        chunks.append(current_chunk.strip())

    return chunks if chunks else [text]


# Lifespan for startup/shutdown
@asynccontextmanager
async def lifespan(app: FastAPI):
    """Handle startup and shutdown."""
    # Startup
    settings = get_settings()
    print(f"LangChain NCO Service starting on port {settings.port}")
    print(f"NCO API URL: {settings.nco_api_url}")
    print(f"Redis URL: {settings.redis_url}")

    # Auto-index workspace documents
    try:
        count = await auto_index_workspace_docs()
        print(f"[startup] Auto-indexed {count} document chunks")
    except Exception as e:
        print(f"[startup] Auto-indexing failed (non-fatal): {e}")

    yield

    # Shutdown
    await memory_manager.close()
    print("LangChain NCO Service shutdown complete")


# Create FastAPI app
app = FastAPI(
    title="LangChain NCO Service",
    description="LangChain-powered AI features for NCO Dashboard",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:6260", "http://localhost:6200"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Health endpoints
@app.get("/health")
async def health_check():
    """Service health check."""
    settings = get_settings()
    try:
        redis = await memory_manager.get_redis()
        await redis.ping()
        redis_status = "connected"
    except Exception as e:
        redis_status = f"error: {str(e)}"

    return {
        "status": "healthy",
        "service": "langchain-nco",
        "redis": redis_status,
        "nco_api": settings.nco_api_url,
    }


@app.get("/")
async def root():
    """Root endpoint."""
    return {
        "service": "LangChain NCO Service",
        "version": "1.0.0",
        "endpoints": [
            "/health",
            "/api/chat",
            "/api/search",
            "/api/documents",
            "/api/knowledge/documents",
            "/api/knowledge/reindex",
            "/api/knowledge/index-text",
            "/metrics/json",
            "/api/session/{session_id}",
            "/api/tools",
        ],
    }


# Knowledge endpoints (used by Dashboard RAG panel)
@app.get("/api/knowledge/documents")
async def get_knowledge_documents():
    """Get knowledge base document statistics."""
    try:
        vectorstore = rag_service._get_vectorstore()
        collection = vectorstore._collection
        count = collection.count()

        # Get unique sources from metadata
        sources = set()
        if count > 0:
            results = collection.get(limit=min(count, 1000), include=["metadatas"])
            if results and results.get("metadatas"):
                for meta in results["metadatas"]:
                    if meta and "source" in meta:
                        sources.add(meta["source"])

        return {
            "total_chunks": count,
            "unique_sources": len(sources),
            "sources": sorted(list(sources)),
            "last_indexed": _metrics.get("last_auto_index"),
        }
    except Exception as e:
        return {
            "total_chunks": 0,
            "unique_sources": 0,
            "sources": [],
            "error": str(e),
        }


@app.get("/metrics/json")
async def get_metrics_json():
    """Get service metrics in JSON format."""
    uptime = time.time() - _metrics["started_at"]
    return {
        "metrics": {
            "requests_total": _metrics["requests_total"],
            "requests_success": _metrics["requests_success"],
            "rag_searches_total": _metrics["rag_searches_total"],
            "context_sessions_active": _metrics["context_sessions_active"],
            "errors_detected": _metrics["errors_detected"],
            "errors_resolved": _metrics["errors_resolved"],
            "documents_indexed": _metrics["documents_indexed"],
            "last_auto_index": _metrics["last_auto_index"],
        },
        "uptime_seconds": round(uptime, 1),
    }


@app.post("/api/knowledge/reindex")
async def reindex_knowledge():
    """Re-index all workspace documents (manual trigger)."""
    try:
        # Clear existing collection
        vectorstore = rag_service._get_vectorstore()
        collection = vectorstore._collection
        existing_count = collection.count()

        if existing_count > 0:
            # Delete all existing documents
            all_ids = collection.get(limit=existing_count)["ids"]
            if all_ids:
                collection.delete(ids=all_ids)

        # Re-index
        count = await auto_index_workspace_docs()
        return {
            "status": "success",
            "previous_chunks": existing_count,
            "new_chunks": count,
            "reindexed_at": time.time(),
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/knowledge/index-text")
async def index_custom_text(request: DocumentRequest):
    """Manually index custom text documents into the knowledge base."""
    try:
        count = await rag_service.add_documents(request.documents)
        _metrics["documents_indexed"] += count
        _metrics["rag_searches_total"] += 0  # Not a search
        return {"added": count, "status": "success", "total_indexed": _metrics["documents_indexed"]}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# Chat endpoints
@app.post("/api/chat", response_model=ChatResponse)
async def chat(request: ChatRequest):
    """
    Process a chat message with optional RAG enhancement.
    """
    _metrics["requests_total"] += 1
    try:
        result = await rag_service.chat(
            session_id=request.session_id,
            message=request.message,
            use_rag=request.use_rag,
            system_prompt=request.system_prompt,
        )
        _metrics["requests_success"] += 1
        if request.use_rag:
            _metrics["rag_searches_total"] += 1
        return ChatResponse(**result)
    except Exception as e:
        _metrics["errors_detected"] += 1
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/chat/{session_id}/summary")
async def get_session_summary(session_id: str):
    """Get a summary of the conversation."""
    try:
        summary = await rag_service.get_session_summary(session_id)
        return {"session_id": session_id, "summary": summary}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# Document endpoints
@app.post("/api/documents")
async def add_documents(request: DocumentRequest):
    """Add documents to the vector store."""
    try:
        count = await rag_service.add_documents(request.documents)
        return {"added": count, "status": "success"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/search")
async def search_documents(request: SearchRequest):
    """Search the vector store."""
    _metrics["rag_searches_total"] += 1
    try:
        results = await rag_service.search(
            query=request.query,
            k=request.k,
            filter_metadata=request.filter,
        )
        return {"results": results, "count": len(results)}
    except Exception as e:
        _metrics["errors_detected"] += 1
        raise HTTPException(status_code=500, detail=str(e))


# Session endpoints
@app.get("/api/session/{session_id}", response_model=SessionStats)
async def get_session_stats(session_id: str):
    """Get session statistics."""
    try:
        history = await memory_manager.get_session(session_id)
        stats = await history.get_stats()
        return SessionStats(**stats)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/session/{session_id}/messages")
async def get_session_messages(session_id: str):
    """Get all messages in a session."""
    try:
        history = await memory_manager.get_session(session_id)
        messages = await history.aget_messages()
        return {
            "session_id": session_id,
            "messages": [
                {
                    "role": "user" if hasattr(msg, "type") and msg.type == "human" else "assistant",
                    "content": msg.content,
                }
                for msg in messages
            ],
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.delete("/api/session/{session_id}")
async def clear_session(session_id: str):
    """Clear a session's memory."""
    try:
        success = await rag_service.clear_session(session_id)
        return {"cleared": success, "session_id": session_id}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/sessions")
async def list_sessions(pattern: str = "*"):
    """List all active sessions."""
    try:
        sessions = await memory_manager.list_sessions(pattern)
        return {"sessions": sessions, "count": len(sessions)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# Tools endpoint
@app.get("/api/tools")
async def list_tools():
    """List available NCO tools."""
    tools = get_nco_tools()
    return {
        "tools": [
            {
                "name": tool.name,
                "description": tool.description,
            }
            for tool in tools
        ],
    }


# Run with uvicorn
if __name__ == "__main__":
    import uvicorn

    settings = get_settings()
    uvicorn.run(
        "src.main:app",
        host=settings.host,
        port=settings.port,
        reload=settings.debug,
    )
