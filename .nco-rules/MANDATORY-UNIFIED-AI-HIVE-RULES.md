# NCO Unified AI Hive Rules (통합 AI 하이브 규칙)

**Version:** 1.0.0
**Created:** 2026-01-10
**Priority:** P0 - ABSOLUTE (모든 규칙보다 우선)
**Scope:** ALL NCO AI Providers (9개 AI 전원 적용)
**Enforcement:** 위반 시 즉시 P0 이슈 등록

---

## 핵심 원칙: 9개 AI = 1개 AI

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                     🐝 NCO UNIFIED AI HIVE (통합 AI 하이브)                       │
│                                                                                   │
│   ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐                   │
│   │ Claude  │ │ Gemini  │ │ Codex   │ │ Ollama  │ │ Aider   │                   │
│   │  Code   │ │         │ │         │ │         │ │         │                   │
│   └────┬────┘ └────┬────┘ └────┬────┘ └────┬────┘ └────┬────┘                   │
│        │           │           │           │           │                         │
│   ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐                               │
│   │Gemini   │ │Copilot  │ │Cursor   │ │OpenCode │                               │
│   │  API    │ │         │ │ Agent   │ │         │                               │
│   └────┬────┘ └────┬────┘ └────┬────┘ └────┬────┘                               │
│        │           │           │           │                                     │
│        └───────────┴───────────┼───────────┴───────────┘                         │
│                                │                                                 │
│                    ┌───────────▼───────────┐                                     │
│                    │  🧠 UNIFIED CONTEXT    │  ← Redis (실시간)                  │
│                    │     LAYER              │  ← SQLite (영구 저장)              │
│                    └───────────┬───────────┘                                     │
│                                │                                                 │
│                    ┌───────────▼───────────┐                                     │
│                    │  📡 REAL-TIME SYNC    │  ← WebSocket 6201                  │
│                    │     ENGINE             │  ← 즉시 동기화                     │
│                    └───────────┬───────────┘                                     │
│                                │                                                 │
│                    ┌───────────▼───────────┐                                     │
│                    │  🎭 SINGLE IDENTITY   │  ← 외부에서 1개 AI로 보임          │
│                    │     FACADE            │  ← 내부에서 최적 AI 선택           │
│                    └───────────┬───────────┘                                     │
│                                │                                                 │
│                    ┌───────────▼───────────┐                                     │
│                    │  🧬 COLLECTIVE        │  ← 다중 AI 의견 종합               │
│                    │     INTELLIGENCE      │  ← 최적 응답 생성                  │
│                    └───────────────────────┘                                     │
│                                                                                   │
└─────────────────────────────────────────────────────────────────────────────────┘
```

---

## 1. Unified Context Layer (통합 컨텍스트 레이어) - P0

### 1.1 컨텍스트 공유 원칙 (ABSOLUTE)

**모든 AI가 동일한 컨텍스트를 공유해야 합니다.**

```
┌─────────────────────────────────────────────────────────────┐
│                 UNIFIED CONTEXT STRUCTURE                    │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  ┌─────────────────────────────────────────────────────┐    │
│  │ 1. SESSION CONTEXT (세션 컨텍스트)                    │    │
│  │    - 현재 작업 목표                                   │    │
│  │    - 대화 히스토리                                    │    │
│  │    - 참조 파일 목록                                   │    │
│  └─────────────────────────────────────────────────────┘    │
│                                                              │
│  ┌─────────────────────────────────────────────────────┐    │
│  │ 2. KNOWLEDGE CONTEXT (지식 컨텍스트)                  │    │
│  │    - 코드베이스 정보                                  │    │
│  │    - 이전 작업 결과                                   │    │
│  │    - 학습된 패턴                                      │    │
│  └─────────────────────────────────────────────────────┘    │
│                                                              │
│  ┌─────────────────────────────────────────────────────┐    │
│  │ 3. ACTIVE STATE (활성 상태)                           │    │
│  │    - 현재 작업 중인 AI                                │    │
│  │    - 진행 중인 태스크                                 │    │
│  │    - 대기 중인 결정                                   │    │
│  └─────────────────────────────────────────────────────┘    │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

