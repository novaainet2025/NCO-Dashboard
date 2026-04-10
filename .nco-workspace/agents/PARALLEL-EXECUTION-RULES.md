# 병렬 작업 실행 규칙

**문서 버전:** 1.0.0
**생성일:** 2025-11-26
**프로젝트:** Antigravity-NCO

---

## 1. 개요

본 문서는 10개 에이전트의 **병렬 실행 규칙**, **협업 프로토콜**, **충돌 해결 방안**을 정의합니다.

---

## 2. 병렬 실행 그룹

### 2.1 그룹 정의

```
┌─────────────────────────────────────────────────────────────────────┐
│                      PARALLEL EXECUTION FLOW                         │
├─────────────────────────────────────────────────────────────────────┤
│                                                                       │
│  ┌─────────────────── GROUP A (Phase 1) ───────────────────┐        │
│  │                                                          │        │
│  │  [AG-08]          [AG-01]          [AG-03]              │        │
│  │  UI/UX Builder    Monaco Arch     Terminal Pilot        │        │
│  │       │               │               │                 │        │
│  │       └───────────────┴───────────────┘                 │        │
│  │                   PARALLEL                              │        │
│  └──────────────────────┬───────────────────────────────────┘        │
│                         │ CHECKPOINT                                 │
│                         ▼                                            │
│  ┌─────────────────── GROUP B (Phase 1-2) ─────────────────┐        │
│  │                                                          │        │
│  │  [AG-02]                    [AG-07]                     │        │
│  │  FileSystem Guardian        Safety Warden               │        │
│  │       │                          │                      │        │
│  │       └──────────────────────────┘                      │        │
│  │                   PARALLEL                              │        │
│  └──────────────────────┬───────────────────────────────────┘        │
│                         │ CHECKPOINT                                 │
│                         ▼                                            │
│  ┌─────────────────── GROUP C (Phase 2-4) ─────────────────┐        │
│  │                                                          │        │
│  │  [AG-04]     →     [AG-05]     →     [AG-06]           │        │
│  │  AI Connector      RAG Engineer      Composer Orch      │        │
│  │                                                          │        │
│  │                   SEQUENTIAL                            │        │
│  └──────────────────────┬───────────────────────────────────┘        │
│                         │ CHECKPOINT                                 │
│                         ▼                                            │
│  ┌─────────────────── GROUP D (모든 Phase) ────────────────┐        │
│  │                                                          │        │
│  │  [AG-09]     →     [AG-10]                              │        │
│  │  Integration       DevOps                                │        │
│  │  Tester            Engineer                              │        │
│  │                                                          │        │
│  │                   SEQUENTIAL                            │        │
│  └──────────────────────────────────────────────────────────┘        │
│                                                                       │
└─────────────────────────────────────────────────────────────────────┘
```

### 2.2 병렬 가능 조합

| 조합 | 에이전트 | 조건 |
|------|----------|------|
| **A-1** | AG-08 + AG-01 + AG-03 | 독립적인 UI 영역 작업 |
| **B-1** | AG-02 + AG-07 | 파일 시스템 영역 분리 |
| **C-1** | AG-04 + AG-05 | RAG가 AI Client에 의존하지 않는 경우 |
| **D-1** | AG-09 (테스트) | 모든 기능 완료 후 |

### 2.3 절대 병렬 불가 조합

| 조합 | 이유 |
|------|------|
| AG-02 + AG-06 | Composer가 FileSystem Guardian에 직접 의존 |
| AG-04 + AG-06 | Composer가 AI Client에 의존 |
| AG-05 + AG-04 | RAG 결과를 AI Client가 사용 |
| AG-09 + 모든 에이전트 | 테스트는 기능 완료 후 |

---

## 3. 파일 락 시스템

### 3.1 락 유형

