"""
Redis-backed Chat Memory for LangChain

Provides persistent session memory using Redis with TTL support.
"""

import json
from datetime import datetime
from typing import Any

import redis.asyncio as aioredis
from langchain_core.chat_history import BaseChatMessageHistory
from langchain_core.messages import (
    AIMessage,
    BaseMessage,
    HumanMessage,
    SystemMessage,
    messages_from_dict,
    messages_to_dict,
)

from .settings import get_settings


class RedisChatMessageHistory(BaseChatMessageHistory):
    """
    Redis-backed chat message history with TTL and compression support.
    """

    def __init__(
        self,
        session_id: str,
        redis_client: aioredis.Redis | None = None,
        ttl: int | None = None,
        max_messages: int | None = None,
    ):
        self.session_id = session_id
        self.redis_client = redis_client
        settings = get_settings()
        self.ttl = ttl or settings.memory_ttl_seconds
        self.max_messages = max_messages or settings.memory_max_messages
        self.key = f"{settings.redis_prefix}session:{session_id}:messages"
        self.context_key = f"{settings.redis_prefix}session:{session_id}:context"

    async def _get_redis(self) -> aioredis.Redis:
        """Get or create Redis client."""
        if self.redis_client is None:
            settings = get_settings()
            self.redis_client = await aioredis.from_url(
                settings.redis_url,
                db=settings.redis_db,
                decode_responses=True,
            )
        return self.redis_client

    @property
    def messages(self) -> list[BaseMessage]:
        """Sync getter for messages (for LangChain compatibility)."""
        # LangChain expects sync, but we're async. Return empty for now.
        # Use aget_messages() for async operations.
        return []

    async def aget_messages(self) -> list[BaseMessage]:
        """Async get all messages from Redis."""
        redis = await self._get_redis()
        data = await redis.get(self.key)
        if not data:
            return []
        try:
            messages_dict = json.loads(data)
            return messages_from_dict(messages_dict)
        except (json.JSONDecodeError, ValueError):
            return []

    async def aadd_messages(self, messages: list[BaseMessage]) -> None:
        """Async add messages to Redis with TTL."""
        redis = await self._get_redis()

        # Get existing messages
        existing = await self.aget_messages()
        all_messages = existing + messages

        # Trim to max_messages (keep most recent)
        if len(all_messages) > self.max_messages:
            all_messages = all_messages[-self.max_messages:]

        # Store with TTL
        data = json.dumps(messages_to_dict(all_messages))
        await redis.setex(self.key, self.ttl, data)

    def add_messages(self, messages: list[BaseMessage]) -> None:
        """Sync add messages (for LangChain compatibility)."""
        import asyncio
        try:
            loop = asyncio.get_running_loop()
            loop.create_task(self.aadd_messages(messages))
        except RuntimeError:
            asyncio.run(self.aadd_messages(messages))

    def add_user_message(self, message: str) -> None:
        """Add a human message."""
        self.add_messages([HumanMessage(content=message)])

    def add_ai_message(self, message: str) -> None:
        """Add an AI message."""
        self.add_messages([AIMessage(content=message)])

    async def aclear(self) -> None:
        """Async clear all messages."""
        redis = await self._get_redis()
        await redis.delete(self.key)
        await redis.delete(self.context_key)

    def clear(self) -> None:
        """Sync clear (for LangChain compatibility)."""
        import asyncio
        try:
            loop = asyncio.get_running_loop()
            loop.create_task(self.aclear())
        except RuntimeError:
            asyncio.run(self.aclear())

    async def set_context(self, context: dict[str, Any]) -> None:
        """Set session context (summary, preferences, etc.)."""
        redis = await self._get_redis()
        context["updated_at"] = datetime.utcnow().isoformat()
        data = json.dumps(context)
        await redis.setex(self.context_key, self.ttl, data)

    async def get_context(self) -> dict[str, Any] | None:
        """Get session context."""
        redis = await self._get_redis()
        data = await redis.get(self.context_key)
        if not data:
            return None
        try:
            return json.loads(data)
        except json.JSONDecodeError:
            return None

    async def get_stats(self) -> dict[str, Any]:
        """Get session statistics."""
        messages = await self.aget_messages()
        context = await self.get_context()

        human_count = sum(1 for m in messages if isinstance(m, HumanMessage))
        ai_count = sum(1 for m in messages if isinstance(m, AIMessage))

        return {
            "session_id": self.session_id,
            "message_count": len(messages),
            "human_messages": human_count,
            "ai_messages": ai_count,
            "has_context": context is not None,
            "ttl_seconds": self.ttl,
        }


class RedisMemoryManager:
    """
    Manager for multiple Redis-backed chat sessions.
    """

    def __init__(self):
        self._redis: aioredis.Redis | None = None
        self._sessions: dict[str, RedisChatMessageHistory] = {}

    async def get_redis(self) -> aioredis.Redis:
        """Get shared Redis client."""
        if self._redis is None:
            settings = get_settings()
            self._redis = await aioredis.from_url(
                settings.redis_url,
                db=settings.redis_db,
                decode_responses=True,
            )
        return self._redis

    async def get_session(self, session_id: str) -> RedisChatMessageHistory:
        """Get or create a session."""
        if session_id not in self._sessions:
            redis = await self.get_redis()
            self._sessions[session_id] = RedisChatMessageHistory(
                session_id=session_id,
                redis_client=redis,
            )
        return self._sessions[session_id]

    async def list_sessions(self, pattern: str = "*") -> list[str]:
        """List all active sessions."""
        redis = await self.get_redis()
        settings = get_settings()
        key_pattern = f"{settings.redis_prefix}session:{pattern}:messages"
        keys = await redis.keys(key_pattern)

        # Extract session IDs from keys
        prefix_len = len(f"{settings.redis_prefix}session:")
        suffix_len = len(":messages")
        return [k[prefix_len:-suffix_len] for k in keys]

    async def delete_session(self, session_id: str) -> bool:
        """Delete a session and all its data."""
        if session_id in self._sessions:
            await self._sessions[session_id].aclear()
            del self._sessions[session_id]
            return True
        return False

    async def close(self) -> None:
        """Close Redis connection."""
        if self._redis:
            await self._redis.close()
            self._redis = None
        self._sessions.clear()


# Singleton instance
memory_manager = RedisMemoryManager()
