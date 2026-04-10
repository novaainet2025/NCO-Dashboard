---
description: 빠른 실시간 AI 토론 세션 (즉시 시작)
---

# /nco-realtime - Quick Real-time Session


## 사용 예시

```bash
# 필수: 토론 주제를 입력합니다
/nco-realtime "버그 원인을 함께 분석하자"

# 주제만 넣으면 즉시 시작됩니다 (가장 간단한 협업 방법)
/nco-realtime "코드 리뷰 해줘"
```

> **필수 인자: 토론 주제(문자열)** - `/nco-discussion`의 간편 버전입니다. 주제만 넣으면 바로 시작됩니다.

Instantly start a real-time AI discussion with live streaming.

**사용법**: `/nco-realtime [topic]`

**Default Participants**: gemini, claude-code (best combination for most tasks)

## Features

- **Auto-creates session**: No manual setup needed
- **Connects via WebSocket**: Real-time streaming by default
- **Enables all analysis**: Sentiment, topic tracking, intervention
- **Supports real-time intervention**: Stop, redirect, or guide AIs
- **Performance optimized**: Lowest latency configuration

## Quick Start

**One-command execution**:

```bash
SESSION_ID=$(curl -s -X POST http://localhost:6260/api/chat/discussion/sessions \
  -H "Content-Type: application/json" \
  -d '{
    "topic": "'"$ARGUMENTS"'",
    "participants": ["gemini", "claude-code"],
    "enableRealtimeInteraction": true,
    "enableSentimentAnalysis": true,
    "enableTopicTracking": true,
    "workspace": "NCO-Dashboard"
  }' | jq -r '.sessionId')

echo "Real-time session created: ws://localhost:6201/discussion/$SESSION_ID"

curl -s -X POST http://localhost:6260/api/chat/discussion/sessions/$SESSION_ID/messages \
  -H "Content-Type: application/json" \
  -d '{
    "content": "'"$ARGUMENTS"'",
    "sender": "user"
  }'
```

## WebSocket Connection

Connect to receive live updates:

```
ws://localhost:6201/discussion/$SESSION_ID
```

## Real-time Events

Listen for:
- `message_chunk`: Token-by-token responses
- `message_complete`: Full message ready
- `sentiment_update`: Emotional tone detected
- `topic_shift`: New topic emerged
- `participant_thinking`: AI is processing
- `error`: Rate limit or failure

## Custom Participants

Specify different AIs:

```bash
/nco-realtime "architecture review" gemini claude-code cursor-agent aider
```

## Use Cases

| Scenario | Best Participants |
|----------|-------------------|
| Code review | gemini, claude-code |
| Architecture | claude-code, cursor-agent, aider |
| Bug analysis | gemini, claude-code, cursor-agent |
| Documentation | gemini, claude-code |
| Security audit | gemini, cursor-agent |
| Refactoring | aider, claude-code |

## Advanced Options

For more control, use `/nco-discussion` with explicit parameters:
- `executionMode`: parallel, sequential, consensus
- `maxRounds`: Limit discussion rounds
- `timeoutPerAI`: Set individual timeouts
- `enableAutoSynthesis`: Auto-generate summary

## Example

```bash
/nco-realtime "실시간 토론 아키텍처 개선 방안"
```

Creates instant session with:
- gemini (analyzer)
- claude-code (implementer)
- Real-time streaming enabled
- All tracking features on
- Returns WebSocket URL for monitoring
