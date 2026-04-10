# NCO AI 협업 모드 규칙

이 문서는 NCO(Neural CLI Orchestrator)의 AI 협업 모드에 대한 상세 규칙을 정의합니다.

---

## 개요

NCO는 6개의 AI 프로바이더(Gemini, Codex, Ollama, Claude-Code, Copilot, Cursor-Agent)를 활용하여 다양한 협업 모드를 지원합니다.

| 모드 | 설명 | 사용 시점 |
|------|------|----------|
| **Individual** | 단일 AI와 1:1 대화 | 간단한 질문, 특정 AI 전문성 활용 |
| **Parallel** | 여러 AI에게 동시 질문 | 다양한 관점 수집, 비교 분석 |
| **Discussion** | AI들이 주제에 대해 토론 | 복잡한 문제 분석, 장단점 파악 |
| **Consensus** | AI들이 합의 도달 | 의사결정, 최적 방안 도출 |

---

## 1. Parallel (병렬) 모드 규칙

### 1.1 정의
여러 AI에게 동일한 질문을 동시에 전송하고, 각각의 응답을 수집합니다.

### 1.2 사용 규칙

```yaml
parallel_mode:
  min_providers: 2
  max_providers: 6
  timeout_per_ai:
    ollama: 60s      # 로컬 모델, 가장 빠름
    codex: 90s
    gemini: 120s
    copilot: 90s
    cursor-agent: 90s
    claude-code: 180s  # 가장 느림
  global_timeout: 180s

  supervisor:
    enabled: true
    role: "작업 분배 및 결과 종합"
    prevents: ["중복 작업", "충돌하는 응답"]
```

### 1.3 적용 시나리오

| 시나리오 | 권장 AI 조합 | 이유 |
|----------|-------------|------|
| 코드 리뷰 | gemini, codex, ollama | 다양한 관점의 코드 분석 |
| 아키텍처 설계 | gemini, claude-code | 깊이 있는 설계 논의 |
| 빠른 검증 | ollama, gemini | 신속한 응답 |
| 종합 분석 | 전체 | 모든 관점 수집 |

### 1.4 결과 처리

```typescript
interface ParallelResult {
  responses: {
    ai: string;
    response: string;
    latency: number;
    success: boolean;
    usedFallback: boolean;
  }[];
  summary?: string;        // Supervisor가 생성한 종합
  consensusPoints?: string[]; // 공통 의견
  divergentPoints?: string[]; // 상이한 의견
}
```

---

## 2. Discussion (토론) 모드 규칙

### 2.1 정의
AI들이 주제에 대해 차례로 의견을 제시하고, 다른 AI의 의견에 반응합니다.

### 2.2 토론 구조

```yaml
discussion_mode:
  min_participants: 2
  max_participants: 4
  rounds:
    min: 1
    max: 5
    default: 3

  turn_order: "round_robin"  # 순환 방식
  context_passing: true      # 이전 발언 컨텍스트 전달

  moderator:
    enabled: true
    role: "토론 진행 및 요약"
    tasks:
      - "각 라운드 시작 시 방향 제시"
      - "토론 종료 시 결론 도출"
      - "합의점과 이견 정리"
```

### 2.3 라운드 규칙

| 라운드 | 목적 | 예상 시간 |
|--------|------|----------|
| 1 | 초기 의견 제시 | 각 AI 2분 |
| 2 | 상호 반박/보완 | 각 AI 2분 |
| 3 | 최종 입장 정리 | 각 AI 1분 |

### 2.4 컨텍스트 전달 형식

```typescript
interface DiscussionContext {
  topic: string;
  currentRound: number;
  totalRounds: number;
  previousSpeakers: {
    ai: string;
    message: string;
    keyPoints: string[];
  }[];
  currentSpeaker: string;
  prompt: string;
}
```

### 2.5 토론 종료 조건

1. **정상 종료**: 모든 라운드 완료
2. **조기 합의**: 모든 AI가 동일 결론 도달
3. **시간 초과**: 전체 타임아웃 도달
4. **사용자 중단**: 수동 중지

---

## 3. Consensus (합의) 모드 규칙

### 3.1 정의
AI들이 제안을 하고, 투표를 통해 합의점에 도달합니다.

### 3.2 합의 프로세스

```yaml
consensus_mode:
  phases:
    1_proposal: "각 AI가 해결책 제안"
    2_voting: "모든 AI가 각 제안에 투표"
    3_refinement: "최다 득표 제안 수정"
    4_final_vote: "최종 합의 투표"

  voting:
    options: ["approve", "reject"]
    threshold:
      default: 60%
      min: 50%
      max: 100%
    requires_reason: true

  max_iterations: 3
```

### 3.3 투표 규칙

| 조건 | 결과 |
|------|------|
| 찬성 ≥ threshold | 합의 달성 |
| 찬성 < threshold | 수정 후 재투표 |
| 3회 반복 후 미달성 | 최다 득표안 채택 |

### 3.4 제안 형식

```typescript
interface Proposal {
  id: string;
  content: string;
  proposedBy: string;
  votes: {
    aiId: string;
    vote: 'approve' | 'reject';
    reason: string;
    confidence: number; // 0-100
  }[];
  approvalRate: number;
  status: 'pending' | 'approved' | 'rejected' | 'refined';
}
```

### 3.5 합의 임계값 가이드

