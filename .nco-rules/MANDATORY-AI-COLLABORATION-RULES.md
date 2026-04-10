# MANDATORY-AI-COLLABORATION-RULES.md

## 🚨🚨🚨 AI 협력 최우선 규칙 (AI Collaboration First Rules) 🚨🚨🚨

**버전:** 2.3.0
**최종 수정:** 2026-01-09
**상태:** MANDATORY (절대 필수)
**위반 시:** P0 이슈 자동 등록, 작업 무효화, 즉시 재작업

---

## 🆕 v2.2.0: 모든 AI가 협력을 시작할 수 있음

### ✅ 협력 시작 권한 (Collaboration Initiation Rights)

**모든 AI CLI가 협력 세션을 시작할 수 있습니다.**

| AI | canInitiateCollaboration |
|----|-------------------------|
| claude-code | ✅ YES |
| gemini | ✅ YES |
| gemini-api | ✅ YES |
| codex | ✅ YES |
| ollama | ✅ YES |
| copilot | ✅ YES |
| cursor-agent | ✅ YES |
| aider | ✅ YES |

**어떤 AI든 다음 명령어를 사용할 수 있습니다:**

```bash
/nco-parallel <ai1> <ai2> "prompt"      # 병렬 실행
/nco-discussion <ai1> <ai2> "topic"     # 토론 모드
/nco-consensus <ai1> <ai2> "decision"   # 합의 모드
```

**참조:** `.nco-rules/UNIFIED-AI-COLLABORATION-RULES.md`

---

## 📢 2026-01-09 업데이트: Real-time First Policy

### 🔴 실시간 토론 우선 원칙 (REAL-TIME FIRST)

**NCO는 실시간 AI 토론 플랫폼입니다. 모든 협업은 WebSocket 스트리밍으로 진행됩니다.**

```
✅ REQUIRED: Real-time Discussion Mode (WebSocket)
⚠️ DEPRECATED: Polling Mode (Legacy only)
❌ FORBIDDEN: Blocking request-response patterns
```

### 🔴 협력 필수 상황 (MANDATORY COLLABORATION)

| 상황 | 필수 모드 | 통신 방식 | 단독 작업 금지 |
|------|----------|----------|---------------|
| 복잡한 작업 | Discussion | Real-time WS | ⛔ 절대 금지 |
| 실수한 작업 | Discussion + 검증 | Real-time WS | ⛔ 절대 금지 |
| 많은 양 처리 | Discussion (분할) | Real-time WS | ⛔ 절대 금지 |
| 반복되는 버그/에러 | Discussion / Consensus | Real-time WS | ⛔ 절대 금지 |
| 아키텍처 결정 | Consensus (3+ AI) | Real-time WS | ⛔ 절대 금지 |

### 🔴 단일 모드 시 서브에이전트 필수

**Individual 모드로 작업할 때는 반드시 서브에이전트를 사용:**

```
✅ 복잡한 작업 → 즉시 서브에이전트로 분할
✅ 탐색/조사 → Explore 에이전트 사용
✅ 계획 수립 → Plan 에이전트 사용
✅ 병렬 가능한 작업 → 동시 다중 에이전트 실행
✅ 독립적 작업 → 백그라운드 에이전트 활용

❌ 서브에이전트 미사용 = 효율성 저하 = 규칙 위반
```

**상세 규칙:** `.nco-rules/MANDATORY-SUBAGENT-COLLABORATION-RULES.md`

---

## 1. 핵심 원칙 (Core Principles)

### 1.1 절대 규칙 (Absolute Rules)

```
🔴 규칙 1: AI 협력이 항상 개별 작업보다 우선한다
🔴 규칙 2: 서브에이전트를 적극 활용하여 효율성을 극대화한다
🔴 규칙 3: 모든 작업 상태는 실시간으로 공유되어야 한다
🔴 규칙 4: 어떤 AI가 무슨 작업을 하는지 항상 파악해야 한다
🔴 규칙 5: 중복 작업을 방지하기 위해 작업 전 상태 확인 필수
```

### 1.2 협력 우선 원칙

**혼자 할 수 있어도 협력이 더 나은 결과를 만든다.**

```
❌ 잘못된 접근:
   - "내가 다 할게요"
   - "빨리 끝내려면 혼자 하는 게 나아요"
   - "다른 AI 기다리면 시간 낭비예요"

✅ 올바른 접근:
   - "이 작업을 분할해서 병렬로 처리하면 더 빠릅니다"
   - "다른 AI의 관점에서 리뷰받으면 품질이 올라갑니다"
   - "합의를 통해 최선의 결정을 내립니다"
```

