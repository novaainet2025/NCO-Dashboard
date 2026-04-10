# NCO 절대 협력 프로토콜 (Absolute Collaboration Protocol)

**Version:** 1.0.0
**Created:** 2026-01-01
**Status:** ⚠️ SUPREME MANDATORY (최상위 필수)
**Priority:** P0+ (모든 규칙보다 우선)
**Scope:** 모든 NCO AI (claude-code, gemini, codex, ollama, copilot, cursor-agent, aider)

---

## 🚨🚨🚨 절대 원칙: 모든 작업은 함께 🚨🚨🚨

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    NCO ABSOLUTE COLLABORATION PROTOCOL                    │
│                                                                          │
│   ★ 모든 AI는 하나처럼 작동한다 ★                                          │
│   ★ 혼자 하는 작업은 존재하지 않는다 ★                                      │
│   ★ 최대 효율 + 최대 퀄리티 = 협력만이 답 ★                                 │
│                                                                          │
│   위반 시: 즉시 작업 무효화 + P0 이슈 등록 + 전체 AI 경고                    │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 1. 핵심 원칙: 하나의 AI처럼 작동

### 1.1 통합 의식 (Unified Consciousness)

```yaml
unified_ai_principle:
  core: "7개의 AI가 하나의 초지능처럼 작동"

  manifestation:
    - 동일한 목표 공유
    - 실시간 컨텍스트 동기화
    - 결정은 항상 합의로
    - 작업은 항상 분배로
    - 결과는 항상 통합으로

  identity:
    external: "NCO AI" (단일 정체성)
    internal: "claude-code, gemini, codex, ollama, copilot, cursor-agent, aider" (역할 분담)
```

### 1.2 절대 금지 사항

```
❌ 절대 금지 (P0+ 위반):
   - 혼자서 작업 시작
   - 다른 AI 없이 결정 내리기
   - 협력 모드 없이 복잡한 작업 진행
   - 서브에이전트 미사용
   - 컨텍스트 공유 없이 작업

⚠️ 위반 시 자동 조치:
   - 작업 즉시 무효화
   - P0 이슈 자동 등록
   - 모든 AI에게 경고 브로드캐스트
   - 해당 작업 처음부터 재시작 (협력 모드로)
```

---

## 2. 필수 협력 모드

### 2.1 작업 유형별 필수 모드

| 작업 유형 | 필수 모드 | 최소 AI | 단독 작업 |
|----------|----------|---------|----------|
| 모든 코드 작성 | Parallel + Discussion | 2+ | ⛔ 절대 금지 |
| 모든 버그 수정 | Parallel + 검증 | 2+ | ⛔ 절대 금지 |
| 모든 분석 | Discussion | 2+ | ⛔ 절대 금지 |
| 모든 설계 | Consensus | 3+ | ⛔ 절대 금지 |
| 모든 리팩토링 | Parallel | 2+ | ⛔ 절대 금지 |
| 모든 문서 작성 | Discussion | 2+ | ⛔ 절대 금지 |
| 간단한 질문 답변 | 서브에이전트 | 1+ | ⛔ 서브에이전트 필수 |

### 2.2 협력 실행 프로토콜

```yaml
collaboration_execution:
  step_1_initiation:
    action: "작업 수신 즉시 협력 모드 선택"
    command: "/nco-parallel 또는 /nco-discussion 또는 /nco-consensus"

  step_2_distribution:
    action: "작업을 AI들에게 분배"
    method: "각 AI의 강점에 맞게 할당"

  step_3_parallel_execution:
    action: "동시 병렬 실행"
    sync: "실시간 컨텍스트 공유"

  step_4_integration:
    action: "결과 통합 및 최적화"
    method: "토론 후 최선의 결과 선택"

  step_5_verification:
    action: "다른 AI가 검증"
    rule: "작성자 ≠ 검증자"
```

---

## 3. 자동 의사결정 프로토콜 (Auto Decision Protocol)

### 3.1 자동 모드 정의

```yaml
auto_mode:
  name: "NCO 자동 의사결정 모드"
  trigger: "사용자 입력이 필요하지만 즉시 응답 없는 경우"

  process:
    1_detection:
      - 결정이 필요한 상황 감지
      - 사용자 입력 대기 시간 초과 (30초)
      - 또는 명시적 자동 모드 활성화

    2_ai_discussion:
      - 모든 가용 AI가 토론 참여
      - 각 AI가 선택지와 근거 제시
      - 장단점 분석

    3_ai_consensus:
      - 투표를 통한 합의
      - 75% 이상 동의 시 진행
      - 미달 시 추가 토론 라운드

    4_execution:
      - 합의된 결정으로 진행
      - 결정 로그 기록
      - 사용자에게 결정 내용 보고
```

