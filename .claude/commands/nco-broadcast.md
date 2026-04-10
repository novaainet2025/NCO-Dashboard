---
description: 모든 AI 프로바이더에 프롬프트 브로드캐스트 (/nco-realtime 사용 권장)
---

# /nco-broadcast - Broadcast to All AIs


## 사용 예시

```bash
# 필수: 브로드캐스트할 메시지를 입력합니다
/nco-broadcast "새로운 API 스펙이 변경되었습니다"
```

> **필수 인자: 메시지(문자열)** - 모든 AI에게 동시에 메시지를 전달합니다. `/nco-realtime` 사용을 권장합니다.

**Note**: Consider using `/nco-realtime` or `/nco-parallel` instead for better performance with real-time streaming.

Broadcast a prompt to all active NCO AI providers using the broadcast API.

**사용법**: `/nco-broadcast <message>`

## Recommended Alternative (Real-time)

For better performance and live streaming, use:

```bash
/nco-realtime "$ARGUMENTS" gemini claude-code cursor-agent aider
# Or
/nco-parallel "$ARGUMENTS"
```

Benefits:
- Token-by-token streaming (see responses as they arrive)
- Lower latency (WebSocket vs polling)
- Real-time intervention (stop, redirect mid-conversation)
- Sentiment analysis and topic tracking

## Legacy Broadcast (Non-streaming)

If you must use legacy broadcast:

```bash
curl -s -X POST http://localhost:6200/api/chat/broadcast \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer test-token" \
  -d '{
    "message": "$ARGUMENTS",
    "timeout": 60000
  }'
```

This sends the message to all 9 AI providers (gemini, gemini-api, codex, ollama, claude-code, copilot, cursor-agent, aider, opencode) simultaneously and collects their responses.

## Analyze Responses

Summarize:
1. Which AIs responded successfully
2. Common themes across responses
3. Unique insights from each AI
4. Any errors or rate limits encountered
5. Performance metrics (latency, tokens/sec)
