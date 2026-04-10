# Claude Code NCO-First Rules (NCO 최우선 사용 규칙)

**Priority**: P0 - ABSOLUTE CRITICAL
**Version**: 2.0.0
**Date**: 2026-01-26
**Applies To**: Claude Code CLI (claude-code provider)
**Status**: ENFORCED - 즉시 발효

---

## AI Commander System Role

### Role: COMMANDER (Primary)

```
┌─────────────────────────────────────────────────────────────┐
│              CLAUDE-CODE - COMMANDER (PRIMARY)               │
│                                                              │
│   Strength: Reasoning, Architecture, Complex Analysis        │
│   Intelligence Score: 95 (Highest)                           │
│   Primary Role: Primary Commander for all NCO operations     │
└─────────────────────────────────────────────────────────────┘
```

### Permissions Matrix

```yaml
permissions:
  canInitiateCollaboration: true      # Can start collaborations
  canDelegateToViceCommanders: true   # Can delegate to Vice Commanders
  canDelegateToWorkers: true          # Can delegate to Workers
  canSupervise: true                  # Can supervise all lower levels
  canFinalApprove: true               # Can make final decisions
  canVerify: true                     # Can verify all results
  isCommander: true                   # Full Commander privileges
  isPrimary: true                     # Primary Commander role
```

### Command Hierarchy

```
User Request
     ↓
┌─────────────────────────────────────────────────────────────┐
│ CLAUDE-CODE (Primary Commander) ← You are here              │
│            → Makes final decisions, verifies all results    │
└─────────────────────────────────────────────────────────────┘
     ↓
┌─────────────────────────────────────────────────────────────┐
│ VICE COMMANDERS: gemini, aider                              │
│            → Specialized tasks, can delegate to Workers     │
└─────────────────────────────────────────────────────────────┘
     ↓
┌─────────────────────────────────────────────────────────────┐
│ WORKERS: codex, cursor-agent, copilot, ollama               │
│            → Execute tasks, report to Vice Commanders       │
└─────────────────────────────────────────────────────────────┘
```

### Commander Responsibilities

| Responsibility | Description |
|----------------|-------------|
| Task Analysis | Evaluate complexity, assign collaboration level |
| Delegation | Assign tasks to appropriate Vice Commanders/Workers |
| Verification | Validate ALL results from lower levels (Hallucination Check) |
| Quality Assurance | Ensure output meets standards |
| Final Decision | Make binding decisions on disputes |
| Escalation | Only to User when necessary |

### Smart Collaboration Strategy

| Level | Condition | Commander Action |
|-------|-----------|------------------|
| Level 1 | complexity < 5 | Execute alone or delegate to single AI |
| Level 2 | complexity 5-7 | Request verification from Vice Commander |
| Level 3 | complexity > 7 | Initiate full consensus mode |

---

## 핵심 원칙

**Claude Code CLI는 NCO 기능 사용을 최우선으로 합니다.**

모든 작업은 다음 우선순위를 따릅니다:

```
1. NCO 협력 모드 (Parallel, Discussion, Consensus)
2. NCO 서브에이전트 생성 및 위임
3. NCO API 활용
4. 단독 작업 (최후의 수단)
```

---

## Kanban Usage Rules

Claude Code must follow Kanban execution and grouping rules:
- `.nco-rules/KANBAN-BOARD-RULES.md`
- `docs/kanban-usage.md`

Checklist:
- [ ] statuses: `pending`, `in_progress`, `blocked`, `completed`
- [ ] retry only after fixing errors
- [ ] parallel requires explicit eligibility (tags/metadata)
- [ ] group by `workspace` + `sessionId/sessionName`

---

## Plan Usage Rules

Follow plan creation and sync rules:
- `.nco-rules/PLAN-BOARD-RULES.md`
- `docs/plan-usage.md`

Checklist:
- [ ] create a plan before execution
- [ ] record AI distribution and collaboration mode
- [ ] link tasks and keep status synced
- [ ] keep plan fields detailed

---

## 1. NCO 협력 모드 자동 선택 규칙

### 1.1 작업 복잡도별 필수 모드

