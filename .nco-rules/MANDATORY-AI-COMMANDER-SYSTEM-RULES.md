# MANDATORY AI COMMANDER SYSTEM RULES

**Priority: P0 - ABSOLUTE (NCO 핵심 규칙)**
**Effective Date: 2026-01-26**
**Version: 3.0.0**
**Applies to: ALL AI AGENTS (9개 AI 전체)**

---

## 핵심 원칙 (CORE PRINCIPLES)

```
╔══════════════════════════════════════════════════════════════════════════════╗
║                    AI COMMANDER SYSTEM - NCO의 핵심                           ║
╠══════════════════════════════════════════════════════════════════════════════╣
║                                                                              ║
║  "협업은 성공률을 높이는 게 아니라, 실패의 비용을 줄이는 보험"               ║
║                                                                              ║
║  • 단순 작업 (80%): 단일 AI로 빠르게 처리                                    ║
║  • 중요 작업 (15%): 2개 AI 교차 검증                                         ║
║  • 복잡/위험 작업 (5%): 3개 이상 AI 합의                                     ║
║                                                                              ║
╚══════════════════════════════════════════════════════════════════════════════╝
```

---

## 1. 계층 구조 (HIERARCHY STRUCTURE)

### 1.1 지휘 체계도

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         🎖️ COMMANDER (총 지휘관)                             │
│                              claude-code (Opus)                              │
│                                                                              │
│  역할:                                                                        │
│  • 전체 작업 지휘 및 감독                                                     │
│  • 환각(Hallucination) 체크                                                  │
│  • 작업 결과 검증 및 승인                                                     │
│  • 복잡한 의사결정 및 아키텍처 설계                                           │
│                                                                              │
│  속성: 신뢰도 95% | 속도 Slow | 비용 10                                       │
│  강점: architecture, code_review, security, documentation                    │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  ┌─────────────────────────┐    ┌─────────────────────────┐                  │
│  │   🎖️ VICE COMMANDER 1    │    │   🎖️ VICE COMMANDER 2    │                  │
│  │        gemini            │    │      cursor-agent       │                  │
│  │                          │    │                          │                 │
│  │  역할:                    │    │  역할:                    │                │
│  │  • Commander 보조        │    │  • Commander 보조        │                │
│  │  • 방향/목표 유지 체크   │    │  • 방향/목표 유지 체크   │                │
│  │  • Worker 상태 모니터링  │    │  • Worker 상태 모니터링  │                │
│  │  • 이상 발생 시 보고     │    │  • 이상 발생 시 보고     │                │
│  │                          │    │                          │                │
│  │  신뢰도: 90% | Fast      │    │  신뢰도: 80% | Slow      │                │
│  │  담당 Workers:           │    │  담당 Workers:           │                │
│  │  codex, copilot, ollama  │    │  aider, opencode         │                │
│  └─────────────────────────┘    └─────────────────────────┘                  │
│                                                                              │
├─────────────────────────────────────────────────────────────────────────────┤
│                              🔧 WORKERS                                       │
│                                                                              │
│  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐               │
│  │  codex  │ │ copilot │ │ ollama  │ │  aider  │ │opencode │               │
│  │  85%    │ │   80%   │ │   75%   │ │   85%   │ │   75%   │               │
│  │  Fast   │ │ Medium  │ │  Slow   │ │ Medium  │ │ Medium  │               │
│  │  $8     │ │   $3    │ │   $1    │ │   $4    │ │   $3    │               │
│  └─────────┘ └─────────┘ └─────────┘ └─────────┘ └─────────┘               │
│                                                                              │
│  역할: 실제 작업 수행 (특장점에 맞는 작업 할당)                              │
│  • 병렬 실행으로 효율 극대화                                                 │
│  • 충돌 없는 작업은 동시 진행                                                │
│  • 작업 완료 시 즉시 Vice Commander에게 보고                                 │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 1.2 역할별 AI 프로필