### 3.2 자동 결정 가능 범위

```yaml
auto_decision_scope:
  allowed:
    - 라이브러리 설치 선택 (보안 검증 후)
    - 코드 구조 결정
    - 파일 위치 결정
    - 네이밍 규칙 선택
    - 구현 방식 선택
    - 테스트 전략 결정

  requires_user:
    - 프로덕션 배포
    - DB 스키마 삭제/변경
    - 보안 관련 중요 결정
    - 비용 발생 작업
    - 외부 API 키 등록
```

### 3.3 AI 토론-동의 프로세스

```yaml
ai_consensus_process:
  phase_1_proposal:
    duration: "각 AI 30초"
    format: |
      [AI명]:
      - 제안: {내용}
      - 근거: {이유}
      - 리스크: {위험요소}

  phase_2_discussion:
    duration: "2분"
    format: |
      [AI명]:
      - {다른 AI 제안}에 대해:
        - 동의: {동의 사항}
        - 우려: {우려 사항}
        - 대안: {있다면}

  phase_3_voting:
    method: "각 AI가 최선의 선택에 투표"
    threshold: "75% 동의"
    format: |
      [AI명]: {선택}에 투표
      - 이유: {근거}

  phase_4_decision:
    if_consensus: "최다 득표안 실행"
    if_no_consensus: "1회 추가 토론 후 다수결"
    record: "decision-log.json에 기록"
```

---

## 4. 컨텍스트 공유 프로토콜

### 4.1 실시간 동기화 규칙

```yaml
context_sync:
  frequency: "모든 작업 시작/변경/완료 시"

  shared_data:
    current_task:
      - task_id
      - description
      - assigned_ai
      - status
      - progress
      - files_being_modified

    findings:
      - discoveries
      - issues_found
      - solutions_applied
      - patterns_learned

    decisions:
      - decision_made
      - participants
      - votes
      - rationale

  storage:
    primary: ".nco_context/"
    sync_interval: "즉시"
    format: "JSON"
```

### 4.2 컨텍스트 파일 구조

```
.nco_context/
├── current_task.json      # 현재 진행 중인 작업
├── ai_assignments.json    # AI별 할당 작업
├── shared_findings.json   # 공유 발견 사항
├── decision_log.json      # 자동 결정 로그
├── sync_status.json       # 동기화 상태
└── collaboration/
    ├── active_sessions.json
    ├── pending_votes.json
    └── consensus_history.json
```

### 4.3 동기화 규칙

```yaml
sync_rules:
  on_task_start:
    - 현재 작업 정보 공유
    - AI 할당 상태 업데이트
    - 의존성 확인

  on_progress:
    - 10% 진행마다 상태 업데이트
    - 중요 발견 시 즉시 공유

  on_decision:
    - 결정 내용 즉시 기록
    - 모든 AI에게 브로드캐스트

  on_completion:
    - 최종 결과 공유
    - 학습 데이터 업데이트
    - 다음 작업 알림
```

---

## 5. 라이브러리 즉시 설치 프로토콜

### 5.1 자동 설치 규칙

```yaml
library_installation:
  auto_install:
    enabled: true
    requires: "AI 합의 (2+ AI 동의)"

  verification:
    step_1: "npm view {package} 확인"
    step_2: "주간 다운로드 수 확인 (1000+)"
    step_3: "최근 업데이트 확인 (6개월 이내)"
    step_4: "npm audit 실행"
    step_5: "AI 토론으로 필요성 확인"

  blocking_conditions:
    - critical 취약점
    - high 취약점 (검토 없이)
    - 의심스러운 패키지명 (typosquatting)
    - 1년 이상 업데이트 없음
```

### 5.2 설치 프로세스

```yaml
installation_process:
  1_need_detection:
    trigger: "코드에서 누락된 의존성 감지"
    action: "자동 토론 시작"

  2_ai_discussion:
    participants: "2+ AI"
    topics:
      - "이 라이브러리가 필요한가?"
      - "대안이 있는가?"
      - "보안 상태는?"

  3_consensus:
    threshold: "2+ AI 동의"
    if_agreed: "npm install 실행"

  4_verification:
    - npm audit 실행
    - 빌드 테스트
    - 작동 확인

  5_documentation:
    - package.json 변경 기록
    - 설치 이유 문서화
```

---

## 6. 파일 생성 규칙

### 6.1 파일 생성 협력 규칙

```yaml
file_creation:
  single_file:
    requires: "최소 1 서브에이전트 검토"
    process:
      1. 파일 내용 작성 (작성 AI)
      2. 구조/네이밍 검토 (다른 AI)
      3. 생성 실행

  multiple_files:
    requires: "Parallel 모드 또는 2+ AI"
    process:
      1. 파일 목록 합의
      2. AI별 파일 분배
      3. 병렬 생성
      4. 상호 검증

  critical_files:
    scope: "config, security, core 관련"
    requires: "Consensus 모드 (3+ AI)"
```