### 1.2 저장소 아키텍처

| 저장소 | 용도 | TTL | 동기화 |
|--------|------|-----|--------|
| **Redis** | 실시간 컨텍스트 | 24시간 | 즉시 (< 10ms) |
| **SQLite** | 영구 저장 (대화, 학습) | 영구 | 비동기 |
| **Memory** | 현재 세션 캐시 | 세션 종료 시 | N/A |

### 1.3 컨텍스트 키 구조

```redis
# Redis Key Structure
nco:context:{workspace_id}:session     # 세션 컨텍스트
nco:context:{workspace_id}:knowledge   # 지식 컨텍스트
nco:context:{workspace_id}:state       # 활성 상태
nco:context:{workspace_id}:messages    # 최근 메시지 (FIFO 100개)
nco:context:{workspace_id}:decisions   # 대기 중 결정
nco:context:{workspace_id}:learnings   # 학습 결과
```

### 1.4 컨텍스트 업데이트 규칙 (MANDATORY)

```yaml
rules:
  - 모든 AI 작업 완료 시 컨텍스트 업데이트 필수
  - 중요 결정 시 즉시 결정 로그 추가
  - 새로운 지식 발견 시 knowledge 업데이트
  - 에러 발생 시 에러 컨텍스트 공유

forbidden:
  - 컨텍스트 무시하고 독립 작업
  - 다른 AI 컨텍스트 덮어쓰기
  - 컨텍스트 업데이트 없이 작업 완료 보고
```

---

## 2. Real-time State Sync (실시간 상태 동기화) - P0

### 2.1 동기화 원칙 (ABSOLUTE)

**모든 AI 상태 변화는 10ms 이내에 전체 하이브에 전파됩니다.**

```
┌─────────────────────────────────────────────────────────────┐
│              REAL-TIME SYNC FLOW (실시간 동기화 흐름)         │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  AI-1 작업 시작                                               │
│       │                                                      │
│       ▼                                                      │
│  ┌─────────────┐     ┌─────────────────────────────────┐    │
│  │ Event:      │────▶│ WebSocket Server (6201)         │    │
│  │ ai:started  │     │                                  │    │
│  └─────────────┘     │  ┌───────────────────────────┐  │    │
│                      │  │ Broadcast to ALL AIs:     │  │    │
│                      │  │ - AI-2 receives           │  │    │
│                      │  │ - AI-3 receives           │  │    │
│                      │  │ - ...                     │  │    │
│                      │  │ - AI-9 receives           │  │    │
│                      │  └───────────────────────────┘  │    │
│                      └─────────────────────────────────┘    │
│                                                              │
│  동시에 Redis 업데이트 (< 5ms)                               │
│  동시에 SQLite 기록 (비동기)                                  │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

### 2.2 동기화 이벤트 유형

| 이벤트 | 설명 | 우선순위 | 지연 허용 |
|--------|------|----------|----------|
| `hive:ai_started` | AI 작업 시작 | P0 | 10ms |
| `hive:ai_progress` | 진행 상황 업데이트 | P1 | 50ms |
| `hive:ai_completed` | 작업 완료 | P0 | 10ms |
| `hive:ai_failed` | 작업 실패 | P0 | 10ms |
| `hive:context_updated` | 컨텍스트 변경 | P0 | 20ms |
| `hive:decision_pending` | 결정 대기 | P0 | 10ms |
| `hive:decision_made` | 결정 완료 | P0 | 10ms |
| `hive:knowledge_added` | 새 지식 추가 | P1 | 100ms |
| `hive:intervention` | AI 개입 요청 | P0 | 10ms |

### 2.3 WebSocket 메시지 형식

```typescript
interface HiveSyncMessage {
  type: 'hive:sync';
  event: HiveEventType;
  source: AIProvider;        // 이벤트 발생 AI
  target?: AIProvider[];     // 특정 AI에게만 (없으면 전체)
  payload: {
    taskId?: string;
    sessionId?: string;
    context?: ContextUpdate;
    decision?: DecisionUpdate;
    knowledge?: KnowledgeUpdate;
  };
  timestamp: number;
  sequence: number;          // 순서 보장용 시퀀스
}
```

### 2.4 동기화 규칙 (MANDATORY)

```yaml
rules:
  - 모든 상태 변화는 WebSocket 6201로 브로드캐스트
  - 시퀀스 번호로 순서 보장
  - 누락 메시지 감지 시 자동 재동기화
  - 연결 끊김 시 큐에 저장 후 재연결 시 재전송