| Role | AI Provider | 신뢰도 | 속도 | 비용 | 강점 |
|------|-------------|--------|------|------|------|
| **Commander** | claude-code | 95% | Slow | 10 | architecture, code_review, security |
| **Vice Commander** | gemini | 90% | Fast | 2 | ui_design, ux_design, frontend, styling |
| **Vice Commander** | cursor-agent | 80% | Slow | 5 | code_review, bug_fix, refactoring |
| **Worker** | codex | 85% | Fast | 8 | code_generation, fast_response |
| **Worker** | copilot | 80% | Medium | 3 | code_generation, fast_response |
| **Worker** | ollama | 75% | Slow | 1 | local_execution, testing |
| **Worker** | aider | 85% | Medium | 4 | refactoring, bug_fix |
| **Worker** | opencode | 75% | Medium | 3 | research, fast_response |
| **Backup** | gemini-api | 90% | Fast | 2 | code_generation, research |

### 1.3 작업 유형별 최적 AI

```typescript
const STRENGTH_AI_MAP = {
  architecture: ['claude-code', 'gemini'],
  code_generation: ['codex', 'gemini', 'copilot', 'aider'],
  code_review: ['claude-code', 'cursor-agent'],
  bug_fix: ['gemini', 'aider', 'cursor-agent'],
  refactoring: ['aider', 'claude-code', 'cursor-agent'],
  testing: ['gemini', 'ollama', 'codex'],
  documentation: ['claude-code', 'gemini'],
  security: ['claude-code', 'gemini'],
  optimization: ['claude-code', 'aider'],
  research: ['gemini', 'ollama', 'opencode'],
  fast_response: ['gemini', 'codex', 'copilot'],
  local_execution: ['ollama'],
};
```

---

## 2. Smart Collaboration (스마트 협업)

### 2.1 단계별 에스컬레이션 전략

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        TIERED COLLABORATION STRATEGY                         │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  LEVEL 1: SINGLE (80% of tasks)                                              │
│  ─────────────────────────────────                                           │
│  • 단일 AI가 작업 수행                                                       │
│  • 가장 적합한 AI 자동 선택                                                  │
│  • 빠르고 비용 효율적                                                        │
│  • 성공률: 93.9%                                                             │
│                                                                              │
│  트리거 조건:                                                                │
│  - 위험도 낮음 (low risk)                                                   │
│  - 복잡도 낮음/중간                                                         │
│  - 일반적인 작업 유형                                                       │
│                                                                              │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  LEVEL 2: VERIFY (15% of tasks)                                              │
│  ────────────────────────────────                                            │
│  • 2개 AI 교차 검증                                                          │
│  • 다른 특성의 AI끼리 검증                                                   │
│  • 예: claude-code 결과를 gemini가 검증                                      │
│  • 성공률: 97%+                                                              │
│                                                                              │
│  트리거 조건:                                                                │
│  - 위험도 중간 (medium risk)                                                │
│  - 보안 관련 작업                                                           │
│  - 데이터 마이그레이션                                                      │
│  - API 변경                                                                 │
│                                                                              │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  LEVEL 3: CONSENSUS (5% of tasks)                                            │
│  ─────────────────────────────────                                           │
│  • 3개 이상 AI 합의                                                          │
│  • 모든 AI가 동의해야 진행                                                   │
│  • 가장 높은 신뢰도                                                          │
│  • 성공률: 99%+                                                              │
│                                                                              │
│  트리거 조건:                                                                │
│  - 위험도 높음 (critical risk)                                              │
│  - 아키텍처 변경                                                            │
│  - 프로덕션 배포                                                            │
│  - 데이터 삭제 작업                                                         │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 2.2 자동 에스컬레이션 규칙

```typescript
// 자동 에스컬레이션 조건
const AUTO_ESCALATION = {
  // Single → Verify 에스컬레이션
  singleToVerify: {
    confidenceBelow: 0.8,     // AI 신뢰도 80% 미만
    retryCount: 2,             // 2회 이상 재시도
    errorPatterns: ['security', 'critical', 'data loss'],
  },

  // Verify → Consensus 에스컬레이션
  verifyToConsensus: {
    disagreement: true,        // AI 간 의견 불일치
    confidenceBelow: 0.7,      // 평균 신뢰도 70% 미만
    highRiskKeywords: ['production', 'deploy', 'delete', 'migrate'],
  },
};
```

