"""
NCO LangChain Service Configuration

Central configuration for all LangChain components.
"""

import os
from typing import Optional
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Application settings with environment variable support"""

    # Service Settings
    app_name: str = "NCO LangChain Service"
    app_version: str = "1.0.0"
    debug: bool = False
    host: str = "0.0.0.0"
    port: int = 6210

    # Redis Settings
    redis_url: str = "redis://localhost:6379"
    redis_memory_ttl: int = 86400  # 24 hours
    redis_memory_prefix: str = "nco:langchain"

    # ChromaDB Settings
    chroma_host: str = "localhost"
    chroma_port: int = 8000
    chroma_collection: str = "nco_knowledge"
    chroma_persist_dir: Optional[str] = None

    # Memory Settings
    memory_window_size: int = 10
    max_history_tokens: int = 4000

    # Retriever Settings
    retriever_search_type: str = "mmr"  # mmr or similarity
    retriever_k: int = 5
    retriever_fetch_k: int = 10

    # Agent Settings
    agent_max_iterations: int = 5
    agent_verbose: bool = False

    # LLM Provider Settings
    default_provider: str = "ollama"

    # Ollama Settings
    ollama_base_url: str = "http://localhost:11434"
    ollama_model: str = "llama2"

    # OpenAI Settings (fallback)
    openai_api_key: Optional[str] = None
    openai_model: str = "gpt-4-turbo-preview"

    # NCO Integration
    nco_gateway_url: str = "http://localhost:6200"
    nco_dashboard_url: str = "http://localhost:6260"

    class Config:
        env_prefix = "NCO_LANGCHAIN_"
        env_file = ".env"
        extra = "allow"


# Global settings instance
settings = Settings()


# LangChain-specific configuration dict
LANGCHAIN_CONFIG = {
    "memory": {
        "redis_url": settings.redis_url,
        "ttl_seconds": settings.redis_memory_ttl,
        "window_size": settings.memory_window_size,
        "prefix": settings.redis_memory_prefix,
    },
    "retriever": {
        "search_type": settings.retriever_search_type,
        "k": settings.retriever_k,
        "fetch_k": settings.retriever_fetch_k,
    },
    "agent": {
        "max_iterations": settings.agent_max_iterations,
        "verbose": settings.agent_verbose,
    },
    "providers": {
        "ollama": {
            "base_url": settings.ollama_base_url,
            "model": settings.ollama_model,
        },
        "openai": {
            "api_key": settings.openai_api_key,
            "model": settings.openai_model,
        },
    },
}