| 유형 | 설명 | 사용 상황 |
|------|------|----------|
| **READ_LOCK** | 읽기 전용 락 | 파일 분석, 참조 |
| **WRITE_LOCK** | 쓰기 락 | 파일 생성/수정 |
| **EXCLUSIVE_LOCK** | 배타적 락 | 디렉토리 구조 변경 |

### 3.2 락 프로토콜

```typescript
interface FileLock {
  path: string;
  agentId: string;
  lockType: 'READ' | 'WRITE' | 'EXCLUSIVE';
  acquiredAt: number;
  expiresAt: number;  // 최대 5분
  taskId: string;
}

// 락 획득 요청
async function acquireLock(path: string, agentId: string, lockType: LockType): Promise<boolean> {
  // 1. 기존 락 확인
  // 2. 충돌 검사
  // 3. 락 획득 또는 대기열 등록
}

// 락 해제
async function releaseLock(path: string, agentId: string): Promise<void> {
  // 락 해제 및 대기 에이전트 알림
}
```

### 3.3 충돌 해결

```
충돌 발생 시:

1. 우선순위 비교
   P0 > P1 > P2 > P3

2. 동일 우선순위인 경우
   - 먼저 요청한 에이전트 우선
   - 대기열 등록 (최대 30초)

3. 타임아웃 시
   - 상위 에이전트에 에스컬레이션
   - 수동 해결 요청
```

---

## 4. 통신 프로토콜

### 4.1 메시지 형식

```typescript
interface AgentMessage {
  id: string;
  from: AgentId;
  to: AgentId | 'BROADCAST';
  type: 'REQUEST' | 'RESPONSE' | 'EVENT' | 'ERROR';
  payload: {
    action: string;
    data: any;
    timestamp: number;
  };
  correlationId?: string;  // 요청-응답 매칭
}
```

### 4.2 이벤트 유형

| 이벤트 | 발신자 | 수신자 | 설명 |
|--------|--------|--------|------|
| `TASK_STARTED` | 모든 에이전트 | BROADCAST | 작업 시작 알림 |
| `TASK_COMPLETED` | 모든 에이전트 | 의존 에이전트 | 작업 완료 알림 |
| `TASK_FAILED` | 모든 에이전트 | BROADCAST | 작업 실패 알림 |
| `FILE_CREATED` | AG-02, AG-06 | BROADCAST | 파일 생성 알림 |
| `FILE_MODIFIED` | AG-01, AG-02 | BROADCAST | 파일 수정 알림 |
| `DEPENDENCY_READY` | 선행 에이전트 | 후행 에이전트 | 의존성 충족 알림 |
| `LOCK_REQUESTED` | 모든 에이전트 | Lock Manager | 락 요청 |
| `LOCK_RELEASED` | 모든 에이전트 | Lock Manager | 락 해제 |

### 4.3 통신 예시

**작업 완료 알림:**
```json
{
  "id": "msg-001",
  "from": "AG-08",
  "to": "BROADCAST",
  "type": "EVENT",
  "payload": {
    "action": "TASK_COMPLETED",
    "data": {
      "taskId": "TASK-P1-001",
      "outputs": ["src/components/layout/IDELayout.tsx"],
      "testResults": {
        "passed": 10,
        "failed": 0
      }
    },
    "timestamp": 1732626000000
  }
}
```

**의존성 요청:**
```json
{
  "id": "msg-002",
  "from": "AG-04",
  "to": "AG-02",
  "type": "REQUEST",
  "payload": {
    "action": "CHECK_DEPENDENCY",
    "data": {
      "requiredTask": "TASK-P1-005",
      "requiredOutput": "src/lib/security/path-validator.ts"
    },
    "timestamp": 1732626100000
  },
  "correlationId": "dep-check-001"
}
```

---

## 5. 체크포인트 시스템

### 5.1 체크포인트 유형

| 유형 | 트리거 | 동작 |
|------|--------|------|
| **TASK_CHECKPOINT** | 개별 태스크 완료 | 테스트 실행, 결과 기록 |
| **PHASE_CHECKPOINT** | Phase 완료 | 스냅샷 생성, 전체 테스트 |
| **MILESTONE_CHECKPOINT** | 주요 마일스톤 | 배포 준비 상태 검증 |