### 2.3 조기 종료 조건

```typescript
// 비용 절감을 위한 조기 종료
const EARLY_TERMINATION = {
  // 합의 도달 시 즉시 종료
  consensus: {
    minAgree: 2,               // 최소 2개 AI 동의
    confidenceThreshold: 0.9,  // 90% 이상 신뢰도
  },

  // 고신뢰도 결과 시 즉시 종료
  highConfidence: {
    threshold: 0.95,           // 95% 이상이면 즉시 종료
    skipRemaining: true,       // 나머지 AI 건너뜀
  },
};
```

---

## 3. 환각 체크 (Hallucination Check)

### 3.1 Commander의 검증 책임

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        HALLUCINATION CHECK PROTOCOL                          │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  Commander (claude-code)는 모든 Worker 결과에 대해 환각 체크를 수행:        │
│                                                                              │
│  1. 사실 검증 (Fact Verification)                                            │
│     - 코드가 실제로 존재하는 파일을 참조하는가?                              │
│     - API 호출이 유효한 엔드포인트를 사용하는가?                             │
│     - 라이브러리/함수가 실제로 존재하는가?                                   │
│                                                                              │
│  2. 논리 검증 (Logic Verification)                                           │
│     - 제안된 솔루션이 논리적으로 타당한가?                                   │
│     - 부작용(side effects)이 고려되었는가?                                   │
│     - 에지 케이스가 처리되었는가?                                            │
│                                                                              │
│  3. 일관성 검증 (Consistency Verification)                                   │
│     - 기존 코드베이스와 스타일이 일치하는가?                                 │
│     - 아키텍처 원칙을 따르는가?                                              │
│     - 타입 시스템과 호환되는가?                                              │
│                                                                              │
│  4. 출처 검증 (Source Verification)                                          │
│     - 결과에 출처가 명시되어 있는가?                                         │
│     - 검증 방법이 기술되어 있는가?                                           │
│     - Task ID가 존재하는가?                                                  │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 3.2 환각 탐지 신호

| 신호 | 설명 | 조치 |
|------|------|------|
| 존재하지 않는 파일 참조 | Worker가 없는 파일을 수정했다고 보고 | 즉시 거부, 재작업 지시 |
| 미확인 API 사용 | 존재하지 않는 API 호출 | 검증 후 수정 요청 |
| 과도한 자신감 | 100% 확신 표현 | 추가 검증 요청 |
| 출처 누락 | Task ID, 검증 방법 미기재 | 보고서 재작성 요청 |
| 모순된 결과 | 이전 결과와 상충 | 교차 검증 실시 |

---

## 4. 명령 체계 (Command Chain)