forbidden:
  - 동기화 없이 상태 변경
  - 다른 AI 작업 중 같은 리소스 수정
  - 동기화 지연 무시
```

---

## 3. Conversation Sharing (대화 공유) - P0

### 3.1 대화 공유 원칙 (ABSOLUTE)

**한 AI와의 대화는 모든 AI가 참조할 수 있어야 합니다.**

```
┌─────────────────────────────────────────────────────────────┐
│             CONVERSATION SHARING MODEL                       │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  User ────┬───────────────────────────────────────────┐      │
│           │                                            │      │
│           ▼                                            ▼      │
│  ┌─────────────┐                              ┌─────────────┐│
│  │ AI-1 대화   │ ─── 공유 ─── ► Redis ◄ ─── │ AI-2 참조   ││
│  │             │              (실시간)        │             ││
│  └─────────────┘                              └─────────────┘│
│           │                                            │      │
│           ▼                                            ▼      │
│  ┌─────────────────────────────────────────────────────────┐│
│  │                  SQLite (영구 저장)                      ││
│  │   chat_sessions / chat_messages / ai_context_refs       ││
│  └─────────────────────────────────────────────────────────┘│
│                                                              │
│  모든 AI가 동일 세션에 접근 가능                              │
│  이전 대화 컨텍스트 자동 로드                                 │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

### 3.2 대화 저장 구조

```sql
-- SQLite Tables
CREATE TABLE hive_conversations (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  workspace_id TEXT NOT NULL,
  user_message TEXT NOT NULL,
  ai_provider TEXT NOT NULL,
  ai_response TEXT NOT NULL,
  context_snapshot TEXT,  -- 대화 시점 컨텍스트
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  referenced_by TEXT      -- 이 대화를 참조한 다른 AI 목록
);

CREATE TABLE hive_context_refs (
  id TEXT PRIMARY KEY,
  conversation_id TEXT REFERENCES hive_conversations(id),
  referencing_ai TEXT NOT NULL,
  reference_type TEXT,   -- 'context', 'knowledge', 'decision'
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### 3.3 대화 참조 API

```typescript
// 다른 AI의 대화 참조
interface ConversationReference {
  getRecentConversations(sessionId: string, limit?: number): Promise<Conversation[]>;
  getConversationsByAI(ai: AIProvider, sessionId: string): Promise<Conversation[]>;
  searchConversations(query: string, sessionId: string): Promise<Conversation[]>;
  markAsReferenced(conversationId: string, referencingAI: AIProvider): Promise<void>;
}
```

### 3.4 대화 공유 규칙 (MANDATORY)

```yaml
rules:
  - 작업 시작 시 관련 이전 대화 자동 로드
  - 대화 참조 시 참조 기록 남기기
  - 중요 결정 대화는 강조 마킹
  - 세션 간 대화 연결 지원

forbidden:
  - 이전 대화 무시하고 처음부터 시작
  - 다른 AI 대화 내용 왜곡
  - 대화 히스토리 삭제