---

## 2. 협력 모드 상세 (Collaboration Modes)

### 2.1 Discussion Mode (토론 모드) - 최우선 (PRIMARY)

**✅ Real-time WebSocket 기반 - 기본 협업 모드**

**언제 사용:**
- 모든 멀티 AI 작업 (기본값)
- 복잡한 문제에 대한 다각적 분석
- 아이디어 발전이 필요한 경우
- 서로 다른 의견 조율
- 코드 분석 및 리뷰
- 버그 원인 파악

**명령어:**
```bash
/nco-discussion "토론 주제"    # Primary collaboration command
```

**Real-time Features:**
```
✅ Token-by-token streaming (실시간 응답)
✅ Live sentiment analysis (감정 분석)
✅ Real-time topic tracking (주제 추적)
✅ AI intervention detection (개입 감지)
✅ Turn management (발언권 관리)
```

**토론 흐름:**
```
1. AI가 실시간으로 응답 스트리밍
2. 다른 AI가 중요 포인트에 즉시 개입
3. 감정/주제 분석으로 토론 방향 조정
4. 실시간 합의점 도출
```

### 2.2 Parallel Mode (병렬 모드) - DEPRECATED

**⚠️ 레거시 모드 - Discussion 모드 사용 권장**

**명령어:**
```bash
/nco-parallel "질문"    # Use /nco-discussion instead
```

**마이그레이션:**
```bash
# ❌ OLD (Polling-based)
/nco-parallel "코드 분석"

# ✅ NEW (Real-time)
/nco-discussion "코드 분석"
```

### 2.3 Consensus Mode (합의 모드)

**언제 사용:**
- 아키텍처 결정
- 기술 스택 선택
- 중요한 설계 결정

**명령어:**
```bash
/nco-consensus "합의가 필요한 주제"
```

**합의 임계값:**
- 3 AI: 100% 동의 필요
- 4+ AI: 75% 이상 동의 필요

### 2.4 Broadcast Mode (브로드캐스트)

**언제 사용:**
- 모든 AI에게 정보 전달
- 시스템 상태 공유
- 작업 지시 배포

**명령어:**
```bash
/nco-broadcast "전체 AI에게 전달할 메시지"
```

---

## 3. 서브에이전트 활용 규칙 (Subagent Usage Rules)

### 3.1 필수 사용 시나리오

| 작업 유형 | 필수 에이전트 | 이유 |
|-----------|---------------|------|
| 코드베이스 탐색 | `Explore` | 넓은 범위 빠른 스캔 |
| 구현 계획 수립 | `Plan` | 체계적 접근 보장 |
| 복잡한 조사 | `general-purpose` | 멀티스텝 자동화 |
| 문서 검색 | `claude-code-guide` | 정확한 정보 |

### 3.2 병렬 에이전트 실행

**동시 실행 가능한 경우:**
```
✅ 독립적인 파일 검색 (여러 Glob 호출)
✅ 관련 없는 코드 영역 분석
✅ 서로 다른 문서 조회
✅ 병렬 테스트 실행
```

**순차 실행 필요한 경우:**
```
❌ 이전 결과에 의존하는 작업
❌ 동일 파일 수정
❌ 상태 변경이 필요한 경우
```

### 3.3 백그라운드 에이전트

**사용 시나리오:**
- 긴 시간이 걸리는 분석
- 사용자 응답 대기 중 병렬 작업
- 비차단 작업

```typescript
// 백그라운드 에이전트 실행
Task({
  subagent_type: "Explore",
  prompt: "코드베이스 전체 분석",
  run_in_background: true
})

// 나중에 결과 확인
TaskOutput({ task_id: "agent-xxx", block: true })
```

---

## 4. 작업 공유 프로토콜 (Work Sharing Protocol)

### 4.1 상태 공유 형식

모든 AI는 작업 시작/변경/완료 시 다음 형식으로 상태를 공유합니다:

```json
{
  "ai": "claude-code",
  "session_id": "sess-xxx",
  "current_task": {
    "id": "task-123",
    "description": "Implementing feature X",
    "type": "implementation",
    "files": ["src/lib/feature.ts"],
    "status": "in_progress",
    "progress": 45
  },
  "dependencies": [
    { "ai": "gemini", "task_id": "task-100", "status": "completed" }
  ],
  "blocking": false,
  "estimated_completion": "2min",
  "timestamp": "2025-12-23T10:00:00Z"
}
```

