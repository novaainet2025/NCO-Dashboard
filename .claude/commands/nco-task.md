---
description: NCO AI 프로바이더에 실시간 스트리밍으로 작업 제출 (사용법: /nco-task 프로바이더 프롬프트)
---

# /nco-task - Real-time AI Task


## 사용 예시

```bash
# 필수: AI 프로바이더 이름 + 작업 프롬프트
/nco-task gemini "이 코드를 리팩토링해줘"
/nco-task ollama "TypeScript 타입 정의를 작성해줘"
/nco-task codex "정렬 알고리즘을 구현해줘"
/nco-task aider "버그를 수정해줘"

# 사용 가능한 프로바이더: gemini, gemini-api, ollama, claude-code, copilot, cursor-agent, aider, opencode, codex
```

> **필수 인자 2개: <프로바이더> "프롬프트"** - 특정 AI 하나에게 작업을 위임합니다. 프로바이더 이름을 먼저, 그 다음 작업 내용을 입력합니다.

Submit a task to NCO AI provider with **real-time streaming**.

**사용법**: `/nco-task <provider> <prompt>`

**Providers**: gemini, gemini-api, ollama, claude-code, copilot, cursor-agent, aider, opencode

## Default Behavior (Real-time First)

All tasks automatically create real-time discussion sessions with WebSocket streaming.

## 실행 방법

$ARGUMENTS에서 첫 번째 단어가 provider, 나머지가 prompt입니다.

**1. Create real-time session**:

```bash
SESSION_ID=$(curl -s -X POST http://localhost:6260/api/chat/discussion/sessions \
  -H "Content-Type: application/json" \
  -d '{
    "topic": "<PROMPT>",
    "participants": ["<PROVIDER>"],
    "enableRealtimeInteraction": true,
    "workspace": "NCO-Dashboard"
  }' | jq -r '.sessionId')
```

**2. Connect to WebSocket for real-time streaming**:

```
ws://localhost:6201/discussion/$SESSION_ID
```

**3. Send message to start conversation**:

```bash
curl -s -X POST http://localhost:6260/api/chat/discussion/sessions/$SESSION_ID/messages \
  -H "Content-Type: application/json" \
  -d '{
    "content": "<PROMPT>",
    "sender": "user"
  }'
```

## 응답 처리

WebSocket으로 실시간 스트리밍:
1. Token-by-token 응답 수신
2. Live sentiment 분석
3. Real-time topic tracking
4. Instant intervention 가능

결과를 사용자에게 보고하고 세션 URL을 제공하세요:
`ws://localhost:6201/discussion/{sessionId}`

## Legacy Mode (비실시간)

필요시 기존 방식도 지원:
```bash
curl -s -X POST http://localhost:6260/api/chat/messages \
  -H "Content-Type: application/json" \
  -d '{
    "message": "<PROMPT>",
    "ai": "<PROVIDER>",
    "workspace": "NCO-Dashboard"
  }'
```