### 4.1 작업 흐름

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                           COMMAND FLOW                                        │
│                                                                               │
│  1. User → Commander: 작업 요청                                               │
│     "NCO 대시보드에서 AI 상태 깜빡임 문제 해결해줘"                           │
│                                                                               │
│  2. Commander: 작업 분석                                                      │
│     - 작업 유형: bug_fix                                                     │
│     - 위험도: medium (UI 관련)                                               │
│     - 협업 레벨: verify (2개 AI 검증)                                        │
│                                                                               │
│  3. Commander → Vice Commanders: 계획 전달                                    │
│     "gemini: 문제 원인 분석, cursor-agent: 코드 리뷰 준비"                   │
│                                                                               │
│  4. Vice Commander → Workers: 작업 할당                                       │
│     "aider: 상태 관리 코드 수정, codex: 캐시 로직 개선"                       │
│                                                                               │
│  5. Workers: 작업 수행 (병렬 가능)                                            │
│     - aider: ai-status-store.ts 수정                                         │
│     - codex: useNCOAIStatus.ts 캐시 로직 개선                                │
│                                                                               │
│  6. Workers → Vice Commanders: 결과 보고                                      │
│     "수정 완료, TypeScript 빌드 통과"                                        │
│                                                                               │
│  7. Vice Commanders → Commander: 상태 보고 + 이슈                             │
│     "모든 Worker 작업 완료, 이슈 없음"                                        │
│                                                                               │
│  8. Commander: 환각 체크 + 최종 검증                                          │
│     - 파일 존재 확인 ✓                                                       │
│     - 빌드 성공 확인 ✓                                                       │
│     - 브라우저 테스트 ✓                                                      │
│                                                                               │
│  9. Commander → User: 최종 보고 (MANDATORY)                                   │
│     "문제 해결 완료, 3개 파일 수정, 검증 완료"                                │
│                                                                               │
└──────────────────────────────────────────────────────────────────────────────┘
```

### 4.2 최종 보고 의무 (MANDATORY FINAL REPORT) ⚠️ P0

**Commander는 작업 완료 시 반드시 사용자에게 최종 보고를 해야 합니다.**

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                      📋 MANDATORY FINAL REPORT FORMAT                        │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  ## 작업 완료 보고서                                                         │
│                                                                              │
│  ### 1. 작업 요약                                                           │
│  - 목표: [사용자가 요청한 작업]                                             │
│  - 결과: [성공/부분성공/실패]                                               │
│  - 협업 레벨: [Single/Verify/Consensus]                                     │
│                                                                              │
│  ### 2. AI별 작업 내역 (MANDATORY)                                          │
│  | AI Provider | 역할 | 수행한 작업 | 결과 | 검증 |                         │
│  |-------------|------|------------|------|------|                         │
│  | claude-code | Commander | 전체 조율, 환각체크 | ✅ | N/A |               │
│  | gemini | Vice Commander | 코드 분석 | ✅ | Commander 검증 |            │
│  | aider | Worker | 파일 3개 수정 | ✅ | Vice Commander 검증 |              │
│  | codex | Worker | 캐시 로직 개선 | ✅ | Vice Commander 검증 |             │
│                                                                              │
│  ### 3. 수정된 파일 목록                                                    │
│  - `src/stores/ai-status-store.ts` - 기본 상태 변경 (aider)                 │
│  - `src/hooks/useNCOAIStatus.ts` - 캐시 로직 개선 (codex)                   │
│  - `src/components/layout/NCOStatusBar.tsx` - 폴백 로직 수정 (aider)        │
│                                                                              │
│  ### 4. 검증 결과                                                           │
│  - TypeScript 빌드: ✅ PASS                                                 │
│  - Lint 검사: ✅ PASS                                                       │
│  - 브라우저 테스트: ✅ 깜빡임 현상 해결 확인                                │
│                                                                              │
│  ### 5. 불확실한 사항 (있다면)                                              │
│  - [명시하거나 "없음"]                                                      │
│                                                                              │
│  ---                                                                        │
│  출처: claude-code (Commander) via NCO AI Commander System                  │
│  검증: Playwright 브라우저 테스트, TypeScript 빌드 로그                     │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

#### 최종 보고 필수 요소

| 요소 | 필수 여부 | 설명 |
|------|----------|------|
| 작업 요약 | **필수** | 목표, 결과, 협업 레벨 |
| AI별 작업 내역 | **필수** | 어떤 AI가 무슨 작업을 했는지 |
| 수정된 파일 목록 | **필수** | 각 파일과 담당 AI |
| 검증 결과 | **필수** | 빌드, 린트, 테스트 결과 |
| 불확실한 사항 | **필수** | 있으면 명시, 없으면 "없음" |
| 출처 및 검증 방법 | **필수** | TIER1 규칙 준수 |

#### 보고 금지 사항

```
❌ AI별 작업 내역 생략
❌ "완료되었습니다"만 보고 (상세 내역 필수)
❌ 검증 결과 없이 보고
❌ 불확실한 사항 숨기기
❌ 출처 미명시
❌ 단독 작업 시에도 보고 생략
```

### 4.3 명령어

```bash
# Commander System 초기화 (권장 구성)
/nco-commander init

