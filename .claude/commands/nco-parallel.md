---
description: 여러 AI에 병렬로 메시지 전송 (내부적으로 실시간 토론 사용)
---

# /nco-parallel - Parallel AI Execution


## 사용 예시

```bash
# 필수: 여러 AI에게 동시에 보낼 메시지를 입력합니다
/nco-parallel "이 함수의 시간 복잡도를 분석해줘"

# 여러 AI가 동시에 응답하여 비교할 수 있습니다
/nco-parallel "로그인 페이지 UI 개선 아이디어를 제안해줘"
```

> **필수 인자: 메시지(문자열)** - 여러 AI가 동시에 같은 질문에 답변합니다. 비교 분석에 유용합니다.

Send a message to multiple AIs in parallel with **real-time streaming**.

**사용법**: `/nco-parallel <message> [ais...]`

**Default AIs**: gemini, claude-code, cursor-agent (if not specified)

## How It Works

Internally converts to real-time discussion mode:
1. Creates discussion session with all specified AIs
2. Enables parallel execution (no turn-taking)
3. Streams all responses simultaneously via WebSocket
4. Returns aggregated comparison

## 실행 방법

**Recommended: Use real-time discussion directly**:

```bash
SESSION_ID=$(curl -s -X POST http://localhost:6260/api/chat/discussion/sessions \
  -H "Content-Type: application/json" \
  -d '{
    "topic": "$ARGUMENTS",
    "participants": ["gemini", "claude-code", "cursor-agent"],
    "enableRealtimeInteraction": true,
    "executionMode": "parallel",
    "workspace": "NCO-Dashboard"
  }' | jq -r '.sessionId')
```

**WebSocket URL**: `ws://localhost:6201/discussion/$SESSION_ID`

**Start parallel execution**:

```bash
curl -s -X POST http://localhost:6260/api/chat/discussion/sessions/$SESSION_ID/messages \
  -H "Content-Type: application/json" \
  -d '{
    "content": "$ARGUMENTS",
    "sender": "user"
  }'
```

## Compare and Report

Watch real-time streams and provide:
1. **Summary of each response** (as they arrive)
2. **Areas of agreement** (detected via sentiment)
3. **Unique insights from each AI** (topic divergence)
4. **Performance metrics** (latency, success rate, token speed)

## Legacy Mode (Non-streaming)

Only use if WebSocket unavailable:
```bash
curl -s -X POST http://localhost:6200/api/chat/parallel \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer test-token" \
  -d '{
    "message": "$ARGUMENTS",
    "ais": ["gemini", "codex", "ollama"],
    "timeout": 60000
  }'
```

**Note**: Legacy mode polls for results, much slower than real-time.
