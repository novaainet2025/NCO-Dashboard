# LangChain Integration Design Document

**Version:** 1.0.0
**Date:** 2026-01-20
**Author:** claude-code (NCO AI Team)
**Status:** Design Phase

---

## 1. Executive Summary

This document outlines the architecture for integrating LangChain into the NCO LLM Agent Service. The integration will enhance the existing Python FastAPI service (port 6210) with advanced chain capabilities, conversational memory, and agent tools.

### Goals
- Enhance RAG capabilities with LangChain retrievers
- Add conversational memory using LangChain memory classes
- Enable agent-based task execution with custom tools
- Maintain backward compatibility with existing RAG API

### Non-Goals
- Replacing the existing NCO Gateway (Node.js)
- Adding new AI providers through LangChain (use NCO's provider system)
- Database migration (keep SQLite + ChromaDB)

---

## 2. Current Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                     NCO Dashboard (React)                       │
│                        Port: 6260                               │
└───────────────────────────┬─────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────────┐
│                     NCO Gateway (Node.js)                       │
│                        Port: 6200                               │
│  - BullMQ Workers                                               │
│  - Circuit Breaker                                              │
│  - Rate Limiting                                                │
└───────────────────────────┬─────────────────────────────────────┘
                            │
              ┌─────────────┴─────────────┐
              ▼                           ▼
┌─────────────────────────┐   ┌─────────────────────────┐
│   LLM Agent Service     │   │    AI CLI Workers       │
│   (Python FastAPI)      │   │  (gemini, ollama, etc)  │
│      Port: 6210         │   │                         │
│  - ChromaDB (RAG)       │   │                         │
│  - Document Loader      │   │                         │
└─────────────────────────┘   └─────────────────────────┘
```

---

## 3. Proposed Architecture with LangChain

```
┌─────────────────────────────────────────────────────────────────┐
│                     NCO Dashboard (React)                       │
│                        Port: 6260                               │
│  + SessionMemoryManager (Redis Integration)                     │
└───────────────────────────┬─────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────────┐
│                     NCO Gateway (Node.js)                       │
│                        Port: 6200                               │
│  + SelfHealer (Auto-recovery)                                   │
│  + Enhanced Rate Limiting                                       │
└───────────────────────────┬─────────────────────────────────────┘
                            │
              ┌─────────────┴─────────────┐
              ▼                           ▼
┌─────────────────────────────────────────┐   ┌──────────────────┐
│      LLM Agent Service + LangChain      │   │  AI CLI Workers  │
│          (Python FastAPI)               │   │                  │
│             Port: 6210                  │   │                  │
│  ┌───────────────────────────────────┐  │   │                  │
│  │         LangChain Layer           │  │   │                  │
│  │  ┌─────────────────────────────┐  │  │   │                  │
│  │  │  ConversationalRetrievalChain│  │  │   │                  │
│  │  │  - ChromaDB Retriever       │  │  │   │                  │
│  │  │  - ConversationBufferMemory │  │  │   │                  │
│  │  └─────────────────────────────┘  │  │   │                  │
│  │  ┌─────────────────────────────┐  │  │   │                  │
│  │  │  Agent Executor             │  │  │   │                  │
│  │  │  - NCO Tools                │  │  │   │                  │
│  │  │  - Code Analysis Tools      │  │  │   │                  │
│  │  └─────────────────────────────┘  │  │   │                  │
│  └───────────────────────────────────┘  │   │                  │
│  + Existing ChromaDB                     │   │                  │
│  + Redis Memory Backend                  │   │                  │
└──────────────────────────────────────────┘   └──────────────────┘
```

---

## 4. Component Design

### 4.1 ConversationalRetrievalChain

Enhances the existing RAG search with conversation history awareness.

```python
# /opt/neural-cli-orchestrator/llm-agent-service/chains/conversational_rag.py

from langchain.chains import ConversationalRetrievalChain
from langchain.memory import ConversationBufferWindowMemory
from langchain_community.vectorstores import Chroma
from langchain_community.embeddings import HuggingFaceEmbeddings

class NCOConversationalRAG:
    def __init__(
        self,
        chroma_collection: str = "nco_knowledge",
        memory_window: int = 10,
        redis_url: str = "redis://localhost:6379"
    ):
        # Use existing ChromaDB
        self.vectorstore = Chroma(
            collection_name=chroma_collection,
            embedding_function=HuggingFaceEmbeddings()
        )

        # Conversation memory with Redis backend
        self.memory = ConversationBufferWindowMemory(
            k=memory_window,
            memory_key="chat_history",
            return_messages=True
        )

        # Build chain (LLM will be injected per-request)
        self.retriever = self.vectorstore.as_retriever(
            search_type="mmr",  # Maximum Marginal Relevance
            search_kwargs={"k": 5, "fetch_k": 10}
        )

    def create_chain(self, llm):
        """Create chain with specific LLM"""
        return ConversationalRetrievalChain.from_llm(
            llm=llm,
            retriever=self.retriever,
            memory=self.memory,
            return_source_documents=True,
            verbose=False
        )

    async def query(
        self,
        question: str,
        session_id: str,
        llm_provider: str = "ollama"
    ) -> dict:
        """Query with conversation context"""
        # Get LLM based on provider
        llm = self._get_llm(llm_provider)
        chain = self.create_chain(llm)

        # Execute query
        result = await chain.ainvoke({"question": question})

        return {
            "answer": result["answer"],
            "sources": [doc.metadata for doc in result["source_documents"]],
            "session_id": session_id
        }
```

### 4.2 Memory Architecture

Multiple memory layers for different use cases:

```python
# /opt/neural-cli-orchestrator/llm-agent-service/memory/redis_memory.py

from langchain.memory import ConversationBufferWindowMemory
from langchain_community.chat_message_histories import RedisChatMessageHistory

class NCORedisMemory:
    """Redis-backed conversation memory for NCO"""

    def __init__(self, redis_url: str = "redis://localhost:6379"):
        self.redis_url = redis_url

    def get_memory(self, session_id: str, window_size: int = 10):
        """Get memory instance for session"""
        message_history = RedisChatMessageHistory(
            session_id=f"nco:langchain:history:{session_id}",
            url=self.redis_url,
            ttl=86400  # 24 hours
        )

        return ConversationBufferWindowMemory(
            k=window_size,
            chat_memory=message_history,
            memory_key="chat_history",
            return_messages=True
        )
```

### 4.3 NCO Agent Tools

Custom tools that integrate with NCO's existing capabilities:

```python
# /opt/neural-cli-orchestrator/llm-agent-service/tools/nco_tools.py

from langchain.tools import BaseTool
from typing import Optional, Type
from pydantic import BaseModel, Field

class KanbanSearchInput(BaseModel):
    query: str = Field(description="Search query for Kanban tasks")
    workspace: str = Field(default="NCO-Dashboard", description="Workspace name")

class KanbanSearchTool(BaseTool):
    name = "kanban_search"
    description = "Search NCO Kanban board for tasks"
    args_schema: Type[BaseModel] = KanbanSearchInput

    async def _arun(self, query: str, workspace: str = "NCO-Dashboard") -> str:
        """Search Kanban tasks via NCO API"""
        import httpx
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"http://localhost:6200/api/kanban/tasks",
                params={"workspace": workspace, "search": query}
            )
            tasks = response.json().get("tasks", [])
            return f"Found {len(tasks)} tasks: {[t['title'] for t in tasks[:5]]}"

