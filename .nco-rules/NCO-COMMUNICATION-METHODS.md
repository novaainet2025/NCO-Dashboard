# NCO AI 통신 방식 및 응답 방식 가이드

**버전:** 1.0.0
**최종 수정:** 2025-12-31
**상태:** MANDATORY (절대 필수)
**적용 범위:** 모든 AI 에이전트 및 NCO 시스템

---

## 개요

NCO(Neural CLI Orchestrator)는 6가지 핵심 통신 방식을 지원합니다. 각 방식은 특정 상황에 최적화되어 있으며, 올바른 방식을 선택하는 것이 시스템 성능과 사용자 경험에 직접적인 영향을 미칩니다.

---

## 1. 통신 방식 요약

| 방식 | 포트 | 방향 | 지연시간 | 사용처 | 상태 |
|------|------|------|----------|--------|------|
| **HTTP REST API** | 6200 | 단방향 | 중간 | Task 제출, 상태 조회 | ✅ ACTIVE |
| **WebSocket** | 6201 | 양방향 | 낮음 | 실시간 업데이트, Discussion | ✅ ACTIVE |
| **SSE (Chat Stream)** | 6200 | 단방향 | 낮음 | AI 응답 스트리밍, 채팅 이벤트 | ✅ ACTIVE |
| **Polling** | 6200 | 단방향 | 높음 | WebSocket/SSE 폴백 | ⚠️ FALLBACK |
| **SSE (General)** | - | 단방향 | - | 일반 이벤트 스트림 | ❌ DISABLED |
| **IPC-Redis** | 8080 | - | - | - | ❌ FORBIDDEN |

---

## 2. HTTP REST API (동기식)

### 2.1 개요

```
Dashboard (React) → HTTP → NCO Gateway (6200) → BullMQ → AI CLI
```

- **포트**: `localhost:6200`
- **프로토콜**: HTTP/HTTPS
- **패턴**: 요청-응답 (Request-Response)
- **타임아웃**: 기본 90초 (설정 가능)

### 2.2 주요 엔드포인트

```yaml
# Task Management
POST   /api/tasks                    # 태스크 제출
GET    /api/tasks/:taskId            # 태스크 상태 조회
DELETE /api/tasks/:taskId            # 태스크 취소

# Chat
POST   /api/chat/messages            # 메시지 전송
GET    /api/chat/messages            # 메시지 목록
GET    /api/chat/stream              # SSE 스트림 (별도)

# Collaboration
POST   /api/collaboration/sessions   # 협업 세션 생성
GET    /api/collaboration/sessions   # 세션 목록
POST   /api/collaboration/sessions/:id/complete  # 세션 완료

# Health & Status
GET    /health                       # 시스템 상태
GET    /api/ai-providers/enabled     # AI 프로바이더 상태
GET    /api/queue/metrics            # 큐 메트릭
```

### 2.3 사용 시점

| 상황 | 권장 | 이유 |
|------|------|------|
| 태스크 제출 | ✅ | 신뢰성 있는 요청-응답 필요 |
| 설정 변경 | ✅ | 트랜잭션 보장 필요 |
| 상태 조회 (일회성) | ✅ | 단순 조회 |
| 실시간 업데이트 | ❌ | WebSocket 사용 권장 |
| 긴 응답 대기 | ❌ | Streaming 사용 권장 |

### 2.4 코드 예시

```typescript
import { ncoClient } from '@/lib/nco-client';

// 태스크 제출
const { taskId } = await ncoClient.submitTask({
  ai: 'gemini',
  prompt: '분석해줘',
  metadata: { source: 'Dashboard' }
});

// 태스크 결과 대기 (Polling 내장)
const result = await ncoClient.waitForTask(taskId, 'gemini', {
  pollInterval: 500,
  maxWaitTime: 120000,
  onProgress: (r) => console.log(r.progress)
});
```

---

## 3. WebSocket (실시간 양방향)

### 3.1 개요

```
Dashboard ←→ WebSocket ←→ NCO WS Server (6201)
              ↓
        Real-time Events
```

- **포트**: `ws://localhost:6201`
- **프로토콜**: WebSocket
- **패턴**: 이벤트 기반 (Event-Driven)
- **재연결**: Exponential Backoff + Jitter

### 3.2 이벤트 유형

```typescript
type WebSocketEventType =
  // 연결 상태
  | 'connected'
  | 'disconnected'
  | 'reconnecting'

  // 태스크 이벤트
  | 'task_start'
  | 'task_progress'
  | 'task_complete'
  | 'task_failed'
  | 'task_chunk'       // 스트리밍 청크

  // Discussion 이벤트
  | 'discussion:started'
  | 'discussion:round_started'
  | 'discussion:provider_started'
  | 'discussion:provider_completed'
  | 'discussion:provider_failed'
  | 'discussion:round_completed'
  | 'discussion:completed'

  // 시스템 이벤트
  | 'error'
  | 'pong';
```