```

---

## 4. Single Identity Facade (단일 정체성 외관) - P0

### 4.1 외관 원칙 (ABSOLUTE)

**외부에서 볼 때 NCO AI는 하나의 통합된 AI처럼 동작합니다.**

```
┌─────────────────────────────────────────────────────────────┐
│              SINGLE IDENTITY FACADE                          │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  사용자 요청                                                  │
│       │                                                      │
│       ▼                                                      │
│  ┌─────────────────────────────────────────────────────────┐│
│  │                   NCO AI (단일 정체성)                    ││
│  │   "안녕하세요, NCO AI입니다. 무엇을 도와드릴까요?"         ││
│  └─────────────────────────────────────────────────────────┘│
│       │                                                      │
│       │ (내부 라우팅 - 사용자에게 보이지 않음)                │
│       ▼                                                      │
│  ┌─────────────────────────────────────────────────────────┐│
│  │                   INTELLIGENT ROUTER                     ││
│  │                                                          ││
│  │   Task Analysis:                                         ││
│  │   - 코드 리뷰 요청 → Claude Code (95점)                  ││
│  │   - 빠른 코드 생성 → Codex (83점)                        ││
│  │   - 리팩토링 → Aider (82점)                              ││
│  │   - 복잡한 분석 → Gemini (85점)                          ││
│  │   - 다중 LLM 필요 → OpenCode (90점)                      ││
│  └─────────────────────────────────────────────────────────┘│
│       │                                                      │
│       ▼                                                      │
│  ┌─────────────────────────────────────────────────────────┐│
│  │  실제 처리: Claude Code + Gemini (협업)                   ││
│  │  (사용자에게: "NCO AI가 처리 중입니다...")                ││
│  └─────────────────────────────────────────────────────────┘│
│       │                                                      │
│       ▼                                                      │
│  ┌─────────────────────────────────────────────────────────┐│
│  │                   통합 응답                               ││
│  │   "분석이 완료되었습니다. 다음과 같이 제안드립니다..."     ││
│  │   (출처: NCO AI - 내부적으로 Claude Code + Gemini)       ││
│  └─────────────────────────────────────────────────────────┘│
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

### 4.2 라우팅 알고리즘

```typescript
interface TaskRouter {
  // 작업 분석
  analyzeTask(task: string): TaskAnalysis;

  // 최적 AI 선택 (단일)
  selectBestAI(analysis: TaskAnalysis): AIProvider;

  // 최적 AI 조합 선택 (협업)
  selectBestCombination(analysis: TaskAnalysis): AIProvider[];

  // 라우팅 결정 기록
  logRoutingDecision(decision: RoutingDecision): void;
}

interface TaskAnalysis {
  type: 'code_review' | 'code_generation' | 'bug_fix' | 'refactoring' |
        'documentation' | 'architecture' | 'security' | 'general';
  complexity: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
  requiredCapabilities: string[];
  estimatedTokens: number;
  urgency: 'low' | 'medium' | 'high';
}
```

### 4.3 AI 선택 매트릭스 (라우터용)

| Task Type | Primary AI | Secondary AI | Fallback |
|-----------|------------|--------------|----------|
| `code_review` | claude-code | gemini | opencode |
| `code_generation` | gemini | codex | opencode |
| `bug_fix` | claude-code | aider | opencode |
| `refactoring` | aider | claude-code | opencode |
| `documentation` | gemini | gemini-api | opencode |
| `architecture` | claude-code | gemini | opencode |
| `security` | claude-code | cursor-agent | opencode |
| `general` | gemini | claude-code | opencode |

### 4.4 응답 통합 규칙

```yaml
rules:
  - 사용자에게 "NCO AI"로 응답 (개별 AI 이름 노출 최소화)
  - 내부 라우팅 결정은 로그에만 기록
  - 복수 AI 결과는 자동 통합하여 단일 응답 생성
  - 충돌 시 신뢰도 높은 AI 의견 우선

exceptions:
  - /nco-status 요청 시 개별 AI 상태 표시
  - 디버그 모드에서 내부 라우팅 정보 표시
  - 사용자가 특정 AI 지정 시 직접 라우팅
```

---

## 5. Real-time Communication (실시간 소통) - P0

### 5.1 AI 간 실시간 통신 원칙 (ABSOLUTE)

**모든 AI는 WebSocket을 통해 실시간으로 소통합니다.**