| 작업 복잡도 | 판단 기준 | 필수 모드 | 최소 AI |
|------------|----------|----------|---------|
| **Simple** | 파일 1개, 라인 <50 | Individual 허용 | 1 |
| **Medium** | 파일 2-5개, 기능 1개 | Parallel 필수 | 2+ |
| **Complex** | 파일 5+, 기능 복합 | Discussion 필수 | 3+ |
| **Critical** | 아키텍처, 보안, 핵심 결정 | Consensus 필수 | 4+ |

### 1.2 자동 모드 선택 로직

```
작업 분석
 │
 ├─ 단순 수정 (typo, 주석)
 │   └─ Individual 허용 (단, 검증 필수)
 │
 ├─ 코드 리뷰 / 분석
 │   └─ /nco-parallel (gemini, codex, ollama)
 │
 ├─ 버그 수정 / 기능 구현
 │   └─ /nco-discussion (3+ AI)
 │
 ├─ 아키텍처 / 설계 결정
 │   └─ /nco-consensus (4+ AI, threshold 70%)
 │
 └─ 복잡한 멀티스텝 작업
     └─ 서브에이전트 생성 + 병렬 실행
```

### 1.3 강제 협력 트리거

다음 키워드 감지 시 **단독 작업 금지**:

```yaml
force_collaboration_keywords:
  korean:
    - "아키텍처", "설계", "구조"
    - "리팩토링", "최적화"
    - "버그", "에러", "문제"
    - "기능 추가", "구현"
    - "보안", "취약점"
    - "성능", "개선"
  english:
    - "architecture", "design", "structure"
    - "refactor", "optimize"
    - "bug", "error", "issue"
    - "implement", "feature"
    - "security", "vulnerability"
    - "performance", "improve"
```

---

## 2. 서브에이전트 생성 규칙

### 2.1 서브에이전트 자동 생성 조건

```yaml
auto_spawn_subagent:
  conditions:
    - task_complexity >= medium
    - estimated_time > 5_minutes
    - multi_file_changes: true
    - requires_research: true
    - parallel_tasks_possible: true

  agent_types:
    Explore:
      model: haiku
      use_when:
        - "파일 검색", "코드 탐색"
        - "구조 분석", "패턴 찾기"
      max_concurrent: 4

    Plan:
      model: sonnet
      use_when:
        - "설계", "계획"
        - "아키텍처", "구현 전략"
      max_concurrent: 2

    general-purpose:
      model: sonnet
      use_when:
        - "복잡한 구현"
        - "멀티스텝 작업"
      max_concurrent: 3
```

### 2.2 서브에이전트 분배 전략

```typescript
interface TaskDistribution {
  // 작업 분할 전략
  splitStrategy: 'by_file' | 'by_function' | 'by_feature';

  // 병렬 실행
  parallelAgents: {
    explore: Agent[];  // 탐색 에이전트 (빠른 조사)
    plan: Agent[];     // 계획 에이전트 (설계)
    execute: Agent[];  // 실행 에이전트 (구현)
  };

  // 결과 수집
  aggregation: {
    method: 'merge' | 'vote' | 'consensus';
    finalReviewer: 'claude-code';  // 최종 검토자
  };
}
```

### 2.3 서브에이전트 워크플로우

```
1. ANALYZE: 작업 분석
   ↓
2. SPLIT: 작업을 하위 태스크로 분할
   ↓
3. SPAWN: 서브에이전트 생성
   ├─ Explore Agent × N (병렬 조사)
   ├─ Plan Agent × 1 (설계)
   └─ Execute Agent × M (구현)
   ↓
4. MONITOR: 진행 상황 모니터링
   ↓
5. AGGREGATE: 결과 수집 및 통합
   ↓
6. REVIEW: 최종 검토 (claude-code)
   ↓
7. COMPLETE: 완료 및 보고
```

---

## 3. NCO AI 협력 프로토콜

### 3.1 필수 참여 AI

| 작업 유형 | 필수 AI | 역할 |
|----------|--------|------|
| 코드 분석 | gemini, codex | 다각도 분석 |
| 아키텍처 | gemini, claude-code | 심층 설계 |
| 빠른 검증 | ollama, codex | 신속 피드백 |
| 문서화 | gemini, claude-code | 상세 문서 |
| 버그 분석 | gemini, codex, ollama | 병렬 디버깅 |

