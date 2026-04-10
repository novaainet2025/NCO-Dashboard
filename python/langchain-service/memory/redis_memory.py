"""
NCO Redis Memory Backend

Provides Redis-backed conversation memory for LangChain.
Integrates with the existing NCO session memory system.
"""

from typing import Optional, List
import redis.asyncio as redis
from langchain.memory import ConversationBufferWindowMemory
from langchain_community.chat_message_histories import RedisChatMessageHistory
from langchain_core.messages import BaseMessage, HumanMessage, AIMessage

from config.settings import settings, LANGCHAIN_CONFIG


class NCORedisMemory:
    """Redis-backed conversation memory for NCO LangChain integration"""

    def __init__(
        self,
        redis_url: Optional[str] = None,
        prefix: Optional[str] = None,
        ttl: Optional[int] = None,
    ):
        self.redis_url = redis_url or LANGCHAIN_CONFIG["memory"]["redis_url"]
        self.prefix = prefix or LANGCHAIN_CONFIG["memory"]["prefix"]
        self.ttl = ttl or LANGCHAIN_CONFIG["memory"]["ttl_seconds"]
        self._redis_client: Optional[redis.Redis] = None

    async def _get_redis(self) -> redis.Redis:
        """Get or create Redis connection"""
        if self._redis_client is None:
            self._redis_client = redis.from_url(
                self.redis_url,
                encoding="utf-8",
                decode_responses=True,
            )
        return self._redis_client

    def get_session_key(self, session_id: str) -> str:
        """Generate Redis key for session"""
        return f"{self.prefix}:history:{session_id}"

    def get_memory(
        self,
        session_id: str,
        window_size: Optional[int] = None,
    ) -> ConversationBufferWindowMemory:
        """
        Get memory instance for session.

        Args:
            session_id: Unique session identifier
            window_size: Number of recent messages to keep (default from config)

        Returns:
            ConversationBufferWindowMemory instance with Redis backend
        """
        window = window_size or LANGCHAIN_CONFIG["memory"]["window_size"]

        message_history = RedisChatMessageHistory(
            session_id=self.get_session_key(session_id),
            url=self.redis_url,
            ttl=self.ttl,
        )

        return ConversationBufferWindowMemory(
            k=window,
            chat_memory=message_history,
            memory_key="chat_history",
            return_messages=True,
            input_key="question",
            output_key="answer",
        )

    async def get_history(self, session_id: str) -> List[dict]:
        """
        Get raw conversation history for session.

        Args:
            session_id: Unique session identifier

        Returns:
            List of message dictionaries
        """
        redis_client = await self._get_redis()
        key = self.get_session_key(session_id)

        # Get all messages from Redis list
        messages = await redis_client.lrange(key, 0, -1)

        history = []
        for msg in messages:
            try:
                import json
                data = json.loads(msg)
                history.append(data)
            except Exception:
                continue

        return history

    async def clear_session(self, session_id: str) -> bool:
        """
        Clear conversation history for session.

        Args:
            session_id: Unique session identifier

        Returns:
            True if cleared successfully
        """
        redis_client = await self._get_redis()
        key = self.get_session_key(session_id)
        await redis_client.delete(key)
        return True

    async def add_message(
        self,
        session_id: str,
        role: str,
        content: str,
        metadata: Optional[dict] = None,
    ) -> bool:
        """
        Add a message to session history.

        Args:
            session_id: Unique session identifier
            role: Message role ('user' or 'assistant')
            content: Message content
            metadata: Optional metadata

        Returns:
            True if added successfully
        """
        import json
        import time

        redis_client = await self._get_redis()
        key = self.get_session_key(session_id)

        message = {
            "type": "human" if role == "user" else "ai",
            "data": {
                "content": content,
                "additional_kwargs": metadata or {},
            },
            "timestamp": int(time.time() * 1000),
        }

        await redis_client.rpush(key, json.dumps(message))
        await redis_client.expire(key, self.ttl)
        return True

    async def get_stats(self) -> dict:
        """
        Get memory system statistics.

        Returns:
            Dictionary with stats
        """
        redis_client = await self._get_redis()

        # Get all session keys
        pattern = f"{self.prefix}:history:*"
        keys = []
        async for key in redis_client.scan_iter(pattern):
            keys.append(key)

        return {
            "active_sessions": len(keys),
            "redis_connected": True,
            "ttl_seconds": self.ttl,
            "prefix": self.prefix,
        }

    async def close(self):
        """Close Redis connection"""
        if self._redis_client:
            await self._redis_client.close()
            self._redis_client = None


# Global memory manager instance
memory_manager = NCORedisMemory()
