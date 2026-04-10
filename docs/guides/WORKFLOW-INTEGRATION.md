# Discussion ↔ Plan ↔ Kanban 워크플로우 통합 가이드

## 개요

대화 세션, Plan, Kanban 간의 완전한 양방향 동기화 시스템이 구현되었습니다.

## 주요 개선사항

### 1. 데이터 손실 방지

#### 대화 세션 → Plan 변환
- **이전**: 메시지가 500자로 제한되고 assistant만 필터링됨
- **개선**: 전체 메시지 보존 (제한 없음), user 메시지도 포함
- **파일**: `src/lib/session-to-plan.ts`

```typescript
// 이전 (제한적)
.filter(m => m.role === 'assistant')
.map(m => `**${m.ai || 'AI'}**: ${m.content?.slice(0, 500)}...`)

// 개선 (전체 보존)
.map(m => {
  const role = m.role === 'user' ? 'User' : (m.ai || 'AI');
  return `**${role}**: ${m.content || ''}`;
})
```

#### Plan → Kanban Task 변환
- **이전**: Plan의 상세 정보(spec, skills, architecture 등)가 task에 전달되지 않음
- **개선**: Plan의 모든 핵심 정보를 task description과 prompt에 포함
- **파일**: `src/lib/workflow/handlers/plan-to-tasks.ts`

```typescript
// Plan 상세 정보를 가져와서 task에 포함
const planDetails = await fetchPlanDetails(planId);
const enrichedDescription = buildEnrichedDescription(taskData, planDetails);
```

### 2. 역방향 동기화

#### Kanban → Plan/Discussion 업데이트
- **구현**: Kanban task 완료 시 자동으로 Plan과 Discussion에 반영
- **파일**: `src/lib/workflow/handlers/kanban-to-plan-sync.ts`

**동작 방식:**
1. Task 완료 시 `TASK_COMPLETED` 이벤트 발생
2. Plan의 `discussionHistory`에 task 결과 추가
3. Discussion 세션에 task 업데이트 메시지 전송

### 3. 실시간 동기화

#### WebSocket 기반 실시간 업데이트
- **구현**: WebSocket을 통한 실시간 양방향 동기화
- **파일**: `src/lib/workflow/realtime-sync.ts`

**동기화 모드:**
- **Sequential (기본)**: 순차 처리, 충돌 방지
- **Parallel**: 병렬 처리, 충돌 감지 및 해결
- **Single**: 단일 처리, 한 번에 하나씩

### 4. 충돌 방지 메커니즘

#### 순서 보장 및 충돌 해결
- **Sequential 모드**: 큐 기반 순차 처리로 충돌 완전 방지
- **Parallel 모드**: 충돌 감지 후 자동 해결 또는 수동 해결 요청
- **Single 모드**: 한 번에 하나의 작업만 처리

## 워크플로우 흐름

```
┌─────────────────┐
│  Discussion      │
│  Session         │
└────────┬────────┘
         │ (전체 메시지 보존)
         ▼
┌─────────────────┐
│  Plan Export    │
│  (상세 정보 포함)│
└────────┬────────┘
         │ (Plan 상세 정보 포함)
         ▼
┌─────────────────┐
│  Kanban Task    │
│  (Enriched)     │
└────────┬────────┘
         │ (완료 시)
         ▼
┌─────────────────┐
│  Plan Update    │ ◄──┐
│  Discussion     │    │
│  Update         │    │
└─────────────────┘    │
                       │
         (실시간 동기화)│
                       │
         └─────────────┘
```

## 사용 방법

### 1. 워크플로우 초기화

워크플로우 시스템은 자동으로 초기화됩니다 (`src/lib/workflow/index.ts`).

수동 초기화가 필요한 경우:

```typescript
import { initializeWorkflow } from '@/lib/workflow';

// Sequential 모드 (기본, 충돌 방지)
await initializeWorkflow('ws://localhost:6201', 'sequential');

// Parallel 모드 (병렬 처리)
await initializeWorkflow('ws://localhost:6201', 'parallel');

// Single 모드 (단일 처리)
await initializeWorkflow('ws://localhost:6201', 'single');
```