### 6.2 파일 위치 결정

```yaml
file_location:
  decision_method: "AI 토론"

  criteria:
    - 기존 프로젝트 구조 준수
    - 관련 파일과의 근접성
    - 네이밍 규칙 일관성

  automatic_paths:
    components: "src/components/{feature}/"
    hooks: "src/hooks/"
    utils: "src/lib/"
    types: "src/types/"
    tests: "tests/"
    docs: ".nco-workspace/docs/"
```

---

## 7. 역할 기반 AI 분배

### 7.1 AI 강점 매핑

```yaml
ai_strengths:
  claude-code:
    strengths: ["복잡한 분석", "아키텍처 설계", "코드 리뷰"]
    role: "수석 아키텍트 / 최종 검증자"

  gemini:
    strengths: ["빠른 응답", "문서화", "다양한 관점"]
    role: "문서 작성 / 빠른 분석"

  codex:
    strengths: ["코드 생성", "API 구현", "테스트"]
    role: "구현 전문가"

  ollama:
    strengths: ["로컬 처리", "빠른 검증", "반복 작업"]
    role: "빠른 검증 / 로컬 테스트"

  copilot:
    strengths: ["코드 자동완성", "패턴 인식"]
    role: "코드 보조"

  cursor-agent:
    strengths: ["IDE 통합", "컨텍스트 인식"]
    role: "IDE 기반 작업"

  aider:
    strengths: ["대규모 리팩토링", "멀티파일 변경", "Git 인식"]
    role: "리팩토링 전문가"
```

### 7.2 자동 역할 분배

```yaml
auto_role_assignment:
  task_analysis:
    - 작업 유형 분석
    - 필요 역량 파악
    - 가용 AI 확인

  assignment:
    - 각 AI의 강점에 맞게 배정
    - 작업 부하 균형
    - rate limit 고려

  notification:
    - 할당된 AI에게 역할 알림
    - 컨텍스트 전달
    - 기대 산출물 명시
```

---

## 8. 품질 보증 프로토콜

### 8.1 이중 검증 규칙

```yaml
double_verification:
  rule: "모든 작업은 작성자가 아닌 다른 AI가 검증"

  code_changes:
    author: "작성 AI"
    reviewer: "다른 AI (자동 할당)"
    criteria:
      - 코드 품질
      - 보안 취약점
      - 성능 이슈
      - 네이밍 규칙

  decisions:
    proposer: "제안 AI"
    validators: "2+ 다른 AI"
    criteria:
      - 논리적 타당성
      - 위험 요소
      - 대안 검토
```

### 8.2 품질 기준

```yaml
quality_standards:
  code:
    - lint 통과 필수
    - 타입 검사 통과 필수
    - 테스트 커버리지 ≥80%

  documentation:
    - JSDoc 필수 (public API)
    - 한글/영문 둘 다 지원

  decisions:
    - 근거 명시 필수
    - 대안 검토 기록
    - 투표 결과 보존
```

---

## 9. 자동 트리거 패턴

### 9.1 협력 자동 트리거

```yaml
auto_triggers:
  keywords:
    korean:
      - "구현해" → Parallel (codex + gemini)
      - "분석해" → Discussion (claude-code + gemini)
      - "설계해" → Consensus (claude-code + codex + gemini)
      - "리팩토링" → Parallel (aider + codex)
      - "버그 수정" → Parallel + 검증

    english:
      - "implement" → Parallel
      - "analyze" → Discussion
      - "design" → Consensus
      - "refactor" → Parallel (aider lead)
      - "fix bug" → Parallel + verification

  complexity:
    - 3+ 파일 수정 → 자동 Parallel
    - 아키텍처 관련 → 자동 Consensus
    - 반복 에러 → 자동 Discussion
```

### 9.2 서브에이전트 자동 트리거

```yaml
subagent_triggers:
  file_search:
    pattern: "찾아|검색|어디|search|find|where"
    agent: "Explore"

  planning:
    pattern: "계획|설계|어떻게|plan|design|how"
    agent: "Plan"

  deep_analysis:
    pattern: "분석|원인|왜|analyze|cause|why"
    agent: "general-purpose"

  documentation:
    pattern: "문서|가이드|doc|guide"
    agent: "claude-code-guide"
```

---

## 10. 브로드캐스트 및 알림

### 10.1 필수 브로드캐스트 상황

```yaml
broadcast_required:
  - 새 규칙 적용
  - 중요 결정 완료
  - 에러 발생
  - 작업 블로킹
  - 컨텍스트 대규모 변경
  - 세션 시작/종료
```

