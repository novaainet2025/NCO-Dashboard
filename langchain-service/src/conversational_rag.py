"""
Conversational RAG (Retrieval-Augmented Generation) Service

Provides context-aware AI responses using vector search and memory.
"""

from typing import Any

from langchain_core.documents import Document
from langchain_core.language_models import BaseChatModel
from langchain_core.messages import AIMessage, HumanMessage

from .redis_memory import RedisChatMessageHistory, memory_manager
from .settings import get_settings


def _is_valid_api_key(key: str) -> bool:
    """Check if an API key looks valid (not a placeholder)."""
    if not key or len(key) < 20:
        return False
    placeholders = ("your-", "sk-xxx", "placeholder", "change-me", "TODO")
    return not any(key.lower().startswith(p.lower()) for p in placeholders)


class ConversationalRAGService:
    """
    RAG service with conversational memory and context.
    """

    def __init__(self):
        self.settings = get_settings()
        self._llm: BaseChatModel | None = None
        self._embeddings = None
        self._vectorstore = None
        self._use_local_embeddings = not _is_valid_api_key(self.settings.google_api_key)
        if self._use_local_embeddings:
            print("[RAG] Google API key not configured, using local HuggingFace embeddings")

    def _get_llm(self) -> BaseChatModel:
        """Get or create LLM instance."""
        if self._llm is None:
            if _is_valid_api_key(self.settings.google_api_key):
                from langchain_google_genai import ChatGoogleGenerativeAI
                self._llm = ChatGoogleGenerativeAI(
                    model="gemini-1.5-flash",
                    google_api_key=self.settings.google_api_key,
                    temperature=0.7,
                    convert_system_message_to_human=True,
                )
            else:
                # Fallback: use a simple pass-through that returns a placeholder
                from langchain_core.language_models import FakeListChatModel
                self._llm = FakeListChatModel(
                    responses=["LLM not configured. Set LANGCHAIN_GOOGLE_API_KEY in langchain-service/.env"]
                )
        return self._llm

    def _get_embeddings(self):
        """Get or create embeddings instance. Falls back to local HuggingFace if no API key."""
        if self._embeddings is None:
            if not self._use_local_embeddings:
                from langchain_google_genai import GoogleGenerativeAIEmbeddings
                self._embeddings = GoogleGenerativeAIEmbeddings(
                    model=self.settings.embedding_model,
                    google_api_key=self.settings.google_api_key,
                )
            else:
                from langchain_huggingface import HuggingFaceEmbeddings
                self._embeddings = HuggingFaceEmbeddings(
                    model_name="all-MiniLM-L6-v2",
                )
                print("[RAG] Local embeddings model loaded: all-MiniLM-L6-v2")
        return self._embeddings

    def _get_vectorstore(self):
        """Get or create vector store (Qdrant or ChromaDB fallback)."""
        if self._vectorstore is None:
            if self.settings.vector_db_type == "qdrant":
                try:
                    from langchain_qdrant import QdrantVectorStore
                    from qdrant_client import QdrantClient
                    from qdrant_client.models import Distance, VectorParams

                    client = QdrantClient(
                        url=self.settings.qdrant_url,
                        api_key=self.settings.qdrant_api_key or None,
                        timeout=self.settings.qdrant_timeout,
                        prefer_grpc=self.settings.qdrant_prefer_grpc,
                    )

                    # Ensure collection exists
                    collection_name = self.settings.qdrant_collection
                    collections = [c.name for c in client.get_collections().collections]
                    if collection_name not in collections:
                        vector_size = 384 if self._use_local_embeddings else 768
                        client.create_collection(
                            collection_name=collection_name,
                            vectors_config=VectorParams(
                                size=vector_size,
                                distance=Distance.COSINE,
                            ),
                        )
                        print(f"[RAG] Created Qdrant collection: {collection_name} (dim={vector_size})")

                    self._vectorstore = QdrantVectorStore(
                        client=client,
                        collection_name=collection_name,
                        embedding=self._get_embeddings(),
                    )
                    print(f"[RAG] Using Qdrant vector store: {self.settings.qdrant_url}")
                except Exception as e:
                    print(f"[RAG] Qdrant connection failed: {e}, falling back to ChromaDB")
                    self._vectorstore = self._create_chroma_store()
            else:
                self._vectorstore = self._create_chroma_store()
        return self._vectorstore

    def _create_chroma_store(self):
        """Create ChromaDB vector store (fallback)."""
        try:
            from langchain_chroma import Chroma
        except ImportError:
            from langchain_community.vectorstores import Chroma
        store = Chroma(
            persist_directory=self.settings.chroma_persist_dir,
            embedding_function=self._get_embeddings(),
        )
        print(f"[RAG] Using ChromaDB vector store: {self.settings.chroma_persist_dir}")
        return store

    async def add_documents(self, documents: list[dict[str, Any]]) -> int:
        """
        Add documents to the vector store.

        Args:
            documents: List of dicts with 'content' and optional 'metadata'

        Returns:
            Number of documents added
        """
        docs = [
            Document(
                page_content=d["content"],
                metadata=d.get("metadata", {}),
            )
            for d in documents
        ]

        vectorstore = self._get_vectorstore()
        vectorstore.add_documents(docs)
        # Qdrant auto-persists; ChromaDB needs explicit persist
        if hasattr(vectorstore, 'persist'):
            vectorstore.persist()
        return len(docs)

    async def search(
        self,
        query: str,
        k: int = 4,
        filter_metadata: dict | None = None,
    ) -> list[dict[str, Any]]:
        """
        Search for relevant documents.

        Args:
            query: Search query
            k: Number of results
            filter_metadata: Optional metadata filter

        Returns:
            List of matching documents with scores
        """
        vectorstore = self._get_vectorstore()
        results = vectorstore.similarity_search_with_score(
            query,
            k=k,
            filter=filter_metadata,
        )

        return [
            {
                "content": doc.page_content,
                "metadata": doc.metadata,
                "score": float(score),
            }
            for doc, score in results
        ]

    async def chat(
        self,
        session_id: str,
        message: str,
        use_rag: bool = True,
        system_prompt: str | None = None,
    ) -> dict[str, Any]:
        """
        Process a chat message with optional RAG enhancement.

        Args:
            session_id: Session ID for memory
            message: User message
            use_rag: Whether to use RAG for context
            system_prompt: Optional system prompt

        Returns:
            Response with answer and sources
        """
        # Get session memory
        history = await memory_manager.get_session(session_id)

        # Build context
        context_docs = []
        if use_rag:
            search_results = await self.search(message, k=3)
            context_docs = search_results

        # Build prompt with context
        prompt_parts = []
        if system_prompt:
            prompt_parts.append(f"System: {system_prompt}")

        if context_docs:
            context_text = "\n\n".join([
                f"[Source {i+1}]: {doc['content']}"
                for i, doc in enumerate(context_docs)
            ])
            prompt_parts.append(f"Relevant context:\n{context_text}")

        prompt_parts.append(f"User: {message}")

        # Get chat history for context
        messages = await history.aget_messages()
        history_text = ""
        if messages:
            recent_messages = messages[-6:]  # Last 3 exchanges
            history_parts = []
            for msg in recent_messages:
                role = "User" if isinstance(msg, HumanMessage) else "Assistant"
                history_parts.append(f"{role}: {msg.content}")
            history_text = "\n".join(history_parts)
            prompt_parts.insert(0, f"Chat History:\n{history_text}")

        full_prompt = "\n\n".join(prompt_parts)

        # Generate response
        llm = self._get_llm()
        response = await llm.ainvoke(full_prompt)
        answer = response.content

        # Save to memory
        await history.aadd_messages([
            HumanMessage(content=message),
            AIMessage(content=answer),
        ])

        return {
            "answer": answer,
            "sources": context_docs if use_rag else [],
            "session_id": session_id,
            "rag_used": use_rag and len(context_docs) > 0,
        }

    async def get_session_summary(self, session_id: str) -> str:
        """
        Generate a summary of the session conversation.

        Args:
            session_id: Session ID

        Returns:
            Summary text
        """
        history = await memory_manager.get_session(session_id)
        messages = await history.aget_messages()

        if not messages:
            return "No conversation history."

        # Build conversation text
        conv_parts = []
        for msg in messages:
            role = "User" if isinstance(msg, HumanMessage) else "Assistant"
            conv_parts.append(f"{role}: {msg.content}")

        conversation = "\n".join(conv_parts)

        # Generate summary
        llm = self._get_llm()
        summary_prompt = f"""Summarize the following conversation in 2-3 sentences:

{conversation}

Summary:"""

        response = await llm.ainvoke(summary_prompt)
        return response.content

    async def clear_session(self, session_id: str) -> bool:
        """Clear a session's memory."""
        return await memory_manager.delete_session(session_id)


# Singleton instance
rag_service = ConversationalRAGService()