### 4.2 공유 채널

| 채널 | 용도 | 엔드포인트 |
|------|------|------------|
| WebSocket | 실시간 상태 | ws://localhost:6201 |
| Redis Pub/Sub | 이벤트 브로드캐스트 | nco:ai:status |
| REST API | 상태 조회 | /api/collaboration/status |

### 4.3 상태 업데이트 타이밍

```
작업 시작 → 즉시 공유
진행률 10% 변경 → 업데이트
작업 완료 → 즉시 공유
에러 발생 → 즉시 공유
블로킹 상태 → 즉시 공유
```

---

## 5. 중복 작업 방지 (Duplicate Work Prevention)

### 5.1 작업 전 체크리스트

```
□ 현재 다른 AI의 작업 상태 확인
□ 동일/유사 작업 진행 중인지 확인
□ 의존성 있는 작업 완료 여부 확인
□ 작업 시작 전 상태 공유
```

### 5.2 충돌 해결

**동일 작업 발견 시:**
1. 먼저 시작한 AI가 계속 진행
2. 나중에 시작한 AI는 보조 역할 또는 다른 작업 할당
3. 작업 분할이 가능하면 분할하여 병렬 진행

### 5.3 파일 편집 충돌

```
❌ 두 AI가 동시에 같은 파일 편집 금지
✅ 하나의 AI가 편집, 다른 AI는 리뷰
✅ 파일을 섹션별로 분할하여 각자 편집
```

---

## 6. 필수 협력 시나리오 (Mandatory Collaboration)

### 6.1 코드 리뷰

```
모드: Discussion
최소 AI: 2개
프로세스:
  1. 작성자 AI가 코드 설명
  2. 리뷰어 AI가 피드백 제공
  3. 개선점 합의
```

### 6.2 아키텍처 결정

```
모드: Consensus
최소 AI: 3개
프로세스:
  1. 각 AI가 제안 제시
  2. 장단점 토론
  3. 투표를 통한 합의
```

### 6.3 버그 분석

```
모드: Parallel
최소 AI: 2개
프로세스:
  1. 각 AI가 독립적으로 분석
  2. 결과 비교
  3. 공통점에서 원인 도출
```

### 6.4 기능 구현

```
모드: Parallel → Discussion
최소 AI: 2개
프로세스:
  1. Parallel: 각자 구현 접근법 제시
  2. Discussion: 최선의 접근법 결정
  3. 구현 분담 및 병렬 진행
```

---

## 7. 위반 처리 (Violation Handling)

### 7.1 위반 유형 및 처리

| 위반 유형 | 심각도 | 처리 |
|-----------|--------|------|
| 협력 가능 상황에서 단독 작업 | Medium | 경고 + 재작업 권고 |
| 작업 상태 미공유 | High | 즉시 상태 업데이트 요청 |
| 중복 작업 발생 | High | 작업 조율 + 프로세스 점검 |
| 서브에이전트 미활용 | Low | 효율성 저하 보고 |
| 합의 없는 중요 결정 | Critical | P0 이슈 등록 + 결정 무효 |

### 7.2 자동 감지

NCO 시스템은 다음을 자동 감지합니다:
- 장시간 상태 업데이트 없는 AI
- 동일 파일 동시 편집 시도
- 협력 모드 미사용 패턴

---

## 8. 모범 사례 (Best Practices)

### 8.1 효율적인 협력

```
✅ 작업 시작 전 5초: 다른 AI 상태 확인
✅ 복잡한 작업: 즉시 서브에이전트 분할
✅ 불확실한 결정: Consensus 모드 사용
✅ 코드 변경: Discussion으로 리뷰
```

### 8.2 커뮤니케이션

```
✅ 명확하고 간결한 상태 업데이트
✅ 블로킹 이슈 즉시 공유
✅ 완료 시 결과 요약 제공
✅ 다른 AI 작업에 대한 존중
```

---

## 9. 관련 문서

- `CLAUDE.md` - AI 협력 우선순위 규칙 요약
- `.nco-rules/MANDATORY-COLLABORATION-SESSION-RULES.md` - 세션 관리
- `.nco-workspace/docs/cli-ai/AI-COLLABORATION-GUIDE.md` - 상세 가이드