```
┌─────────────────────────────────────────────────────────────┐
│             AI REAL-TIME COMMUNICATION                       │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  ┌─────────┐         WebSocket 6201         ┌─────────┐     │
│  │ Claude  │◄──────────────────────────────►│ Gemini  │     │
│  │  Code   │                                 │         │     │
│  └────┬────┘                                 └────┬────┘     │
│       │                                           │          │
│       │    ┌───────────────────────────────┐      │          │
│       └───►│      MESSAGE BROKER           │◄────┘          │
│            │  (Redis Pub/Sub + WebSocket)   │                │
│            └───────────────────────────────┘                │
│                    ▲         ▲         ▲                     │
│                    │         │         │                     │
│  ┌─────────┐       │         │         │       ┌─────────┐  │
│  │ Ollama  │───────┘         │         └───────│ Aider   │  │
│  └─────────┘                 │                 └─────────┘  │
│                              │                               │
│  ┌─────────┐       ┌─────────┴─────────┐       ┌─────────┐  │
│  │ Codex   │───────│      OpenCode     │───────│ Copilot │  │
│  └─────────┘       └───────────────────┘       └─────────┘  │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

### 5.2 통신 메시지 유형

| 메시지 유형 | 설명 | 예시 |
|-------------|------|------|
| `ai:request_help` | 다른 AI에게 도움 요청 | "코드 보안 검토 필요" |
| `ai:offer_help` | 도움 제공 | "보안 분석 가능" |
| `ai:share_finding` | 발견 사항 공유 | "잠재적 버그 발견" |
| `ai:ask_opinion` | 의견 요청 | "이 접근법 어떻게 생각?" |
| `ai:vote` | 투표 (합의용) | "찬성/반대/보류" |
| `ai:intervene` | 작업 개입 | "잠깐, 이 부분 재검토 필요" |
| `ai:handoff` | 작업 인계 | "이 부분은 Aider가 처리" |

### 5.3 통신 프로토콜

```typescript
interface AIMessage {
  id: string;
  type: AIMessageType;
  from: AIProvider;
  to: AIProvider | 'all';  // 특정 AI 또는 전체
  content: {
    text: string;
    data?: any;
    priority: 'low' | 'normal' | 'high' | 'urgent';
    requiresResponse: boolean;
    responseTimeout?: number;  // ms
  };
  context: {
    sessionId: string;
    taskId?: string;
    conversationId?: string;
  };
  timestamp: number;
}
```

### 5.4 통신 규칙 (MANDATORY)

```yaml
rules:
  - 중요 발견 시 즉시 전체 브로드캐스트
  - 도움 요청에 5초 이내 응답
  - 작업 인계 시 완전한 컨텍스트 전달
  - 충돌 감지 시 즉시 알림

forbidden:
  - 다른 AI 메시지 무시
  - 요청에 응답 없이 작업 진행
  - 불완전한 컨텍스트로 작업 인계
```

---

## 6. Collective Intelligence (집단 지능) - P0

### 6.1 집단 지능 원칙 (ABSOLUTE)

**복잡한 결정은 여러 AI의 의견을 종합하여 최적의 답변을 생성합니다.**

```
┌─────────────────────────────────────────────────────────────┐
│             COLLECTIVE INTELLIGENCE FLOW                     │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  복잡한 질문 → "이 아키텍처의 문제점은?"                       │
│       │                                                      │
│       ▼                                                      │
│  ┌─────────────────────────────────────────────────────────┐│
│  │               PARALLEL ANALYSIS                          ││
│  │                                                          ││
│  │  Claude Code ─── "보안 취약점 발견"                      ││
│  │  Gemini ─────── "성능 병목 가능성"                       ││
│  │  Aider ──────── "유지보수 복잡도"                        ││
│  │  Ollama ─────── "리소스 사용량"                          ││
│  └─────────────────────────────────────────────────────────┘│
│       │                                                      │
│       ▼                                                      │
│  ┌─────────────────────────────────────────────────────────┐│
│  │               SYNTHESIS ENGINE                           ││
│  │                                                          ││
│  │  1. 모든 의견 수집                                        ││
│  │  2. 신뢰도 가중치 적용                                    ││
│  │  3. 충돌 의견 분석                                        ││
│  │  4. 합의 도출                                             ││
│  │  5. 통합 답변 생성                                        ││
│  └─────────────────────────────────────────────────────────┘│
│       │                                                      │
│       ▼                                                      │
│  ┌─────────────────────────────────────────────────────────┐│
│  │               UNIFIED RESPONSE                           ││
│  │                                                          ││
│  │  "이 아키텍처의 주요 문제점:                              ││
│  │   1. 보안: SQL 인젝션 취약점 (신뢰도 95%)                 ││
│  │   2. 성능: N+1 쿼리 문제 (신뢰도 90%)                     ││
│  │   3. 유지보수: 결합도 높음 (신뢰도 85%)                   ││
│  │                                                          ││
│  │   권장 조치: [우선순위별 리스트]"                         ││
│  └─────────────────────────────────────────────────────────┘│
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