### 2. 대화 세션에서 Plan 생성

```typescript
import { convertSessionToPlan } from '@/lib/session-to-plan';

const plan = await convertSessionToPlan(session, {
  includeMessages: true, // 전체 메시지 포함
  useAI: true, // AI 기반 상세 분석
});
```

### 3. Plan에서 Kanban Task 생성

Plan이 승인되면 자동으로 Kanban task가 생성됩니다:

```typescript
import { approvePlan } from '@/lib/workflow/handlers/plan-to-tasks';

await approvePlan(planId, tasksToCreate, 'user', sessionId);
```

### 4. Kanban Task 완료 시 자동 동기화

Task가 완료되면 자동으로 Plan과 Discussion이 업데이트됩니다:

```typescript
// KanbanTaskRunner에서 자동 처리됨
// TASK_COMPLETED 이벤트가 발생하면 자동으로:
// 1. Plan의 discussionHistory에 결과 추가
// 2. Discussion 세션에 업데이트 메시지 전송
```

## 파일 구조

```
src/lib/
├── session-to-plan.ts              # 세션 → Plan 변환 (개선됨)
├── workflow/
│   ├── index.ts                    # 워크플로우 초기화
│   ├── event-bus.ts                # 이벤트 버스
│   ├── types.ts                    # 타입 정의
│   ├── realtime-sync.ts            # 실시간 동기화 (신규)
│   └── handlers/
│       ├── plan-to-tasks.ts        # Plan → Task (개선됨)
│       └── kanban-to-plan-sync.ts  # Kanban → Plan/Discussion (신규)
```

## 검증 방법

### 1. 대화 세션 → Plan 검증

1. 대화 세션 생성 (`/dashboard` 또는 `/realtime-discussion`)
2. Plan으로 내보내기
3. Plan의 `discussionHistory` 필드 확인:
   - ✅ 전체 메시지가 포함되어 있는지
   - ✅ User 메시지도 포함되어 있는지
   - ✅ 메시지 길이 제한이 없는지

### 2. Plan → Kanban Task 검증

1. Plan 생성 및 승인
2. Kanban task 확인:
   - ✅ Task description에 Plan의 spec, skills, architecture가 포함되어 있는지
   - ✅ Task prompt에 discussionHistory가 포함되어 있는지
   - ✅ Task metadata에 planId, sourceDiscussionId가 있는지

### 3. Kanban → Plan/Discussion 검증

1. Kanban task 완료
2. Plan 확인:
   - ✅ Plan의 `discussionHistory`에 task 결과가 추가되었는지
   - ✅ Plan의 status가 적절히 업데이트되었는지
3. Discussion 확인:
   - ✅ Discussion 세션에 task 업데이트 메시지가 전송되었는지

### 4. 실시간 동기화 검증

1. 두 개의 브라우저에서 동시에 작업
2. 한 쪽에서 변경 시 다른 쪽에 실시간 반영 확인
3. 충돌 발생 시 적절히 해결되는지 확인

## 문제 해결

### 데이터가 여전히 누락되는 경우

1. `includeMessages: true` 옵션이 설정되어 있는지 확인
2. Plan 생성 시 `useAI: true` 옵션 사용 권장
3. 브라우저 콘솔에서 에러 메시지 확인

### 실시간 동기화가 작동하지 않는 경우

1. WebSocket 연결 상태 확인 (`ws://localhost:6201`)
2. NCO WebSocket 서버가 실행 중인지 확인
3. `initializeWorkflow()` 호출 확인

### 충돌이 발생하는 경우

1. Sequential 모드로 전환 (가장 안전)
2. 충돌 해결 로직 확인 (`realtime-sync.ts`)
3. 수동 해결이 필요한 경우 로그 확인

## 향후 개선 계획

1. **충돌 해결 UI**: 사용자가 충돌을 시각적으로 확인하고 해결할 수 있는 UI
2. **동기화 히스토리**: 모든 동기화 이벤트의 히스토리 추적
3. **성능 최적화**: 대용량 데이터 동기화 시 성능 개선
4. **오프라인 지원**: 오프라인 상태에서도 동기화 큐 유지