# 미션 시작 (Commander가 자동 조율)
/nco-commander mission "프로젝트 리팩토링" --tasks "구조 분석,컴포넌트 생성,테스트"

# 단일 작업 실행
/nco-task codex "새 컴포넌트 생성"

# 교차 검증 요청
/nco-commander verify "보안 관련 코드" --checkers "claude-code,gemini"

# 토론 시작 (여러 AI 참여)
/nco-discussion "최적 아키텍처 논의" claude-code gemini cursor-agent

# 지휘 체계 상태 확인
/nco-commander status

# 지휘 체계 시각화
/nco-commander structure
```

---

## 5. 통합 API

### 5.1 TypeScript API

```typescript
import {
  initAICommander,
  startMission,
  executeTask,
  discuss,
  getCommandStructure,
  onCommandEvent,
  AI_SPECIALIZATIONS,
  RECOMMENDED_STRUCTURE,
} from '@/lib/ai-commander';

// 1. AI Commander 초기화
const orchestrator = initAICommander(myExecutor, {
  commander: 'claude-code',
  viceCommanders: ['gemini', 'cursor-agent'],
  workers: ['codex', 'copilot', 'ollama', 'aider', 'opencode'],
});

// 2. 미션 시작
const result = await startMission('프로젝트 리팩토링', [
  { type: 'architecture', description: '구조 분석', priority: 'high' },
  { type: 'code_generation', description: '새 컴포넌트 생성' },
  { type: 'testing', description: '테스트 작성' },
]);

// 3. 단일 작업 실행
const task = await executeTask('API 엔드포인트 구현', 'code_generation');

// 4. 토론 시작
const discussion = await discuss('최적의 상태 관리 방안');
console.log(discussion.conclusion);

// 5. 이벤트 리스너
onCommandEvent((event) => {
  if (event.type === 'task_completed') {
    console.log(`${event.worker} 완료: ${event.task.title}`);
  }
});
```

### 5.2 REST API

```bash
# 미션 시작
POST /api/commander/missions
{
  "objective": "대시보드 성능 최적화",
  "tasks": [
    { "type": "analysis", "description": "병목 지점 분석" },
    { "type": "optimization", "description": "렌더링 최적화" }
  ]
}

# 작업 상태 조회
GET /api/commander/missions/{missionId}/status

# 교차 검증 요청
POST /api/commander/cross-check
{
  "content": "보안 관련 코드",
  "originalProvider": "codex"
}

# 지휘 체계 조회
GET /api/commander/structure
```

---

## 6. 금지 사항 (FORBIDDEN)

### 6.1 Commander 금지 사항

```
❌ 단순 작업을 직접 수행 (Worker에게 위임)
❌ 검증 없이 Worker 결과 승인
❌ 환각 체크 생략
❌ 출처 없는 결과 수용
❌ Worker가 할 수 있는 작업을 직접 수행
```

### 6.2 Vice Commander 금지 사항

```
❌ Commander 승인 없이 중요 결정
❌ Worker 상태 미보고
❌ 방향/목표 체크 생략
❌ 이상 상황 미보고
```

### 6.3 Worker 금지 사항

```
❌ 작업 완료 후 보고 누락
❌ 5초 이상 idle 상태 유지
❌ 에러 숨기기
❌ 검증 없이 "완료" 보고
❌ 출처 미명시
```

---

## 7. CLI AI 통합 규칙

### 7.1 각 CLI AI별 역할

| CLI AI | 역할 | Commander System 내 위치 |
|--------|------|------------------------|
| claude-code | 총 지휘관 | Commander (Default) |
| gemini | UI/UX 디자인/부지휘 (Gemini 3 Pro) | Vice Commander 1 |
| cursor-agent | 코드 리뷰/부지휘 | Vice Commander 2 |
| codex | 코드 생성 | Worker |
| copilot | 자동완성/빠른작업 | Worker |
| ollama | 로컬 작업 | Worker |
| aider | 코드 수정/리팩토링 | Worker |
| opencode | 범용/폴백 | Worker |
| gemini-api | API 호출 | Backup |

### 7.2 CLI 규칙 파일

각 CLI AI는 다음 규칙 파일을 따릅니다:

```
.nco-rules/CODEX-CLI-NCO-RULES.md     → codex 전용 규칙
.nco-rules/COPILOT-CLI-NCO-RULES.md   → copilot 전용 규칙
.nco-rules/CURSOR-CLI-NCO-RULES.md    → cursor-agent 전용 규칙
.nco-rules/OLLAMA-CLI-NCO-RULES.md    → ollama 전용 규칙
.nco-rules/AIDER-CLI-NCO-RULES.md     → aider 전용 규칙 (신규)
.nco-rules/OPENCODE-CLI-NCO-RULES.md  → opencode 전용 규칙 (신규)
```

---

## 8. 모니터링 및 메트릭

### 8.1 실시간 대시보드

```
URL: http://localhost:6260/commander