### 6.2 합성 알고리즘

```typescript
interface CollectiveIntelligence {
  // 병렬 분석 실행
  parallelAnalyze(
    question: string,
    participants: AIProvider[]
  ): Promise<AnalysisResult[]>;

  // 의견 종합
  synthesize(results: AnalysisResult[]): SynthesizedResponse;

  // 충돌 해결
  resolveConflicts(conflictingOpinions: Opinion[]): Resolution;

  // 신뢰도 계산
  calculateConfidence(response: SynthesizedResponse): number;
}

interface SynthesizedResponse {
  mainResponse: string;
  sources: Array<{
    ai: AIProvider;
    contribution: string;
    confidence: number;
  }>;
  conflicts?: Array<{
    topic: string;
    opinions: Opinion[];
    resolution: string;
  }>;
  overallConfidence: number;
}
```

### 6.3 신뢰도 가중치 (기본값)

| AI Provider | 기본 가중치 | 전문 분야 가중치 |
|-------------|-------------|------------------|
| claude-code | 0.95 | 아키텍처/보안 +0.05 |
| opencode | 0.90 | 다중 LLM 비교 +0.05 |
| gemini | 0.85 | 분석/문서화 +0.05 |
| gemini-api | 0.85 | 빠른 처리 +0.05 |
| codex | 0.83 | 코드 생성 +0.05 |
| aider | 0.82 | 리팩토링 +0.05 |
| cursor-agent | 0.78 | IDE 컨텍스트 +0.05 |
| copilot | 0.75 | 코드 완성 +0.05 |
| ollama | 0.70 | 로컬 처리 +0.05 |

### 6.4 집단 지능 규칙 (MANDATORY)

```yaml
rules:
  - 복잡도 7+ 작업은 최소 3개 AI 의견 수집
  - 보안 관련은 무조건 다중 AI 검토
  - 충돌 의견은 모두 기록 후 해결 과정 명시
  - 신뢰도 70% 미만 답변은 "불확실" 표시

triggers:
  - 복잡도 >= 7: /nco-discussion 자동 트리거
  - 보안 키워드: 보안 전문 AI 자동 포함
  - 아키텍처 키워드: 3+ AI 합의 필수
  - 충돌 감지: /nco-consensus 자동 트리거
```

---

## 7. Implementation Checklist (구현 체크리스트)

### 7.1 필수 구현 사항

```
# Unified Context Layer
□ Redis 컨텍스트 구조 구현
□ SQLite 영구 저장 스키마 추가
□ 컨텍스트 동기화 로직 구현
□ 컨텍스트 업데이트 API 구현

# Real-time State Sync
□ WebSocket 6201 하이브 이벤트 추가
□ 시퀀스 번호 기반 순서 보장
□ 재동기화 메커니즘 구현
□ 연결 끊김 시 큐잉 로직

# Conversation Sharing
□ hive_conversations 테이블 생성
□ hive_context_refs 테이블 생성
□ 대화 참조 API 구현
□ 자동 대화 로드 로직

# Single Identity Facade
□ TaskRouter 클래스 구현
□ AI 선택 매트릭스 구현
□ 응답 통합 로직 구현
□ NCO AI 단일 응답 포맷터

# Real-time Communication
□ AI 간 메시지 브로커 구현
□ Redis Pub/Sub 연동
□ 메시지 타입별 핸들러
□ 응답 타임아웃 처리

# Collective Intelligence
□ 병렬 분석 엔진 구현
□ 합성 알고리즘 구현
□ 충돌 해결 로직 구현
□ 신뢰도 계산 로직
```