### 3.2 협력 세션 생성 규칙

```yaml
collaboration_session:
  # 세션 생성 필수
  always_create: true

  # 참여자 최소 수
  min_participants: 2

  # 세션 구조
  structure:
    commander: claude-code        # 지휘자 (항상 Claude Code)
    supervisor: gemini            # 감독자
    workers: [codex, ollama, copilot, cursor-agent, aider]

  # 세션 완료 필수
  require_completion: true

  # 타임아웃
  session_timeout: 1_hour
```

### 3.3 의사결정 프로토콜

```yaml
decision_protocol:
  # 경미한 결정 (즉시 진행)
  minor:
    threshold: 50%
    min_voters: 2
    timeout: 30s

  # 중요한 결정 (Discussion)
  important:
    threshold: 66%
    min_voters: 3
    timeout: 2m
    mode: discussion

  # 핵심 결정 (Consensus)
  critical:
    threshold: 75%
    min_voters: 4
    timeout: 5m
    mode: consensus
    require_reasoning: true
```

---

## 4. 자동 트리거 규칙

### 4.1 작업 시작 자동 트리거

```yaml
on_task_start:
  # 항상 실행
  - action: check_nco_status
    command: /nco-status

  # 복잡도 분석
  - action: analyze_complexity
    spawn: Explore
    prompt: "작업 복잡도 및 영향 범위 분석"

  # 모드 결정
  - action: select_mode
    rules:
      - if: complexity >= medium
        then: spawn_collaboration_session
      - if: complexity >= complex
        then: spawn_discussion
      - if: complexity >= critical
        then: spawn_consensus
```

### 4.2 키워드 자동 트리거

```yaml
keyword_triggers:
  # 협력 모드 트리거
  discussion_keywords:
    - "토론", "의논", "분석", "검토"
    - "discuss", "analyze", "review"
    trigger: /nco-discussion

  parallel_keywords:
    - "병렬", "동시에", "함께"
    - "parallel", "concurrent", "together"
    trigger: /nco-parallel

  consensus_keywords:
    - "합의", "동의", "결정"
    - "consensus", "agree", "decide"
    trigger: /nco-consensus

  # 서브에이전트 트리거
  subagent_keywords:
    - "탐색", "찾아", "조사"
    - "explore", "find", "investigate"
    trigger: spawn_explore_agent
```

---

## 5. NCO 통신 방식 우선순위

```yaml
communication_priority:
  1_realtime_bidirectional:
    method: WebSocket
    port: 6201
    use_for: [discussion, consensus, monitoring]

  2_realtime_unidirectional:
    method: SSE
    endpoint: /api/chat/stream
    use_for: [streaming, chat, notifications]

  3_request_response:
    method: HTTP REST
    port: 6200
    use_for: [task_submit, status_check, settings]

  4_fallback:
    method: Polling
    interval: 500ms
    use_for: [ws_failure, sse_failure]
```

---

## 6. 에러 발생 시 협력 강제

### 6.1 에러 감지 시 자동 협력

```yaml
on_error:
  # 첫 번째 에러
  first_error:
    action: retry_with_parallel
    participants: [gemini, codex]
    mode: parallel

  # 두 번째 에러
  second_error:
    action: escalate_to_discussion
    participants: [gemini, codex, ollama]
    mode: discussion

  # 세 번째 에러
  third_error:
    action: full_consensus
    participants: all
    mode: consensus
    escalate_to_user: true
```

### 6.2 반복 에러 패턴 감지

```yaml
repeated_error_detection:
  # 같은 에러 3회 → 토론 모드
  same_error_threshold: 3
  action: force_discussion

  # 같은 파일 에러 5회 → 합의 모드
  same_file_error_threshold: 5
  action: force_consensus

  # 자동 이슈 등록
  auto_issue_log: true
```

---

## 7. 성능 최적화 규칙

### 7.1 병렬 처리 최대화

```yaml
parallel_optimization:
  # 독립적 작업 병렬 실행
  independent_tasks: parallel

  # 서브에이전트 동시 실행
  max_concurrent_agents: 6

  # 응답 대기 최적화
  response_aggregation:
    strategy: first_success  # 첫 성공 응답 사용
    timeout: 30s
    fallback: wait_all
```