class CodeAnalysisTool(BaseTool):
    name = "code_analysis"
    description = "Analyze code files in the project"

    async def _arun(self, file_path: str) -> str:
        """Analyze a code file"""
        import httpx
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"http://localhost:6260/api/file-tree/read",
                params={"path": file_path}
            )
            if response.status_code == 200:
                content = response.json().get("content", "")
                return f"File content ({len(content)} chars): {content[:500]}..."
            return f"Error reading file: {response.status_code}"

class PlanSearchTool(BaseTool):
    name = "plan_search"
    description = "Search NCO plans and project documentation"

    async def _arun(self, query: str) -> str:
        """Search plans via NCO API"""
        import httpx
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"http://localhost:6260/api/plans",
                params={"search": query}
            )
            plans = response.json().get("plans", [])
            return f"Found {len(plans)} plans: {[p['title'] for p in plans[:3]]}"

# Tool registry
NCO_TOOLS = [
    KanbanSearchTool(),
    CodeAnalysisTool(),
    PlanSearchTool(),
]
```

### 4.4 Agent Executor

Autonomous agent that can use NCO tools:

```python
# /opt/neural-cli-orchestrator/llm-agent-service/agents/nco_agent.py

from langchain.agents import AgentExecutor, create_openai_tools_agent
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder

class NCOAgent:
    """Autonomous agent with NCO tool access"""

    SYSTEM_PROMPT = """You are an AI assistant for the NCO (Neural CLI Orchestrator) system.
You have access to tools for searching Kanban tasks, analyzing code, and finding plans.
Use these tools to help users understand and manage their NCO projects.

Always:
- Search relevant context before answering
- Cite sources from your tool results
- Be concise and accurate
"""

    def __init__(self, tools: list, memory, llm):
        self.prompt = ChatPromptTemplate.from_messages([
            ("system", self.SYSTEM_PROMPT),
            MessagesPlaceholder(variable_name="chat_history"),
            ("human", "{input}"),
            MessagesPlaceholder(variable_name="agent_scratchpad"),
        ])

        self.agent = create_openai_tools_agent(llm, tools, self.prompt)
        self.executor = AgentExecutor(
            agent=self.agent,
            tools=tools,
            memory=memory,
            verbose=True,
            max_iterations=5,
            return_intermediate_steps=True
        )

    async def run(self, input_text: str) -> dict:
        """Execute agent with input"""
        result = await self.executor.ainvoke({"input": input_text})
        return {
            "output": result["output"],
            "steps": len(result.get("intermediate_steps", [])),
            "tools_used": [
                step[0].tool for step in result.get("intermediate_steps", [])
            ]
        }
