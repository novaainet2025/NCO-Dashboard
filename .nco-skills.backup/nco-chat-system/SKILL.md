---
name: NCO Chat System
description: NCO Chat API - Individual, Parallel, Broadcast, Discussion, Consensus modes
version: 2.0.0
category: nco-core
author: NCO Team
tags: [nco, chat, ai, multi-ai, collaboration]
---

# NCO Chat System

NCO의 다양한 채팅 모드를 활용하는 방법

## AI Providers

```
gemini      - Google Gemini AI
codex       - OpenAI Codex
ollama      - Local LLM (Ollama)
claude-code - Anthropic Claude
copilot     - GitHub Copilot
cursor-agent - Cursor AI Agent
```

## 1. Individual Chat (단일 AI)

단일 AI에게 메시지 전송:

```bash
curl -s -X POST http://localhost:6200/api/chat/messages \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer test-token" \
  -d '{
    "message": "Explain React hooks",
    "ai": "gemini",
    "workspace": "default"
  }'
```

## 2. Parallel Chat (병렬)

여러 AI에게 동시 전송:

```bash
curl -s -X POST http://localhost:6200/api/chat/parallel \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer test-token" \
  -d '{
    "message": "Best practices for API design",
    "ais": ["gemini", "codex", "ollama"],
    "timeout": 60000
  }'
```

## 3. Broadcast (모든 AI)

모든 AI에게 브로드캐스트:

```bash
curl -s -X POST http://localhost:6200/api/chat/broadcast \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer test-token" \
  -d '{
    "message": "What is the best database for this use case?",
    "timeout": 60000
  }'
```

## 4. Discussion Mode (토론)

여러 AI가 토론:

```bash
# 토론 시작
curl -s -X POST http://localhost:6200/api/chat/discussion \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer test-token" \
  -d '{
    "topic": "Microservices vs Monolith",
    "participants": ["gemini", "codex", "ollama"],
    "rounds": 3
  }'

# 토론 상태 확인
curl -s http://localhost:6200/api/chat/discussion/{discussionId}
```

## 5. Consensus Mode (합의)

AI들이 합의 도출:

**Note:** Consensus uses `question` field (not `topic`)

```bash
# 합의 시작
curl -s -X POST http://localhost:6200/api/chat/consensus \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer test-token" \
  -d '{
    "question": "Should we use TypeScript?",
    "participants": ["gemini", "codex", "ollama"]
  }'

# 합의 상태 확인
curl -s http://localhost:6200/api/chat/consensus/{consensusId}
```

## 6. SSE Streaming

실시간 스트리밍 연결:

```javascript
const eventSource = new EventSource('/api/chat/stream?workspace=default');
eventSource.onmessage = (event) => {
  const data = JSON.parse(event.data);
  console.log(data);
};
```

## 7. Task Cancellation

실행 중인 태스크 취소:

```bash
curl -s -X POST http://localhost:6200/api/chat/tasks/{taskId}/cancel
```

## Response Format

### Success
```json
{
  "success": true,
  "taskId": "task_123",
  "response": "AI response text",
  "ai": "gemini",
  "latency": 1234
}
```

### Parallel Response
```json
{
  "success": true,
  "responses": [
    {"ai": "gemini", "response": "...", "latency": 1000, "status": "success"},
    {"ai": "codex", "response": "...", "latency": 1200, "status": "success"}
  ],
  "statistics": {
    "total": 3,
    "success": 2,
    "errors": 1
  }
}
```

## Error Handling

Rate Limit:
```json
{
  "success": false,
  "error": "Rate limit exceeded",
  "code": "RATE_LIMIT",
  "retryAfter": 60
}
```

## Use Cases

1. **Code Review**: broadcast로 모든 AI의 리뷰 수집
2. **Architecture Decision**: discussion으로 토론 진행
3. **Best Practice**: consensus로 합의 도출
4. **Quick Question**: individual로 빠른 응답

---
**Test Status**: Verified 2025-12-09