### 5.2 체크포인트 프로세스

```
┌─────────────────────────────────────────────────────────────┐
│                  CHECKPOINT PROCESS                          │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  1. 모든 활성 에이전트 작업 완료 대기                          │
│     └─ 타임아웃: 10분                                        │
│                                                              │
│  2. 파일 락 모두 해제 확인                                    │
│     └─ 강제 해제 옵션                                        │
│                                                              │
│  3. 스냅샷 생성                                               │
│     └─ .nco-workspace/snapshots/                             │
│                                                              │
│  4. 단위 테스트 실행                                          │
│     └─ npm run test:unit                                     │
│                                                              │
│  5. 통합 테스트 실행                                          │
│     └─ npm run test:integration                              │
│                                                              │
│  6. 결과 검증                                                 │
│     ├─ 통과 → 다음 Phase 진행                                │
│     └─ 실패 → 롤백 또는 수동 수정                             │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

### 5.3 체크포인트 명령

```bash
# 수동 체크포인트 생성
npm run checkpoint:create --name="phase-1-complete"

# 체크포인트 목록 조회
npm run checkpoint:list

# 특정 체크포인트로 롤백
npm run checkpoint:rollback --name="phase-1-complete"

# 체크포인트 비교
npm run checkpoint:diff --from="cp-1" --to="cp-2"
```

---

## 6. 에러 처리

### 6.1 에러 유형

| 에러 | 심각도 | 처리 |
|------|--------|------|
| `LOCK_TIMEOUT` | WARNING | 재시도 3회 후 에스컬레이션 |
| `DEPENDENCY_FAILED` | ERROR | 의존 에이전트에 알림, 대기 |
| `TEST_FAILED` | CRITICAL | 롤백 제안, 수동 검토 |
| `BUILD_FAILED` | CRITICAL | 즉시 중단, 롤백 |
| `OUT_OF_MEMORY` | CRITICAL | P3+ 작업 중지, GC |

### 6.2 에러 복구 프로세스

```typescript
async function handleAgentError(error: AgentError): Promise<void> {
  switch (error.severity) {
    case 'WARNING':
      // 로그 기록 후 계속
      await logError(error);
      break;

    case 'ERROR':
      // 해당 에이전트 작업 일시 중지
      await pauseAgent(error.agentId);
      await notifyDependents(error.agentId, error);
      break;

    case 'CRITICAL':
      // 전체 중지, 롤백 제안
      await pauseAllAgents();
      await createEmergencySnapshot();
      await requestManualReview(error);
      break;
  }
}
```

---

## 7. 리소스 할당

### 7.1 에이전트별 리소스 제한

| 에이전트 | 메모리 | CPU | 동시 작업 |
|----------|--------|-----|-----------|
| AG-01 (Monaco) | 512MB | 1 core | 1 |
| AG-02 (FileSystem) | 256MB | 0.5 core | 3 |
| AG-03 (Terminal) | 512MB | 1 core | 2 |
| AG-04 (AI Client) | 1GB | 2 cores | 2 |
| AG-05 (RAG) | 2GB | 2 cores | 1 |
| AG-06 (Composer) | 1GB | 2 cores | 1 |
| AG-07 (Safety) | 256MB | 0.5 core | 5 |
| AG-08 (UI) | 512MB | 1 core | 3 |
| AG-09 (Tester) | 1GB | 2 cores | 1 |
| AG-10 (DevOps) | 512MB | 1 core | 1 |

### 7.2 리소스 모니터링

```bash
# 에이전트 리소스 사용량
npm run agent:resources

# 전체 시스템 상태
npm run system:status

# 리소스 제한 조정
npm run agent:limit --agent=AG-05 --memory=3GB
```

---

## 8. 작업 스케줄링

### 8.1 스케줄링 알고리즘

```
Priority Score = Base Priority + Dependency Factor + Wait Time Bonus