| 결정 유형 | 권장 임계값 | 이유 |
|----------|------------|------|
| 아키텍처 결정 | 80% | 중요한 결정은 높은 합의 필요 |
| 코드 스타일 | 60% | 다수결로 충분 |
| 기술 선택 | 70% | 중간 수준의 합의 |
| 긴급 버그 수정 | 50% | 신속한 결정 필요 |

---

## 4. Rate Limit 처리 규칙

### 4.1 Rate Limit 감지

```yaml
rate_limit_detection:
  patterns:
    - "quota_exceeded"
    - "rate_limit"
    - "429"
    - "too many requests"
    - "resource_exhausted"
    - "rpm exceeded"

  cooldown_times:
    quota_exceeded: 600s   # 10분
    resource_exhausted: 60s # 1분
    429: 60s               # 1분
    default: 300s          # 5분
```

### 4.2 Fallback 규칙

```yaml
fallback_priority:
  gemini: [ollama, codex]
  codex: [gemini, ollama]
  ollama: [gemini, codex]
  claude-code: [gemini, ollama]
  copilot: [codex, gemini]
  cursor-agent: [codex, ollama]

fallback_behavior:
  max_attempts: 2
  notify_user: true
  log_event: true
```

### 4.3 협업 모드에서의 Rate Limit 처리

| 모드 | 처리 방식 |
|------|----------|
| Parallel | Rate limited AI 제외, 나머지 AI만 진행 |
| Discussion | Fallback AI로 교체 후 계속 |
| Consensus | Rate limited AI 투표 건너뜀 (정족수 조정) |

---

## 5. Collaboration 세션 관리

### 5.1 세션 생명주기

```
생성 → 활성 → (일시정지) → 완료/실패
```

### 5.2 세션 데이터 구조

```typescript
interface CollaborationSession {
  id: string;
  mode: 'parallel' | 'discussion' | 'consensus';
  participants: string[];
  status: 'active' | 'paused' | 'completed' | 'failed';
  startedAt: string;
  completedAt?: string;
  metadata: {
    taskCount: number;
    messageCount: number;
    progress: number;
    source: 'cli' | 'dashboard' | 'api';
  };
}
```

### 5.3 세션 완료 규칙

1. **자동 완료**: 모든 작업 완료 시
2. **수동 완료**: 사용자가 `/api/collaboration/sessions/:id/complete` 호출
3. **타임아웃**: 1시간 비활성 시 자동 완료
4. **오류 종료**: 복구 불가능한 오류 발생 시

---

## 6. API 엔드포인트 규칙

### 6.1 Chat API

```yaml
endpoints:
  individual:
    path: POST /api/chat/messages
    body: { message, ai, mode: "individual" }

  parallel:
    path: POST /api/chat/messages (multiple calls)
    body: { message, ai, mode: "parallel" }

  discussion:
    path: POST /api/chat/messages (sequential)
    body: { message, ai, mode: "discussion", context }

  consensus:
    path: POST /api/chat/messages
    body: { message, ai, mode: "consensus", proposal }
```

### 6.2 Collaboration API

```yaml
endpoints:
  sessions:
    list: GET /api/collaboration/sessions
    create: POST /api/collaboration/sessions
    get: GET /api/collaboration/sessions/:id
    complete: POST /api/collaboration/sessions/:id/complete
    delete: DELETE /api/collaboration/sessions/:id

  messages:
    list: GET /api/collaboration/messages/:from/:to
    send: POST /api/collaboration/message

  delegations:
    list: GET /api/collaboration/delegations
    create: POST /api/collaboration/delegation
    accept: POST /api/collaboration/delegation/:id/accept
    reject: POST /api/collaboration/delegation/:id/reject

  status:
    realtime: GET /api/collaboration/realtime-status
```

---

## 7. 모범 사례 (Best Practices)

### 7.1 모드 선택 가이드

```
단순 질문 → Individual
비교 분석 필요 → Parallel
복잡한 문제 → Discussion
의사결정 필요 → Consensus
```

### 7.2 AI 조합 가이드

| 작업 유형 | 권장 AI | 이유 |
|----------|---------|------|
| 코드 생성 | codex, gemini | 코드 전문성 |
| 아키텍처 | claude-code, gemini | 깊이 있는 분석 |
| 빠른 검증 | ollama, gemini | 속도 |
| 문서 작성 | gemini, claude-code | 자연어 능력 |

### 7.3 오류 처리

```yaml
error_handling:
  retry_on:
    - network_error
    - timeout
    - 5xx_errors

  fail_on:
    - rate_limit (after cooldown)
    - authentication_error
    - invalid_request

  always_log:
    - rate_limit_events
    - fallback_usage
    - session_failures
```

---

## 8. 슬래시 명령어

| 명령어 | 설명 |
|--------|------|
| `/nco-parallel` | 병렬 모드로 메시지 전송 |
| `/nco-discussion` | 토론 모드 시작 |
| `/nco-consensus` | 합의 모드 시작 |
| `/nco-broadcast` | 모든 AI에게 브로드캐스트 |
| `/nco-providers` | AI 프로바이더 상태 확인 |

---

## 변경 이력

| 날짜 | 버전 | 변경 내용 |
|------|------|----------|
| 2025-12-22 | 1.0.0 | 초기 규칙 정의 |