### 3.3 사용 시점

| 상황 | 권장 | 이유 |
|------|------|------|
| 태스크 진행 모니터링 | ✅ | 실시간 업데이트 필요 |
| AI 응답 스트리밍 | ✅ | 청크 단위 전송 |
| Discussion 모드 | ✅ | 턴 기반 실시간 대화 |
| Consensus 투표 | ✅ | 실시간 투표 상태 |
| 단순 조회 | ❌ | HTTP REST 권장 |

### 3.4 연결 관리

```typescript
import { ncoWebSocket } from '@/lib/nco-websocket';

// 연결
ncoWebSocket.connect();

// 이벤트 구독
const unsubscribe = ncoWebSocket.on('task_chunk', (event) => {
  console.log('Chunk:', event.chunk);
});

// 태스크 구독
ncoWebSocket.subscribeToTask(taskId, 'gemini');

// 연결 해제
ncoWebSocket.disconnect();
```

### 3.5 Heartbeat 메커니즘

```yaml
heartbeat:
  interval: 30000     # 30초마다 ping
  timeout: 5000       # 5초 내 pong 없으면 재연결

reconnection:
  initial_delay: 1000       # 1초
  max_delay: 30000          # 최대 30초
  max_attempts: 15          # 최대 15회
  jitter: 0.2               # 20% 랜덤 지터
```

---

## 4. SSE (Server-Sent Events)

### 4.1 개요

SSE는 서버에서 클라이언트로 실시간 이벤트를 푸시하는 단방향 통신 방식입니다.

NCO에서는 **두 가지 SSE 엔드포인트**가 있습니다:

| 엔드포인트 | 상태 | 용도 |
|-----------|------|------|
| `/api/chat/stream` | ✅ ACTIVE | Chat 메시지 스트리밍, AI 응답 |
| `/api/events` | ❌ DISABLED | 일반 이벤트 (NCO 모드 미지원) |

### 4.2 Chat SSE Stream (`/api/chat/stream`)

```
Dashboard → EventSource → /api/chat/stream → Real-time AI Response
```

- **방식**: GET (EventSource) 또는 POST (Fetch + ReadableStream)
- **용도**: AI 응답 스트리밍, 채팅 이벤트 수신
- **포트**: 6200 (Vite Proxy 경유)

### 4.3 SSE 이벤트 타입

```typescript
type ChatSSEEventType =
  | 'connected'              // 연결 성공
  | 'message'                // 새 메시지
  | 'cleared'                // 메시지 초기화
  | 'error'                  // 에러 발생
  | 'daemon_started'         // AI 데몬 시작
  | 'daemon_stopped'         // AI 데몬 중지
  | 'daemon_status_changed'  // 데몬 상태 변경
  | 'daemons_restarted'      // 데몬 재시작
  | 'task_cancelled'         // 태스크 취소
  | 'task_completed';        // 태스크 완료
```

### 4.4 사용 시점

| 상황 | 권장 | 이유 |
|------|------|------|
| AI 응답 스트리밍 | ✅ | 타이핑 효과, 즉각 피드백 |
| 채팅 이벤트 수신 | ✅ | 실시간 메시지 업데이트 |
| 긴 응답 (>1초) | ✅ | UX 개선 |
| Discussion 모드 | ❌ | WebSocket 권장 |
| 양방향 통신 | ❌ | WebSocket 사용 |

### 4.5 코드 예시 - EventSource (GET)

```typescript
// useSSEStream 훅 사용
import { useSSEStream } from '@/hooks/shared/useSSEStream';

const { connected, lastMessage, disconnect } = useSSEStream(
  `/api/chat/stream?workspace=${workspaceId}`,
  {
    onMessage: (data) => {
      console.log('New event:', data);
    },
    onError: (e) => {
      console.error('SSE error:', e);
    },
    eventType: 'message'  // 특정 이벤트만 수신
  }
);
```

### 4.6 코드 예시 - Fetch Stream (POST)

```typescript
// POST 방식 SSE 스트리밍
const response = await fetch('/api/chat/stream', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    message: '분석해줘',
    ai: 'gemini',
    workspace: 'default'
  })
});

const reader = response.body?.getReader();
const decoder = new TextDecoder();

while (true) {
  const { done, value } = await reader.read();
  if (done) break;

  const chunk = decoder.decode(value);
  // SSE 형식 파싱: data: {...}\n\n
  const lines = chunk.split('\n');
  for (const line of lines) {
    if (line.startsWith('data: ')) {
      const data = JSON.parse(line.slice(6));
      console.log('Chunk:', data);
    }
  }
}
```