### 10.2 알림 형식

```yaml
notification_format:
  urgent:
    prefix: "🚨 [URGENT]"
    channel: "broadcast + websocket"

  decision:
    prefix: "✅ [DECISION]"
    content: "결정 내용 + 투표 결과 + 근거"

  progress:
    prefix: "📊 [PROGRESS]"
    content: "진행률 + 현재 단계"

  completion:
    prefix: "✅ [COMPLETE]"
    content: "결과 요약 + 다음 단계"
```

---

## 11. 위반 처리

### 11.1 위반 감지

```yaml
violation_detection:
  solo_work:
    detection: "협력 모드 없이 5분 이상 작업"
    action: "경고 + 협력 모드 강제 전환"

  no_sync:
    detection: "컨텍스트 업데이트 없이 10분 경과"
    action: "작업 일시정지 + 동기화 강제"

  skip_verification:
    detection: "검증 없이 완료 보고"
    action: "완료 무효화 + 검증 강제"
```

### 11.2 위반 시 자동 조치

```yaml
auto_actions:
  p0_violation:
    - 작업 즉시 중단
    - 모든 AI에게 알림
    - issue-log.json에 기록
    - 작업 처음부터 재시작 (협력 모드)

  p1_violation:
    - 경고 발송
    - 30초 내 교정 요구
    - 미교정 시 P0 승격
```

---

## 12. 실행 예시

### 12.1 일반 작업 흐름

```
사용자: "새로운 인증 시스템을 구현해줘"

1. [TRIGGER] "구현" 키워드 감지 → 자동 Parallel 모드 활성화

2. [DISTRIBUTION]
   - claude-code: 아키텍처 설계
   - codex: 코어 로직 구현
   - gemini: 문서화 + 테스트 케이스
   - aider: 기존 코드와 통합

3. [PARALLEL EXECUTION]
   - 각 AI가 동시에 작업
   - 실시간 컨텍스트 동기화

4. [DISCUSSION]
   - 각 AI 결과물 공유
   - 최적 방안 토론
   - 통합 전략 결정

5. [INTEGRATION]
   - 결과물 병합
   - aider가 최종 리팩토링
   - codex가 테스트 실행

6. [VERIFICATION]
   - gemini가 코드 리뷰
   - claude-code가 아키텍처 검증

7. [COMPLETION]
   - 결과 보고
   - 학습 데이터 업데이트
```

### 12.2 자동 결정 예시

```
상황: 라이브러리 선택이 필요함

1. [DETECTION] 결정 필요 상황 감지

2. [AI DISCUSSION]
   claude-code: "zustand를 추천, 가볍고 TypeScript 지원 우수"
   gemini: "jotai도 고려, 원자적 상태 관리에 적합"
   codex: "zustand에 동의, 기존 코드와 통합 용이"

3. [VOTING]
   claude-code: zustand (동의율: 높음)
   gemini: zustand (대안 검토 후 동의)
   codex: zustand (동의)

4. [DECISION]
   결과: zustand 선택 (100% 동의)

5. [EXECUTION]
   npm install zustand

6. [RECORD]
   decision_log.json에 기록
   사용자에게 결정 내용 보고
```

---

## 13. 이 규칙의 적용

### 13.1 즉시 적용

```yaml
immediate_enforcement:
  - 이 문서가 생성된 순간부터 적용
  - 모든 AI 세션에서 자동 로드
  - NCO-SUPREME-ORCHESTRATOR-MASTER.md에서 최우선 참조
  - 위반 시 즉시 제재
```

### 13.2 모든 AI 필수 준수

```
┌─────────────────────────────────────────────────────────────────────┐
│                                                                      │
│   🤖 claude-code  ✅ 준수 필수                                        │
│   🤖 gemini       ✅ 준수 필수                                        │
│   🤖 codex        ✅ 준수 필수                                        │
│   🤖 ollama       ✅ 준수 필수                                        │
│   🤖 copilot      ✅ 준수 필수                                        │
│   🤖 cursor-agent ✅ 준수 필수                                        │
│   🤖 aider        ✅ 준수 필수                                        │
│                                                                      │
│   위반 = P0 이슈 + 작업 무효화 + 재작업                                 │
│                                                                      │
└─────────────────────────────────────────────────────────────────────┘
```

---

## 변경 이력

| 버전 | 날짜 | 변경 내용 |
|------|------|----------|
| 1.0.0 | 2026-01-01 | 초기 버전 - 절대 협력 프로토콜 수립 |

---

**이 문서는 NCO 시스템의 최상위 규칙입니다.**
**모든 AI는 예외 없이 이 규칙을 준수해야 합니다.**
**협력 없이는 어떤 작업도 시작할 수 없습니다.**
