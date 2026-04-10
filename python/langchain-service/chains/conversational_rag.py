"""
NCO Conversational RAG Chain

Provides conversation-aware RAG using LangChain.
Integrates with existing ChromaDB and Redis memory.
"""

from typing import Optional, List, Dict, Any
from langchain.chains import ConversationalRetrievalChain
from langchain_community.vectorstores import Chroma
from langchain_community.embeddings import HuggingFaceEmbeddings
from langchain_core.language_models import BaseLLM

from config.settings import settings, LANGCHAIN_CONFIG
from memory.redis_memory import memory_manager


class NCOConversationalRAG:
    """
    Conversational RAG chain with session memory.

    Features:
    - ChromaDB-based vector retrieval
    - Redis-backed conversation memory
    - MMR search for diverse results
    - Per-request LLM injection
    """

    def __init__(
        self,
        collection_name: Optional[str] = None,
        persist_directory: Optional[str] = None,
    ):
        self.collection_name = collection_name or settings.chroma_collection
        self.persist_directory = persist_directory or settings.chroma_persist_dir

        # Initialize embeddings
        self.embeddings = HuggingFaceEmbeddings(
            model_name="sentence-transformers/all-MiniLM-L6-v2",
            model_kwargs={"device": "cpu"},
        )

        # Initialize vector store
        self.vectorstore = self._init_vectorstore()

        # Build retriever
        self.retriever = self._build_retriever()

    def _init_vectorstore(self) -> Chroma:
        """Initialize ChromaDB vector store"""
        kwargs = {
            "collection_name": self.collection_name,
            "embedding_function": self.embeddings,
        }

        if self.persist_directory:
            kwargs["persist_directory"] = self.persist_directory

        return Chroma(**kwargs)

    def _build_retriever(self):
        """Build retriever with configured settings"""
        config = LANGCHAIN_CONFIG["retriever"]
        return self.vectorstore.as_retriever(
            search_type=config["search_type"],
            search_kwargs={
                "k": config["k"],
                "fetch_k": config["fetch_k"],
            },
        )

    def create_chain(
        self,
        llm: BaseLLM,
        session_id: str,
        memory_window: Optional[int] = None,
    ) -> ConversationalRetrievalChain:
        """
        Create chain with specific LLM and session memory.

        Args:
            llm: Language model instance
            session_id: Session identifier for memory
            memory_window: Optional memory window size

        Returns:
            ConversationalRetrievalChain instance
        """
        # Get memory for session
        memory = memory_manager.get_memory(session_id, memory_window)

        return ConversationalRetrievalChain.from_llm(
            llm=llm,
            retriever=self.retriever,
            memory=memory,
            return_source_documents=True,
            verbose=LANGCHAIN_CONFIG["agent"]["verbose"],
            output_key="answer",
        )

    async def query(
        self,
        question: str,
        session_id: str,
        llm: BaseLLM,
        memory_window: Optional[int] = None,
    ) -> Dict[str, Any]:
        """
        Query with conversation context.

        Args:
            question: User question
            session_id: Session identifier
            llm: Language model instance
            memory_window: Optional memory window size

        Returns:
            Dictionary with answer, sources, and metadata
        """
        chain = self.create_chain(llm, session_id, memory_window)

        # Execute query
        result = await chain.ainvoke({"question": question})

        # Extract sources
        sources = []
        for doc in result.get("source_documents", []):
            sources.append({
                "content": doc.page_content[:200],
                "metadata": doc.metadata,
            })

        return {
            "answer": result["answer"],
            "sources": sources,
            "session_id": session_id,
        }

    async def search_similar(
        self,
        query: str,
        k: int = 5,
    ) -> List[Dict[str, Any]]:
        """
        Search for similar documents without conversation context.

        Args:
            query: Search query
            k: Number of results

        Returns:
            List of similar documents
        """
        docs = await self.vectorstore.asimilarity_search_with_score(query, k=k)

        results = []
        for doc, score in docs:
            results.append({
                "content": doc.page_content,
                "metadata": doc.metadata,
                "score": float(score),
            })

        return results

    async def add_documents(
        self,
        texts: List[str],
        metadatas: Optional[List[dict]] = None,
    ) -> List[str]:
        """
        Add documents to vector store.

        Args:
            texts: List of document texts
            metadatas: Optional list of metadata dicts

        Returns:
            List of document IDs
        """
        return await self.vectorstore.aadd_texts(texts, metadatas=metadatas)

    def get_collection_stats(self) -> Dict[str, Any]:
        """Get vector store statistics"""
        try:
            count = self.vectorstore._collection.count()
            return {
                "collection_name": self.collection_name,
                "document_count": count,
                "embedding_model": "all-MiniLM-L6-v2",
            }
        except Exception as e:
            return {
                "collection_name": self.collection_name,
                "error": str(e),
            }


# Global RAG instance
conversational_rag = NCOConversationalRAG()