### 4.7 SSE vs WebSocket 선택 기준

| 기준 | SSE | WebSocket |
|------|-----|-----------|
| 방향 | 서버→클라이언트 | 양방향 |
| 프로토콜 | HTTP | WS |
| 재연결 | 자동 (브라우저) | 수동 구현 |
| 바이너리 | 미지원 | 지원 |
| 사용 권장 | AI 응답, 알림 | Discussion, Consensus |

---

## 5. Polling (폴백 방식)

### 5.1 개요

WebSocket이 실패할 때 사용하는 폴백 방식입니다.

```
Dashboard → HTTP GET (반복) → NCO Gateway
              ↓ (500ms 간격)
         Status Update
```

### 5.2 Polling 설정

```typescript
interface PollingConfig {
  interval: 500,          // 기본 500ms
  maxWaitTime: 120000,    // 최대 2분
  backoff: 1.5,           // 실패 시 간격 증가
  maxInterval: 5000       // 최대 5초
}
```

### 5.3 사용 시점

| 상황 | 권장 | 이유 |
|------|------|------|
| WebSocket 불가능 | ✅ | 유일한 대안 |
| 방화벽 환경 | ✅ | HTTP만 허용될 때 |
| 정상 환경 | ❌ | WebSocket 사용 |

### 5.4 자동 폴백 로직

```typescript
// usePollingData 훅 사용
import { usePollingData } from '@/hooks/shared/usePollingData';

const { data, isPolling, error } = usePollingData({
  endpoint: '/api/tasks/' + taskId,
  interval: 500,
  enabled: !wsConnected,  // WebSocket 연결 안 되면 활성화
  stopCondition: (data) => data.status === 'completed'
});
```

---

## 6. AI 협업 모드별 통신 방식

### 6.1 모드별 권장 통신 방식

| 모드 | 주요 통신 | 보조 통신 | 설명 |
|------|----------|----------|------|
| **Individual** | HTTP REST | - | 단일 요청-응답 |
| **Parallel** | HTTP REST (병렬) | WebSocket (상태) | 여러 AI에 동시 요청 |
| **Discussion** | WebSocket | HTTP REST (초기화) | 턴 기반 실시간 대화 |
| **Consensus** | WebSocket | HTTP REST (투표 저장) | 실시간 투표 및 합의 |
| **Delegation** | HTTP REST | WebSocket (진행) | 라우터가 최적 AI 선택 |
| **Agent** | WebSocket | HTTP REST (태스크) | 자율 에이전트 모드 |

### 6.2 Individual 모드

```
User → HTTP POST → NCO Gateway → AI Worker → Response
```

```typescript
// 단일 AI에게 메시지 전송
await ncoClient.submitTask({
  ai: 'gemini',
  prompt: '분석해줘',
  metadata: { mode: 'individual' }
});
```

### 6.3 Parallel 모드

```
User → HTTP POST (×N) → [AI-1, AI-2, ..., AI-N]
              ↓ (병렬)
       WebSocket으로 각 AI 상태 모니터링
              ↓
       모든 응답 수집 → 종합 결과
```

```typescript
// 병렬 요청 - 여러 AI에게 동시 전송
const providers = ['gemini', 'codex', 'ollama'];
const tasks = await Promise.all(
  providers.map(ai => ncoClient.submitTask({
    ai,
    prompt: '분석해줘',
    metadata: { mode: 'parallel' }
  }))
);

// WebSocket으로 각 태스크 상태 모니터링
tasks.forEach(({ taskId }, i) => {
  ncoWebSocket.subscribeToTask(taskId, providers[i]);
});
```

### 6.4 Discussion 모드

```
Round 1: AI-1 → WebSocket → AI-2 (컨텍스트 전달) → AI-3
Round 2: AI-1 (반박) → AI-2 (보완) → AI-3 (종합)
Round 3: Final Summary
```

```typescript
// Discussion 이벤트 구독
ncoWebSocket.on('discussion:round_started', (event) => {
  console.log(`Round ${event.currentRound} started`);
});

ncoWebSocket.on('discussion:provider_completed', (event) => {
  console.log(`${event.ai}: ${event.responsePreview}`);
});
```

### 6.5 Consensus 모드

```
Phase 1: 각 AI가 제안 제출 (HTTP)
Phase 2: 투표 실시 (WebSocket 실시간)
Phase 3: 결과 집계 → 합의 도달
```

```typescript
// 투표 상태 실시간 모니터링
ncoWebSocket.on('consensus:vote_received', (event) => {
  console.log(`${event.ai} voted: ${event.vote}`);
});

ncoWebSocket.on('consensus:threshold_reached', (event) => {
  console.log(`Consensus reached: ${event.approvalRate}%`);
});
```