```

---

## 5. API Endpoints

### New Endpoints (LangChain-powered)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/langchain/chat` | POST | Conversational RAG with memory |
| `/api/langchain/agent` | POST | Agent execution with tools |
| `/api/langchain/memory/{session_id}` | GET | Get conversation history |
| `/api/langchain/memory/{session_id}` | DELETE | Clear session memory |

### Request/Response Examples

```json
// POST /api/langchain/chat
{
  "question": "What tasks are pending in the Kanban board?",
  "session_id": "sess_abc123",
  "provider": "ollama",
  "use_rag": true
}

// Response
{
  "answer": "Based on the Kanban board, there are 3 pending tasks...",
  "sources": [
    {"source": "kanban-rules.md", "relevance": 0.92}
  ],
  "session_id": "sess_abc123",
  "tokens_used": 450
}
```

---

## 6. Implementation Phases

### Phase 1: Foundation (Week 1-2)
- [ ] Install LangChain dependencies
- [ ] Set up Redis memory backend
- [ ] Create ConversationalRetrievalChain wrapper
- [ ] Add `/api/langchain/chat` endpoint

### Phase 2: Tools & Agent (Week 3-4)
- [ ] Implement NCO tools (Kanban, Code, Plan)
- [ ] Create AgentExecutor with tools
- [ ] Add `/api/langchain/agent` endpoint
- [ ] Integration testing

### Phase 3: Dashboard Integration (Week 5)
- [ ] Update Chat modes to use LangChain endpoints
- [ ] Add memory management UI
- [ ] Performance optimization
- [ ] Documentation

---

## 7. Dependencies

```txt
# requirements.txt additions
langchain>=0.1.0
langchain-community>=0.0.20
langchain-core>=0.1.0
redis>=5.0.0
httpx>=0.25.0
```

---

## 8. Configuration

```python
# config/langchain_config.py

LANGCHAIN_CONFIG = {
    "memory": {
        "redis_url": "redis://localhost:6379",
        "ttl_seconds": 86400,  # 24 hours
        "window_size": 10,
    },
    "retriever": {
        "search_type": "mmr",
        "k": 5,
        "fetch_k": 10,
    },
    "agent": {
        "max_iterations": 5,
        "verbose": False,
    },
    "providers": {
        "ollama": {
            "base_url": "http://localhost:11434",
            "model": "llama2",
        },
        "openai": {
            "model": "gpt-4-turbo-preview",
        },
    }
}
```

---

## 9. Migration Path

### Backward Compatibility

The existing RAG endpoints will continue to work:
- `/api/llm-agent/api/knowledge/search` - Unchanged
- `/api/llm-agent/health` - Unchanged

New LangChain endpoints are additive and optional.

### Gradual Rollout

1. Deploy LangChain endpoints alongside existing ones
2. Add feature flag for Chat modes to use LangChain
3. Monitor performance and quality
4. Gradually migrate default behavior

---

## 10. Risks and Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| Memory overhead | High | Use window-based memory, Redis TTL |
| Latency increase | Medium | Async operations, caching |
| Tool failures | Medium | Fallback to RAG-only mode |
| Provider rate limits | Low | Use NCO's existing rate limiting |

---

## 11. Success Metrics

- **Response Quality**: User satisfaction score > 4.0/5.0
- **Context Accuracy**: Relevant source retrieval > 85%
- **Latency**: P95 response time < 3 seconds
- **Memory Efficiency**: Redis memory usage < 100MB per 1000 sessions

---

## 12. Appendix: File Structure

```
/opt/neural-cli-orchestrator/llm-agent-service/
├── main.py                    # FastAPI app (existing)
├── config/
│   └── langchain_config.py    # LangChain settings
├── chains/
│   ├── __init__.py
│   └── conversational_rag.py  # ConversationalRetrievalChain
├── memory/
│   ├── __init__.py
│   └── redis_memory.py        # Redis-backed memory
├── tools/
│   ├── __init__.py
│   └── nco_tools.py           # NCO custom tools
├── agents/
│   ├── __init__.py
│   └── nco_agent.py           # Agent executor
└── routes/
    ├── __init__.py
    └── langchain_routes.py    # New API endpoints
```

---

**Document Status:** Ready for Review
**Next Steps:** Await approval, then begin Phase 1 implementation