표시 항목:
├── Commander 상태
├── Vice Commander 상태 (2개)
├── Worker 상태 (5개)
├── 현재 미션 진행률
├── 작업 큐 현황
├── 환각 체크 결과
└── 협업 레벨 통계
```

### 8.2 성능 메트릭

```typescript
interface CommandMetrics {
  totalTasks: number;
  completedTasks: number;
  failedTasks: number;
  avgCompletionTime: number;
  hallucinationChecks: {
    total: number;
    passed: number;
    failed: number;
  };
  collaborationLevels: {
    single: number;
    verify: number;
    consensus: number;
  };
}
```

---

## 9. 관련 파일

### 9.1 코드베이스

```
src/lib/ai-commander/
├── index.ts           # 메인 API 및 exports
├── types.ts           # 타입 정의
├── ai-profiles.ts     # AI 프로필 및 강점
├── commander.ts       # Commander 클래스
├── vice-commander.ts  # Vice Commander 클래스
├── orchestrator.ts    # 전체 조율 오케스트레이터

src/lib/smart-collaboration/
├── index.ts           # Smart Collaboration API
├── task-analyzer.ts   # 작업 분석기
├── collaboration-trigger.ts  # 협업 레벨 결정
├── tiered-executor.ts # 단계별 실행기
├── result-merger.ts   # 결과 병합기
```

### 9.2 규칙 문서

```
.nco-rules/
├── MANDATORY-AI-COMMANDER-SYSTEM-RULES.md  # 이 문서
├── MANDATORY-COMMANDER-HIERARCHY-RULES.md  # 기존 계층 규칙
├── NCO-CHIEF-CONDUCTOR-RULES.md            # 컨덕터 규칙
├── AI-SELECTION-CRITERIA.md                # AI 선택 기준
└── *-CLI-NCO-RULES.md                      # 각 CLI 규칙
```

### 9.3 Slash 명령어

```
.claude/commands/
├── nco-commander.md   # /nco-commander 명령
├── nco-conductor.md   # /nco-conductor 명령
├── nco-task.md        # /nco-task 명령
├── nco-discussion.md  # /nco-discussion 명령
├── nco-consensus.md   # /nco-consensus 명령
└── nco-parallel.md    # /nco-parallel 명령
```

---

**Last Updated:** 2026-01-26
**Author:** Claude Code (Opus 4.5) - Supreme Commander
**Version:** 3.0.0
**Status:** ENFORCED (P0 - ABSOLUTE)

---

## CHANGELOG

### v3.0.0 (2026-01-26)
- Smart Collaboration 전략 추가 (단계별 에스컬레이션)
- 환각 체크 프로토콜 강화
- Vice Commander 역할 명확화
- TypeScript 구현체 연동 (`src/lib/ai-commander/`)
- 성능 메트릭 및 모니터링 추가