Base Priority:
  P0 = 100
  P1 = 75
  P2 = 50
  P3 = 25

Dependency Factor:
  모든 의존성 충족 = +20
  일부 충족 = +10
  미충족 = 0

Wait Time Bonus:
  대기 1분당 +1 (최대 +20)
```

### 8.2 스케줄링 예시

```
Queue Status:
┌──────────────┬──────────┬──────────┬───────────┬───────┐
│ Task         │ Agent    │ Priority │ Dep.Ready │ Score │
├──────────────┼──────────┼──────────┼───────────┼───────┤
│ TASK-P2-003  │ AG-04    │ P0 (100) │ YES (+20) │ 120   │ ← 다음 실행
│ TASK-P2-001  │ AG-01    │ P0 (100) │ YES (+20) │ 120   │
│ TASK-P3-001  │ AG-05    │ P1 (75)  │ NO (0)    │ 75    │
│ TASK-P3-002  │ AG-05    │ P1 (75)  │ NO (0)    │ 75    │
└──────────────┴──────────┴──────────┴───────────┴───────┘
```

---

## 9. 협업 시나리오

### 9.1 시나리오: Inline Edit 구현

```
1. AG-08이 IDELayout 완료 → TASK_COMPLETED 이벤트
2. AG-01이 이벤트 수신 → Monaco 통합 시작
3. AG-01이 Monaco 통합 완료 → TASK_COMPLETED 이벤트
4. AG-04가 이벤트 수신 → AI Client 확장
5. AG-01 + AG-04 협업:
   - AG-01: InlineEditPopup UI
   - AG-04: AI 호출 로직
6. 둘 다 완료 → AG-09 통합 테스트
```

### 9.2 시나리오: Composer Mode 구현

```
1. 선행 조건 확인:
   - AG-02: FileSystem Guardian 완료
   - AG-04: AI Client 완료
   - AG-07: Snapshot Manager 완료

2. AG-06 시작:
   - AG-02에 파일 락 요청
   - AG-04에 AI 호출 요청
   - AG-07에 스냅샷 요청

3. 병렬 처리:
   - AG-06: UI 및 워크플로우
   - AG-04: BullMQ 작업 실행
   - AG-07: 롤백 지점 관리

4. 완료 시:
   - 모든 락 해제
   - 테스트 실행
   - 체크포인트 생성
```

---

## 10. 모니터링 대시보드

### 10.1 에이전트 상태 표시

```
┌─────────────────────────────────────────────────────────────┐
│                  AGENT STATUS DASHBOARD                      │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  AG-01 Monaco      [████████--] 80%  RUNNING  TASK-P2-001   │
│  AG-02 FileSystem  [██████----] 60%  RUNNING  TASK-P1-003   │
│  AG-03 Terminal    [██--------] 20%  IDLE                    │
│  AG-04 AI Client   [----------]  0%  WAITING  (AG-01 완료대기)│
│  AG-05 RAG         [----------]  0%  PENDING                 │
│  AG-06 Composer    [----------]  0%  PENDING                 │
│  AG-07 Safety      [██████████]100%  COMPLETED TASK-P1-005  │
│  AG-08 UI Builder  [██████████]100%  COMPLETED TASK-P1-001  │
│  AG-09 Tester      [----------]  0%  PENDING                 │
│  AG-10 DevOps      [----------]  0%  PENDING                 │
│                                                              │
│  Overall Progress: Phase 1 [████████--] 78%                 │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

### 10.2 명령어

```bash
# 대시보드 실행
npm run agent:dashboard

# 특정 에이전트 상태
npm run agent:status --agent=AG-01

# 작업 큐 조회
npm run task:queue

# 로그 조회
npm run agent:logs --agent=AG-01 --lines=100
```

---

**문서 끝**

*본 문서는 병렬 작업 실행 및 에이전트 협업의 표준을 정의합니다.*