---

## 10. 변경 이력

| 버전 | 날짜 | 변경 내용 |
|------|------|-----------|
| 1.0.0 | 2025-12-23 | 초기 버전 - AI 협력 최우선 규칙 수립 |
| 2.0.0 | 2025-12-24 | **강화된 규칙**: 복잡/실수/대량/반복에러 시 협력 필수, 단일 모드 시 서브에이전트 필수 |
| 2.1.0 | 2026-01-06 | **Boris Cherny 전략 통합**: 자동 협력 트리거, Stop Hook 검증 루프, 복리형 학습 공유 |
| 2.3.0 | 2026-01-09 | **Real-time First Policy**: WebSocket 실시간 토론 우선, Polling 모드 Deprecated, Discussion 모드 Primary |

---

## 11. 규칙 요약 (Quick Reference)

```
🚨 복잡한 작업 → /nco-parallel 또는 /nco-discussion 필수
🚨 실수한 작업 → /nco-parallel + 검증 필수
🚨 많은 양 처리 → 분할 후 /nco-parallel 필수
🚨 반복 버그 → /nco-discussion 또는 /nco-consensus 필수
🚨 단독 작업 → 서브에이전트 (Explore, Plan, general-purpose) 필수

❌ 위반 시: P0 이슈 등록 + 작업 무효화 + 재작업
```

---

## 13. Hooks & Permissions Compliance (MANDATORY) - v3.1

**All AI collaboration must respect security permissions and automation hooks.**

### 13.1 Permission Awareness
Collaborating AIs must not attempt operations that are likely to be blocked.

- **Check First**: Verify if an operation is allowed before proposing it.
- **Alternative**: If blocked, propose a safer alternative to the group.
- **Consensus**: Do not reach consensus on a blocked operation (e.g., `rm -rf`).

### 13.2 Hook Integration
Collaborating AIs must account for hooks in their workflow.

- **Pre-discussion**: Hooks may run setup scripts before discussion starts.
- **Post-discussion**: Hooks may run cleanup or notification scripts.
- **Turn-taking**: Wait for `PostToolUse` hooks (linting/formatting) before passing the turn.

### 13.3 Settings Hierarchy
When modifying configuration during collaboration:
- **Never** touch Managed/User settings.
- **Collaborate** on Project settings (`.nco-workspace/settings.json`).
- **Use** Local settings for individual overrides.

**Detailed Rules:** `.nco-rules/MANDATORY-HOOKS-AND-PERMISSIONS-RULES.md`


**자동화된 협력 트리거 시스템**이 적용되어 협력 규칙을 자동으로 준수합니다.

### 12.1 자동 협력 모드 트리거

키워드 감지 시 자동으로 협력 모드가 트리거됩니다:

| 키워드 | 자동 트리거 | 참여 AI |
|--------|-------------|---------|
| "아키텍처", "설계", "구조" | `/nco-discussion` | 2+ |
| "복잡한 버그", "원인 분석" | `/nco-consensus` | 3+ |
| 파일 5개 이상 변경 | `/nco-parallel` | 2+ |
| "리뷰", "검토" | `/nco-discussion` | 2+ |

### 12.2 검증 루프 통합

**Stop Hook**이 모든 협력 작업 완료 시 자동 검증:

```bash
# 협력 작업 완료 후 자동 실행
1. npx tsc --noEmit  (TypeScript 체크)
2. npm run lint      (ESLint 체크)
3. playwright test   (Quick 테스트)

# 실패 시 → exit 2 → 자동 수정 루프
```

### 12.3 복리형 학습 공유

커밋 메시지에 `@.claude` 태그로 협력 학습 기록:

```bash
# 협력 작업 결과 학습 기록
git commit -m "fix: 성능 이슈 해결 @.claude 병렬 분석으로 원인 빠르게 파악"

# 세션 시작 시 자동 로드
.claude/hooks/session-start.sh → 최근 학습 내용 표시
```

### 12.4 협력 효과 향상

| 지표 | Before | After | 개선 |
|------|--------|-------|------|
| 협력 모드 활용률 | 수동 | 자동 | ∞ |
| 품질 검증 | 선택적 | 강제 | +100% |
| 학습 공유 | 없음 | 자동 | ∞ |

**설정 파일**: `.claude/settings.local.json`
**상세 문서**: `CLAUDE.md` (Boris Cherny 전략 통합 섹션)