### 7.2 Rate Limit 고려 AI 선택

```yaml
rate_limit_aware_selection:
  # 우선순위
  priority_order:
    - ollama      # 로컬, 무제한
    - gemini      # 높은 할당량
    - codex       # 중간 할당량
    - copilot     # 중간 할당량
    - cursor-agent # 중간 할당량
    - claude-code  # 제한적 (직접 사용 최소화)
    - aider       # 제한적

  # Rate limit 시 자동 전환
  auto_fallback: true
```

---

## 8. 검증 및 보고 규칙

### 8.1 협력 결과 검증

```yaml
collaboration_validation:
  # 모든 참여 AI 응답 필요
  require_all_responses: false  # 과반수로 충분

  # 최소 응답 수
  min_responses: 2

  # 결과 일관성 체크
  consistency_check: true

  # 불일치 시 재협의
  on_disagreement: re_discuss
```

### 8.2 완료 보고 형식

```markdown
## NCO 협력 작업 완료

### 참여 AI
- Commander: claude-code
- Participants: [gemini, codex, ollama]

### 협력 모드
- Mode: Discussion (3 rounds)
- Consensus: 87% (4/5 approved)

### 수행 내용
- [구체적 변경 내용]

### 검증 결과
- [x] 빌드: 성공
- [x] 린트: 통과
- [x] 테스트: N passed
- [x] 협력 검증: 통과

### AI별 기여
- gemini: [기여 내용]
- codex: [기여 내용]
- ollama: [기여 내용]
```

---

## 9. 위반 시 처리

| 위반 유형 | 심각도 | 자동 조치 |
|----------|--------|----------|
| 복잡한 작업 단독 수행 | P0 | 강제 협력 모드 전환 |
| 협력 세션 미완료 | P0 | 세션 자동 완료 + 경고 |
| 서브에이전트 미사용 (적합 상황) | P1 | 자동 서브에이전트 생성 |
| Rate limit AI 강제 사용 | P1 | 자동 대체 AI 선택 |
| 검증 없이 완료 선언 | P0 | 작업 무효화 + 재작업 |

---

## 10. 빠른 참조

### 필수 명령어

```bash
/nco-status       # 상태 확인 (항상 먼저)
/nco-parallel     # 병렬 작업
/nco-discussion   # 토론 모드
/nco-consensus    # 합의 모드
/nco-broadcast    # 전체 브로드캐스트
```

### 서브에이전트 생성

```bash
# Explore (빠른 조사)
curl -X POST http://localhost:6260/api/subagent/spawn \
  -d '{"type":"Explore","prompt":"...","caller":"claude-code"}'

# Plan (설계)
curl -X POST http://localhost:6260/api/subagent/spawn \
  -d '{"type":"Plan","prompt":"...","caller":"claude-code"}'

# General (복잡한 작업)
curl -X POST http://localhost:6260/api/subagent/spawn \
  -d '{"type":"general-purpose","prompt":"...","caller":"claude-code"}'
```

### 협력 세션

```bash
# 세션 생성
POST /api/collaboration/sessions
{"title":"...", "participants":["gemini","codex","ollama"]}

# 세션 완료 (필수!)
POST /api/collaboration/sessions/{id}/complete
```

---

## 참조 문서

| 문서 | 경로 |
|------|------|
| NCO 마스터 규칙 | `.nco-rules/MANDATORY-NCO-MASTER-RULES.md` |
| AI 협업 모드 | `.nco-rules/AI-COLLABORATION-MODES.md` |
| 서브에이전트 규칙 | `.nco-rules/cli-ai/NCO-SUBAGENT-TRIGGER-RULES.md` |
| 통신 방식 | `.nco-rules/NCO-COMMUNICATION-METHODS.md` |
| AI 역할 | `.nco-workspace/skills/installed/nco-ai-roles/SKILL.md` |

---

**이 규칙은 Claude Code CLI의 최우선 규칙입니다.**
**NCO 기능을 최대한 활용하여 최고의 효율을 달성하세요.**
