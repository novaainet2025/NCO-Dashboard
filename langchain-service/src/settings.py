"""
LangChain NCO Service Settings

Environment-based configuration for the LangChain service.
"""

from functools import lru_cache
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Application settings with environment variable support."""

    # Service
    app_name: str = "LangChain NCO Service"
    debug: bool = False
    host: str = "0.0.0.0"
    port: int = 6270

    # NCO Integration
    nco_api_url: str = "http://localhost:6200"
    nco_ws_url: str = "ws://localhost:6201"

    # Redis
    redis_url: str = "redis://localhost:6379"
    redis_db: int = 1  # Use separate DB for LangChain
    redis_prefix: str = "langchain:"

    # LLM Providers
    google_api_key: str = ""
    openai_api_key: str = ""
    ollama_base_url: str = "http://localhost:11434"

    # RAG Settings
    chroma_persist_dir: str = "./chroma_db"
    embedding_model: str = "models/embedding-001"  # Google embedding
    chunk_size: int = 1000
    chunk_overlap: int = 200

    # Vector DB Selection (P0 Integration)
    vector_db_type: str = "qdrant"  # "qdrant" | "chroma"
    qdrant_url: str = "http://localhost:6333"
    qdrant_api_key: str = ""
    qdrant_collection: str = "nco_knowledge"
    qdrant_prefer_grpc: bool = False
    qdrant_timeout: int = 30

    # Memory Settings
    memory_max_messages: int = 50
    memory_ttl_seconds: int = 3600  # 1 hour

    class Config:
        env_file = ".env"
        env_prefix = "LANGCHAIN_"


@lru_cache()
def get_settings() -> Settings:
    """Get cached settings instance."""
    return Settings()
