---
description: NCO AI 프로바이더 통신 방식 비교 (속도, 안정성, 사용 사례)
---

# NCO AI Provider Communication Methods Comparison


## 사용 예시

```bash
# 그냥 실행 - AI 프로바이더별 통신 방식을 비교합니다
/nco-comm-compare
```

> **옵션 없음** - REST, WebSocket, SSE, ReadableStream 등 통신 방식의 속도, 안정성, TTFT를 비교표로 표시합니다.

## Overview

NCO Dashboard supports **5 communication methods** for AI providers:

| Method | Protocol | Port | Direction |
|--------|----------|------|-----------|
| REST + Polling | HTTP | 6200 | Request/Response |
| WebSocket | WS | 6201 | Bidirectional |
| SSE (EventSource) | HTTP | 6200 | Server → Client |
| ReadableStream | HTTP | 6200 | Server → Client |
| Vite Plugin | HTTP Proxy | 6260 | Dev only |

---

## Performance Comparison

```
┌──────────────────┬──────────┬──────────┬──────────┬────────────┐
│ Metric           │ REST     │ WebSocket│ SSE      │ Stream     │
├──────────────────┼──────────┼──────────┼──────────┼────────────┤
│ TTFT (1st token) │ 500ms+   │ <100ms   │ <200ms   │ <150ms     │
│ Connection       │ Per req  │ Persistent│Persistent│ Per req   │
│ Firewall         │ ✅✅✅✅✅│ ✅✅✅   │ ✅✅✅✅✅│ ✅✅✅✅✅ │
│ Auto-reconnect   │ N/A      │ Yes      │ Yes      │ Manual     │
│ Bidirectional    │ ❌       │ ✅       │ ❌       │ ❌         │
│ Memory           │ Medium   │ Medium   │ Medium   │ Excellent  │
│ Complexity       │ Low      │ High     │ Medium   │ High       │
└──────────────────┴──────────┴──────────┴──────────┴────────────┘
```

---

## Implementation Files

| Method | Primary File | Hook |
|--------|-------------|------|
| REST | `src/lib/nco-client.ts` | `useNCOTask` |
| WebSocket | `src/lib/nco-websocket.ts` | `useNCOTask` |
| SSE | `src/lib/streaming-engine.ts` | `useSSEStream` |
| Stream | `src/components/chat/modes/IndividualChat.tsx` | - |

---

## Recommended Selection Guide

| Scenario | Best Method | Reason |
|----------|-------------|--------|
| **Single AI request** | REST + Polling | Simple, stable |
| **Token streaming (Chat UI)** | **SSE** | HTTP compatible, auto-reconnect |
| **Multi-AI discussion** | **WebSocket** | Bidirectional required |
| **Parallel AI requests** | REST + Promise.all | Independent control |
| **Agent mode (Tool calls)** | SSE + WebSocket | Real-time tool events |

---

## Current Dashboard Implementation

| Chat Mode | Communication Method |
|-----------|---------------------|
| IndividualChat | SSE Stream |
| ParallelChat | REST + Parallel Fetch |
| DiscussionChat | WebSocket Events |
| ConsensusChat | WebSocket + Vote Sync |
| AgentChat | SSE + Tool Events |

---

## Quick Decision

**Fastest**: WebSocket (TTFT < 100ms)
**Most Stable**: REST + Polling (no connection management)
**Best Balance**: SSE (fast + stable + simple)

---

## API Endpoints

```bash
# REST API
curl http://localhost:6200/api/tasks -X POST -d '{"ai":"gemini","prompt":"..."}'
curl http://localhost:6200/api/tasks/{taskId}

# Health Check
curl http://localhost:6200/health

# WebSocket
wscat -c ws://localhost:6201

# SSE Stream (via Vite proxy)
curl http://localhost:6260/api/chat/stream -X POST -d '{"message":"..."}'
```

---

## Rate Limit Integration

All methods integrate with 3-layer rate limit system:
1. **Parser**: `src/lib/rate-limit-parser.ts`
2. **Manager**: `.nco-workspace/plugins/rate-limits/lib/rate-limit-manager.ts`
3. **Store**: `src/stores/rate-limit-store.ts`

Cooldowns: `quota_exceeded` (10 min), `resource_exhausted` (1 min), `429` (1 min)
