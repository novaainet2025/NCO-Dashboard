---
description: AI 합의 모드 시작 - AI들이 합의에 도달 (실시간 스트리밍)
---

# /nco-consensus - Consensus Mode


## 사용 예시

```bash
# 필수: 합의가 필요한 주제를 입력합니다
/nco-consensus "데이터베이스를 PostgreSQL과 MongoDB 중 어떤 것을 사용할지 결정하자"

# AI들이 토론 후 합의에 도달합니다
/nco-consensus "API 인증 방식을 JWT vs OAuth2 중 선택하자"
```

> **필수 인자: 합의 주제(문자열)** - AI들이 토론 후 하나의 결론에 합의합니다. 기본 참여 AI: gemini, claude-code, cursor-agent.

Start consensus mode to reach agreement on a topic with **real-time streaming**.

**사용법**: `/nco-consensus <topic> [participants...]`

**Default Participants**: gemini, claude-code, cursor-agent (if not specified)

## How It Works

Real-time discussion with consensus tracking:
1. Each AI proposes initial position (streamed live)
2. AIs debate and refine (token-by-token)
3. Sentiment analysis detects agreement points
4. System synthesizes final consensus
5. Reports dissenting opinions

## 실행 방법

**1. Create consensus session**:

```bash
SESSION_ID=$(curl -s -X POST http://localhost:6260/api/chat/discussion/sessions \
  -H "Content-Type: application/json" \
  -d '{
    "topic": "$ARGUMENTS",
    "participants": ["gemini", "claude-code", "cursor-agent"],
    "enableRealtimeInteraction": true,
    "enableSentimentAnalysis": true,
    "executionMode": "consensus",
    "workspace": "NCO-Dashboard"
  }' | jq -r '.sessionId')
```

**2. Connect to WebSocket**:

```
ws://localhost:6201/discussion/$SESSION_ID
```

**3. Start consensus process**:

```bash
curl -s -X POST http://localhost:6260/api/chat/discussion/sessions/$SESSION_ID/messages \
  -H "Content-Type: application/json" \
  -d '{
    "content": "$ARGUMENTS",
    "sender": "user"
  }'
```

## Monitor and Report

Watch the consensus evolve in real-time:
1. **Initial positions** of each AI (first messages)
2. **Evolution of consensus** (sentiment convergence)
3. **Final agreed conclusion** (synthesized view)
4. **Dissenting opinions** (if any - sentiment divergence)
5. **Confidence level** (agreement percentage)

## Real-time Features

- **Live Agreement Tracking**: See consensus % in real-time
- **Sentiment Convergence**: Watch emotional alignment
- **Topic Merging**: Observe how topics unify
- **Instant Intervention**: Guide AIs toward agreement

## Legacy Mode (Non-streaming)

Only use if WebSocket unavailable:
```bash
curl -s -X POST http://localhost:6200/api/chat/consensus \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer test-token" \
  -d '{
    "topic": "$ARGUMENTS",
    "participants": ["gemini", "codex", "ollama"]
  }'
```