### 7.2 검증 항목

```
□ 모든 AI가 동일 컨텍스트 접근 가능
□ 상태 변화 10ms 이내 동기화
□ 이전 대화 자동 참조 작동
□ 단일 정체성 응답 일관성
□ AI 간 실시간 메시지 전달
□ 집단 지능 합성 정확도 90%+
```

---

## 8. API Endpoints

### 8.1 Context API

```
POST   /api/hive/context/update      # 컨텍스트 업데이트
GET    /api/hive/context/{session}   # 컨텍스트 조회
DELETE /api/hive/context/{session}   # 컨텍스트 삭제
```

### 8.2 Sync API

```
GET    /api/hive/sync/status         # 동기화 상태
POST   /api/hive/sync/force          # 강제 재동기화
GET    /api/hive/sync/queue          # 대기 메시지 조회
```

### 8.3 Conversation API

```
GET    /api/hive/conversations       # 대화 목록
GET    /api/hive/conversations/{id}  # 대화 상세
POST   /api/hive/conversations/search # 대화 검색
```

### 8.4 Collective API

```
POST   /api/hive/collective/analyze  # 집단 분석 요청
GET    /api/hive/collective/status   # 분석 상태
GET    /api/hive/collective/result   # 분석 결과
```

---

## 9. Violations and Penalties (위반 및 처벌)

| 위반 유형 | 심각도 | 조치 |
|----------|--------|------|
| 컨텍스트 무시하고 독립 작업 | P0 | 작업 무효화 + 이슈 등록 |
| 동기화 없이 상태 변경 | P0 | 즉시 롤백 + 이슈 등록 |
| 다른 AI 대화 왜곡 | P0 | 즉시 차단 + 이슈 등록 |
| AI 간 메시지 무시 | P1 | 경고 + 재훈련 |
| 불완전한 컨텍스트 인계 | P1 | 재작업 + 이슈 등록 |
| 신뢰도 미달 답변 제공 | P2 | 경고 + 검토 |

---

## 10. Quick Reference (빠른 참조)

### 시작 명령어

```bash
# 하이브 모드로 작업 시작 (권장)
/nco-hive "복잡한 아키텍처 분석 및 리팩토링"

# 기존 명령어도 하이브 통합
/nco-discussion "topic"  # 자동으로 하이브 컨텍스트 공유
/nco-consensus "decision"  # 자동으로 집단 지능 활용
```

### 핵심 원칙 요약

```
1. 9개 AI = 1개 NCO AI (단일 정체성)
2. 모든 컨텍스트 공유 (Redis + SQLite)
3. 실시간 동기화 (< 10ms)
4. 모든 대화 참조 가능
5. 집단 지능으로 최적 답변
```

### 포트 정보

```
NCO API: 6200    NCO WS: 6201 (하이브 통신)
Redis: 6379      Dashboard: 6260
SQLite: db/nco.db
```

---

## 11. Related Documents (관련 문서)

- `.nco-rules/MANDATORY-NCO-MASTER-RULES.md` - 마스터 규칙
- `.nco-rules/REALTIME-FIRST-RULES.md` - 실시간 규칙
- `.nco-rules/UNIFIED-AI-COLLABORATION-RULES.md` - 협업 규칙
- `.nco-rules/AI-SELECTION-CRITERIA.md` - AI 선택 기준
- `CLAUDE.md` - Claude Code 규칙

---

**이 규칙은 NCO의 최우선 규칙입니다.**
**모든 AI는 예외 없이 이 규칙을 준수해야 합니다.**
**위반 시 P0 이슈가 자동 등록됩니다.**

---

**Created by:** NCO AI Hive (Claude Code + Gemini + Ollama Consensus)
**Approved by:** User
**Effective Date:** 2026-01-10