---

## 7. 상황별 통신 방식 선택 가이드

### 7.1 의사결정 트리

```
시작
 │
 ├─ 실시간 업데이트 필요?
 │   ├─ YES → WebSocket 사용
 │   │   ├─ AI 응답 스트리밍? → task_chunk 이벤트
 │   │   ├─ Discussion/Consensus? → discussion:* 이벤트
 │   │   └─ 진행 상태 모니터링? → task_progress 이벤트
 │   │
 │   └─ NO → HTTP REST API 사용
 │       ├─ 태스크 제출? → POST /api/tasks
 │       ├─ 상태 조회? → GET /api/tasks/:id
 │       └─ 설정 변경? → PUT /api/...
 │
 ├─ WebSocket 연결 실패?
 │   └─ YES → Polling으로 폴백
 │
 └─ 긴 응답 대기?
     └─ YES → Streaming 사용 (task_chunk)
```

### 7.2 성능 최적화 가이드

| 상황 | 비권장 | 권장 | 개선 효과 |
|------|--------|------|----------|
| 응답 대기 | Polling (500ms) | WebSocket | 지연 90% 감소 |
| 긴 응답 | 전체 대기 | Streaming | 체감 속도 5배 향상 |
| 다중 AI | 순차 요청 | 병렬 요청 | 시간 N배 단축 |
| 상태 감시 | Polling | WebSocket | 서버 부하 80% 감소 |

### 7.3 에러 처리 전략

```typescript
// 통신 방식별 에러 처리
const communicationStrategy = {
  primary: 'websocket',
  fallback: 'polling',

  onWebSocketError: async () => {
    // WebSocket 실패 시 Polling으로 전환
    return switchToPolling();
  },

  onRateLimit: async (ai: string, retryAfter: number) => {
    // Rate limit 시 fallback AI로 전환
    const fallbackAI = getFallbackProvider(ai);
    return retryWithProvider(fallbackAI);
  },

  onNetworkError: async () => {
    // 네트워크 에러 시 지수 백오프
    await exponentialBackoff();
    return retry();
  }
};
```

---

## 8. Rate Limit 처리와 통신 방식

### 8.1 Rate Limit 발생 시 통신 흐름

```
Request → Rate Limit 감지 → Fallback AI 선택 → 재요청
                ↓
         쿨다운 정보 저장 (Redis/SQLite)
                ↓
         Dashboard에 실시간 표시 (WebSocket)
```

### 8.2 프로바이더별 타임아웃

```yaml
timeouts:
  ollama: 60s       # 로컬 모델, 가장 빠름
  codex: 90s
  gemini: 120s
  copilot: 90s
  cursor-agent: 90s
  claude-code: 180s  # 가장 느림
  aider: 120s
```

### 8.3 Fallback 우선순위

```yaml
fallback_priority:
  gemini: [ollama, codex, aider]
  codex: [gemini, ollama, aider]
  ollama: [gemini, codex, aider]
  claude-code: [gemini, ollama, aider]
  copilot: [codex, gemini, aider]
  cursor-agent: [codex, ollama, aider]
  aider: [claude-code, gemini, codex]
```

---

## 9. 포트 및 URL 참조

### 9.1 필수 포트

```yaml
required_ports:
  nco_gateway: 6200      # ✅ HTTP REST API
  nco_websocket: 6201    # ✅ WebSocket
  dashboard: 6260        # ✅ Vite Dev Server
  n8n: 5678              # ✅ Workflow Engine
  redis: 6379            # ✅ Cache/Queue

forbidden_ports:
  ipc_redis: 8080        # ❌ FORBIDDEN - 사용 금지
```

### 9.2 환경 변수

```env
VITE_NCO_API_URL=http://localhost:6200
VITE_NCO_WS_URL=ws://localhost:6201
```

---

## 10. 참조 문서

| 문서 | 경로 |
|------|------|
| AI 협업 모드 규칙 | `.nco-rules/AI-COLLABORATION-MODES.md` |
| NCO 마스터 규칙 | `.nco-rules/MANDATORY-NCO-MASTER-RULES.md` |
| 오케스트레이션 최적화 | `.nco-rules/NCO-AI-ORCHESTRATION-OPTIMIZATION.md` |
| WebSocket 클라이언트 | `src/lib/nco-websocket.ts` |
| HTTP 클라이언트 | `src/lib/nco-client.ts` |
| SSE 타입 정의 | `src/types/sse-events.ts` |

---

## 변경 이력

| 날짜 | 버전 | 변경 내용 |
|------|------|----------|
| 2025-12-31 | 1.0.0 | 초기 문서 작성 |
