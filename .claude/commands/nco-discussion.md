---
description: 실시간 멀티AI 토론 시작 (기본 협업 모드)
---

# /nco-discussion - Primary Collaboration Mode


## 사용 예시

```bash
# 필수: 토론 주제를 입력합니다
/nco-discussion "이 프로젝트의 아키텍처 개선 방안을 논의하자"

# AI 프로바이더를 지정할 수도 있습니다
/nco-discussion "성능 최적화 방법" --providers gemini,claude-code,ollama
```

> **필수 인자: 토론 주제(문자열)** - 주제 없이 실행하면 동작하지 않습니다. 기본 참여 AI: gemini, claude-code.

**This is the DEFAULT and RECOMMENDED way to use NCO.**

Start a real-time multi-AI discussion with live streaming and token-by-token responses.

**사용법**: `/nco-discussion <topic> [participants...]`

**Default Participants**: gemini, claude-code (if not specified)

## Why Real-time Discussion First?

- **Live Streaming**: Token-by-token responses via WebSocket
- **Instant Intervention**: Stop, redirect, or guide AIs mid-conversation
- **Sentiment Analysis**: Real-time emotional tone tracking
- **Topic Evolution**: Watch topics shift and merge dynamically
- **Performance**: Lower latency than polling
- **Better UX**: Users see progress immediately

## 실행 방법

**1. Create real-time discussion session**:

```bash
SESSION_ID=$(curl -s -X POST http://localhost:6260/api/chat/discussion/sessions \
  -H "Content-Type: application/json" \
  -d '{
    "topic": "$ARGUMENTS",
    "participants": ["gemini", "claude-code", "cursor-agent"],
    "enableRealtimeInteraction": true,
    "enableSentimentAnalysis": true,
    "enableTopicTracking": true,
    "workspace": "NCO-Dashboard"
  }' | jq -r '.sessionId')
```

**2. Connect to WebSocket**:

```
ws://localhost:6201/discussion/$SESSION_ID
```

**3. Start the discussion**:

```bash
curl -s -X POST http://localhost:6260/api/chat/discussion/sessions/$SESSION_ID/messages \
  -H "Content-Type: application/json" \
  -d '{
    "content": "$ARGUMENTS",
    "sender": "user"
  }'
```

## WebSocket Message Types

Listen for these real-time events:
- `message_chunk`: Token-by-token AI responses
- `message_complete`: Full message finished
- `sentiment_update`: Emotional tone changed
- `topic_shift`: New topic detected
- `participant_joined`: AI joined the discussion
- `error`: Rate limit or other errors

## Monitor and Report

1. **Each AI's perspective** (streamed live)
2. **Points of agreement** (detected via sentiment)
3. **Points of disagreement** (topic divergence)
4. **Final summary/conclusion** (synthesized view)
5. **Session URL** for continued discussion: `ws://localhost:6201/discussion/{sessionId}`

## Legacy Mode (Non-streaming)

Only use if WebSocket unavailable:
```bash
curl -s -X POST http://localhost:6200/api/chat/discussion \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer test-token" \
  -d '{
    "topic": "$ARGUMENTS",
    "participants": ["gemini", "codex", "ollama"],
    "rounds": 3
  }'
```
