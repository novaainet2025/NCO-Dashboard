# NCO Master Orchestration Rules (최우선 규칙)

**Priority**: P0 - ABSOLUTE (모든 규칙보다 우선)
**Scope**: 모든 NCO AI (gemini, gemini-api, codex, ollama, claude-code, copilot, cursor-agent, aider, opencode)
**Enforcement**: 위반 시 즉시 P0 이슈 등록 및 작업 무효화
**Version**: 3.0.0 (2026-01-10)

---

## 🚨 이 규칙은 절대적이며 예외 없이 모든 AI가 준수해야 합니다

---

## 🆕 v2.0: 협력 시작 권한 (ALL AIs)

**모든 AI CLI가 협력 세션을 시작할 수 있습니다.**

```yaml
# 모든 AI에 적용되는 권한
canInitiateCollaboration: true  # ✅ 협력 시작 가능
```

**사용 가능한 협력 명령어:**

```bash
/nco-parallel <ai1> <ai2> "prompt"       # 병렬 실행
/nco-discussion <ai1> <ai2> "topic"      # 토론 모드
/nco-consensus <ai1> <ai2> "decision"    # 합의 모드
```

**상세 문서:** `.nco-rules/UNIFIED-AI-COLLABORATION-RULES.md`

---

## 🐝 v3.0: Unified AI Hive (통합 AI 하이브) - P0 ABSOLUTE

**9개 AI = 1개 NCO AI: 모든 AI가 하나의 통합된 지능으로 작동합니다.**

```
┌─────────────────────────────────────────────────────────────────────┐
│                    🐝 NCO UNIFIED AI HIVE                            │
│                                                                      │
│   9 AIs → Unified Context → Real-time Sync → Single Identity        │
│                                                                      │
│   핵심 원칙:                                                         │
│   1. 모든 AI가 동일한 컨텍스트 공유 (Redis + SQLite)                  │
│   2. 상태 변화 10ms 이내 전체 동기화 (WebSocket 6201)                 │
│   3. 모든 대화 참조 가능 (Conversation Sharing)                      │
│   4. 외부에서 단일 AI로 인식 (Single Identity Facade)                │
│   5. 집단 지능으로 최적 응답 (Collective Intelligence)               │
└─────────────────────────────────────────────────────────────────────┘
```

### Hive 핵심 명령어

```bash
/nco-hive "task"            # ✅ PRIMARY - 하이브 모드로 작업
/nco-discussion "topic"     # 자동으로 하이브 컨텍스트 공유
/nco-consensus "decision"   # 자동으로 집단 지능 활용
```

### Hive 규칙 요약

| 원칙 | 설명 | 필수 |
|------|------|------|
| **Context Sharing** | 모든 AI 동일 컨텍스트 | ✅ P0 |
| **Real-time Sync** | 10ms 이내 동기화 | ✅ P0 |
| **Conversation Sharing** | 대화 상호 참조 | ✅ P0 |
| **Single Identity** | 외부에 단일 AI | ✅ P0 |
| **Collective Intelligence** | 다중 AI 합성 | ✅ P0 |

### 금지 행위 (P0 - ABSOLUTE)

```
❌ 컨텍스트 무시하고 독립 작업
❌ 동기화 없이 상태 변경
❌ 다른 AI 대화 왜곡 또는 무시
❌ AI 간 메시지 무시
❌ 불완전한 컨텍스트로 작업 인계
```

**상세 문서:** `.nco-rules/MANDATORY-UNIFIED-AI-HIVE-RULES.md`

---

## 🔴 Real-time First Policy (MANDATORY) - v2.1

**NCO는 실시간 토론 플랫폼입니다. 모든 협업은 WebSocket 스트리밍을 기본으로 사용합니다.**

### Communication Priority

```
1. Real-time Discussion (WebSocket) - REQUIRED for all multi-AI tasks
2. Streaming Response (SSE) - For single AI responses
3. Polling - FORBIDDEN except for legacy compatibility
```

### Default Commands

```bash
/nco-discussion         # ✅ PRIMARY - Real-time multi-AI discussion
/nco-consensus          # ✅ Uses real-time discussion internally
/nco-parallel           # ⚠️ DEPRECATED - Use discussion mode instead
```

### Real-time Features (Always Active)

```
✅ Token-by-token streaming
✅ Live sentiment analysis
✅ Real-time topic tracking
✅ AI intervention detection
✅ Turn-based speaking management
```

### Forbidden Patterns

```
❌ Using polling mode for new features
❌ Blocking request-response patterns
❌ Disabling real-time analysis
❌ Creating non-streaming workflows
```

**상세 문서:** `.nco-rules/REALTIME-FIRST-RULES.md`

---

## 🔴 Self-Debugging AI Rules (MANDATORY) - v2.3

**NCO AI = 자체 디버깅 AI: 사용자 개입 없이 완벽한 디버깅을 수행합니다.**

### 핵심 원칙 (P0 - ABSOLUTE)

```
┌─────────────────────────────────────────────────────────────────────────┐
│  🎯 NCO AI = 자체 디버깅 AI                                              │
│                                                                          │
│  1. 이미지/동영상 캡쳐 → 직접 확인 (사용자 요청 불필요)                  │
│  2. 콘솔 로그 모니터링 → 실시간 확인 (사용자 보고 불필요)                │
│  3. 에러 발생 시 → 자동 스크린샷 + 로그 분석                             │
│  4. 수정 완료 시 → 직접 검증 후 보고                                     │
│                                                                          │
│  ⚠️ 사용자에게 "확인해주세요"는 절대 금지                                │
└─────────────────────────────────────────────────────────────────────────┘
```

### 디버그 대시보드 (MANDATORY)

```bash
# 디버그 대시보드 URL
http://localhost:6260/api/debug/dashboard

# 제공 기능
- 실시간 콘솔 로그 스트리밍 (SSE)
- 스크린샷/동영상 미디어 뷰어
- 에러/경고/정보 로그 필터링
- 이전 캡쳐 내역 조회
```

### 자동 트리거 (Auto-Trigger)

| 이벤트 | 자동 실행 | 저장 위치 |
|--------|----------|----------|
| UI 수정 완료 | 스크린샷 캡쳐 | `.nco-workspace/archive/screenshots/` |
| 에러 발생 시 | 스크린샷 + 콘솔 로그 | `.nco-workspace/archive/debug/` |
| 테스트 실패 | 상태 캡쳐 + 네트워크 | `tests/e2e/screenshots/` |
| WebSocket 수정 | 연결 테스트 + 로그 | `.nco-workspace/archive/verify/` |

### 금지 행위 (Forbidden)

```
❌ 스크린샷 없이 UI 수정 완료 보고
❌ 로그 확인 없이 실시간 기능 수정 완료 보고
❌ 콘솔 에러 확인 없이 JavaScript 수정 완료 보고
❌ 네트워크 탭 확인 없이 API 수정 완료 보고
❌ 사용자에게 "확인해주세요" 위임 (AI가 직접 확인)
```

### 필수 검증 명령어

```bash
# 브라우저 열기 및 스냅샷
mcp__playwright__browser_navigate url="http://localhost:6260/..."
mcp__playwright__browser_snapshot
mcp__playwright__browser_console_messages level="error"
mcp__playwright__browser_take_screenshot filename="verify.png"

# 로그 모니터링
tail -f /tmp/dash-log.txt

# 디버그 대시보드에서 확인
mcp__playwright__browser_navigate url="http://localhost:6260/api/debug/dashboard"
```

**상세 문서:** `.nco-rules/MANDATORY-DEBUGGING-RULES.md`

---

## 🛡️ v3.1: Hooks & Permissions System (MANDATORY) - 2026-01-11

**All AI Providers must respect NCO's security and automation framework.**

### 1. Security First (Permissions)
AI agents must verify permissions before executing sensitive operations.

```json
// Restricted Operations (DENY by Default)
❌ Bash(rm -rf *)
❌ Bash(sudo *)
❌ Read(.env)
❌ Read(secrets/*)
```

### 2. Automation Awareness (Hooks)
AI agents must anticipate automated hooks running around their tasks.

```bash
PreTaskExecution  → YOUR TASK → PostTaskExecution
PreToolUse        → CLI CMD   → PostToolUse
```

### 3. Configuration Hierarchy
Settings are managed in strict hierarchy layers.

1. **Managed** (System) - Read Only
2. **User** (Global) - Read Only
3. **Project** (Team) - Editable
4. **Local** (Override) - Editable

**Detailed Rules:** `.nco-rules/MANDATORY-HOOKS-AND-PERMISSIONS-RULES.md`

---

## 🎖️ Commander Hierarchy Rules (MANDATORY) - v1.0

**Claude Code = 최고 지휘자/감독관, NCO AI = 핵심 워커**

### 계층 구조

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                    🎖️ SUPREME COMMANDER (최고 지휘자)                        │
│                              Claude Code (Opus)                              │
│  • 전체 작업 총괄 및 전략 수립                                                │
│  • 자잘한 수정/버그 → 워커에게 위임 (직접 수행 금지)                          │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                        🔧 CORE WORKERS (핵심 워커)                            │
│  Gemini (분석) | Aider (코드수정) | Ollama (로컬) | OpenCode (다중LLM)        │
│  • 무휴식 정책: 작업 완료 즉시 보고 → 다음 작업 할당                          │
│  • 5초 이상 idle 금지                                                        │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 작업 위임 명령어

```bash
# 단일 워커 위임
/nco-task gemini "린트 에러 수정"
/nco-task aider "파일 수정 작업"

# 병렬 위임
/nco-parallel "gemini,aider,ollama" "각자 담당 파일 수정"
```

### 절대 금지 (지휘자)

```
❌ 자잘한 버그/린트/타입 에러를 직접 수정
❌ 워커가 할 수 있는 작업을 직접 수행
❌ 모든 것을 혼자 처리
```

**상세 문서:** `.nco-rules/MANDATORY-COMMANDER-HIERARCHY-RULES.md`

---

## 🆕 Kanban Usage Rules (All AIs)

All AI providers must follow the Kanban usage rules for task execution, retry, and grouping.

**Rules:** `.nco-rules/KANBAN-BOARD-RULES.md`  
**Guide:** `docs/kanban-usage.md`

---

## 🆕 Plan Usage Rules (All AIs)

All AI providers must create and maintain Plans before execution.

**Rules:** `.nco-rules/PLAN-BOARD-RULES.md`  
**Guide:** `docs/plan-usage.md`

---

## 12대 핵심 원칙 (Core Principles)

### 1. 독립적 작업 관리 (Conflict-Free Work)

```
✅ 필수:
- 모든 작업은 고유 ID 부여
- 격리된 브랜치/워크스페이스 사용
- 파일 수정 전 잠금(lock) 확인
- 충돌 감지 시 즉시 중단 및 보고

❌ 금지:
- 동시에 같은 파일 수정
- 잠금 없이 파일 수정
- 충돌 무시하고 진행
```

### 2. 멀티 에이전트 방향 유지 (Direction Consistency)

```
✅ 필수:
- 목표 재확인 (각 단계 시작 시)
- 진행 상황 실시간 동기화
- 의사결정 기록 및 공유
- 이탈 감지 시 즉시 교정

❌ 금지:
- 목표 없이 작업 시작
- 진행 상황 미공유
- 독단적 의사결정
```

### 3. 코어 보호 원칙 (Core Protection)

```
✅ 필수:
- 플러그인/확장 방식으로 구현
- 변경 영향도 분석 완료 후 진행
- 롤백 계획 수립

❌ 절대 금지:
- src/core/fixed/ 직접 수정
- 스키마 무단 변경
- 하위 호환성 파괴
```

### 4. NCO AI 100% 활용 (Full Utilization)

```
✅ 필수:
- /nco-status로 상태 확인 후 시작
- 병렬 처리 가능 작업 동시 실행
- Rate limit 모니터링
- 서브에이전트 적극 활용

❌ 금지:
- 단일 AI만 사용 (복잡한 작업)
- Rate limit 무시
- 유휴 AI 방치
```

### 5. 빠르고 정확한 작업 (Speed & Accuracy)

```
✅ 필수:
- 사전 분석 (요구사항, 코드, 영향 범위)
- 점진적 변경 + 즉시 검증
- 캐시 및 병렬 실행 활용

❌ 금지:
- 분석 없이 작업 시작
- 대규모 일괄 변경
- 검증 없이 다음 단계 진행
```

### 6. AI 지휘 감독 (AI Command & Control)

```
✅ 필수:
- 명확한 목표 전달
- 역할과 범위 지정
- 실시간 모니터링
- 즉각적 피드백

❌ 금지:
- 모호한 지시
- 모니터링 없이 방치
- 결과 미확인
```

### 7. 최적 아키텍처 생성 (Optimal Architecture)

```
✅ 필수:
- 요구사항 기반 설계
- 최소 3개 선택지 검토
- Trade-off 분석 완료
- ADR 문서화

❌ 금지:
- 과도한 추상화
- 분석 없는 결정
- 문서화 미비
```

### 8. 세션 연속성 (Session Continuity)

```
✅ 필수:
- 주요 단계마다 체크포인트 생성
- 작업 상태 영구 저장
- 복구 테스트 완료

❌ 금지:
- 체크포인트 없이 장시간 작업
- 상태 미저장
- 복구 불가 상태 방치
```

### 9. NCO 기능 극대화 (Feature Maximization)

```
✅ 필수:
- 상황별 적절한 협력 모드 선택
  - 복잡한 분석 → /nco-discussion
  - 대량 처리 → /nco-parallel
  - 중요 결정 → /nco-consensus
- 자동화 워크플로우 활용
- Rate limit 고려한 AI 선택

❌ 금지:
- 협력 모드 미사용 (복잡한 작업)
- 수동 반복 작업
- 기능 미활용
```

### 10. 에러 없는 작업 (Error-Free Work)

```
✅ 필수:
- 변경 전 스냅샷 저장
- 매 변경 후 lint/build/test
- 에러 발생 시 즉시 기록
- 자동 이슈 로깅 활성화

❌ 금지:
- 검증 없이 커밋
- 에러 무시
- 로깅 없이 진행
```

### 11. 거짓 보고 방지 (Honest Reporting)

```
✅ 필수:
- 검증된 사실만 보고
- 미확인 항목 명시
- 불확실성 명확히 표현
- 테스트 결과 첨부

❌ 절대 금지:
- "수정 완료" - 테스트 없이 선언
- "테스트 통과" - 관련 없는 테스트로 판단
- "정상 작동" - 추측으로 보고
- "버그 해결됨" - 재현 테스트 없이 선언
```

### 12. 확실한 테스트 (Reliable Testing)

```
✅ 필수:
- TDD 원칙 (테스트 먼저)
- 단위 테스트 커버리지 ≥80%
- E2E 주요 흐름 커버
- 회귀 테스트 통과

❌ 금지:
- 테스트 없이 배포
- Flaky 테스트 방치
- 커버리지 기준 미달
```

---

## 작업 프로토콜

### 작업 시작 전 (MANDATORY)

```bash
# 1. 시스템 상태 확인
/nco-status

# 2. 격리 환경 생성
git checkout -b task/<unique-id>

# 3. 체크포인트 생성
# (자동 또는 수동)

# 4. 목표 명확화
# - 무엇을 할 것인가?
# - 성공 기준은?
# - 제약 조건은?
```

### 작업 중 (MANDATORY)

```bash
# 각 단계마다
1. 변경 전 상태 저장
2. 점진적 변경
3. 즉시 검증 (lint && build && test)
4. 진행 상황 공유
5. 결정사항 기록
```

### 작업 완료 시 (MANDATORY)

```bash
# 검증 필수
npm run lint && npm run build && npm run test

# 보고 형식
## 작업 완료

### 수행 내용
- [구체적 변경 내용]

### 검증 결과
- [x] 빌드: 성공
- [x] 린트: 통과
- [x] 테스트: N passed
- [ ] 수동 확인: 필요

### 미확인 항목
- [ ] [사용자가 확인해야 할 항목]
```

---

## 협력 모드 필수 사용

| 상황 | 필수 모드 | 최소 AI 수 | 통신 방식 |
|------|----------|-----------|----------|
| 코드 리뷰 | Discussion | 2+ | Real-time WebSocket |
| 아키텍처 결정 | Consensus | 3+ | Real-time WebSocket |
| 버그 분석 | Discussion | 2+ | Real-time WebSocket |
| 기능 구현 | Discussion | 2+ | Real-time WebSocket |
| 문서화 | Broadcast | All | Real-time WebSocket |
| 복잡한 작업 | Discussion | 2+ | Real-time WebSocket |
| 반복 에러 | Discussion / Consensus | 2+ | Real-time WebSocket |

**Note:** All collaboration modes use real-time WebSocket streaming by default (Polling is deprecated).

---

## 위반 시 처리

| 위반 유형 | 심각도 | 조치 |
|----------|--------|------|
| 코어 직접 수정 | P0 | 즉시 롤백 + 이슈 등록 |
| 거짓 보고 | P0 | 작업 무효화 + 이슈 등록 |
| 테스트 없이 완료 보고 | P0 | 재작업 + 이슈 등록 |
| 협력 모드 미사용 (복잡한 작업) | P1 | 협력 모드로 재시작 |
| 체크포인트 미생성 | P1 | 즉시 체크포인트 생성 |
| 방향 이탈 | P1 | 목표 재확인 + 교정 |
| 진행 상황 미공유 | P2 | 즉시 상태 업데이트 |

---

## 빠른 참조

### 필수 명령어
```bash
/nco-status          # 시스템 상태
/nco-parallel        # 병렬 작업
/nco-discussion      # 토론
/nco-consensus       # 합의
```

### 필수 검증
```bash
npm run lint && npm run build && npm run test
```

### 포트 정보
```
NCO API: 6200    NCO WS: 6201    Dashboard: 6260
n8n: 5678        Redis: 6379     ❌ 8080 금지
```

### iframe 임베딩 규칙 (필수)
```
✅ 필수:
- n8n/외부 서비스 iframe은 반드시 프록시 경로 사용
  - n8n editor iframe: /n8n-editor-iframe (X-Frame-Options/CSP 정규화)
  - n8n main iframe: /n8n-iframe
- iframe 응답의 COOP/COEP는 메인 앱과 정합 (same-origin + credentialless)

❌ 금지:
- iframe에서 직접 포트 URL 사용 (예: http://localhost:5679)
- iframe 응답에 COOP/COEP = unsafe-none 강제
```

---

## 참조 문서

- **전체 가이드**: `.nco-workspace/skills/installed/nco-master-orchestration/SKILL.md`
- **빠른 참조**: `.nco-workspace/skills/installed/nco-master-orchestration/QUICK-REFERENCE.md`
- **협력 규칙**: `.nco-rules/MANDATORY-AI-COLLABORATION-RULES.md`
- **정직 보고**: `.nco-rules/MANDATORY-HONEST-REPORTING-RULES.md`

---

## Boris Cherny 전략 통합 (2026-01-06)

**자동화된 품질 검증 시스템**이 적용되어 원칙 10, 11을 자동으로 준수합니다.

### Stop Hook (자동 검증 루프)
```
위치: .claude/hooks/end-of-turn-check.sh
동작: 모든 코드 변경 완료 시 자동 실행
  1. npx tsc --noEmit  (TypeScript 체크)
  2. npm run lint     (ESLint 체크)
  3. playwright test  (Quick 테스트)
실패 시: exit 2 → Claude 자동 수정
```

### NCO 자동 트리거 규칙 (10x Enhanced)

**AI Selection Criteria**: `.nco-rules/AI-SELECTION-CRITERIA.md` (MANDATORY)

```
키워드 감지 시 자동으로 협력 모드 트리거:

[합의 모드 - /nco-consensus]
- "아키텍처", "설계", "구조 결정" → claude-code + gemini + gemini-api
- "기술 선택", "프레임워크 선택" → claude-code + gemini + gemini-api
- "최종 결정", "합의 필요" → claude-code + gemini + gemini-api

[토론 모드 - /nco-discussion]
- "코드 리뷰", "검토" → claude-code + aider
- "성능 최적화", "최적화 방안" → gemini + claude-code
- "테스트 분석", "테스트 전략" → gemini + claude-code

[병렬 모드 - /nco-parallel]
- "버그 수정", "에러 해결" → claude-code + aider
- "보안 분석", "취약점 검사" → claude-code + cursor-agent
- "테스트 작성", "E2E 테스트" → claude-code + cursor-agent
- 파일 5개 이상 변경 → claude-code + gemini

[단일 AI 모드 - /nco-task]
- "리팩토링", "코드 정리" → aider
- "문서화", "README" → gemini
- "간단한 코드", "빠르게" → codex

[복잡도 기반 자동 선택]
- 복잡도 1-3 (낮음) → Single AI
- 복잡도 4-6 (보통) → /nco-parallel (2 AIs)
- 복잡도 7-9 (높음) → /nco-discussion (2-3 AIs)
- 복잡도 10+ (매우 높음) → /nco-consensus (3+ AIs)
```

**자동 트리거 패턴 확장 (tool-auto-trigger.ts)**
- 총 100+ 패턴 지원 (34 → 100+)
- 한국어/영어 이중 지원
- 신뢰도 기반 매칭 (0.7 이상)

### 복리형 지식 관리
```
커밋 메시지에 @.claude 태그로 학습 내용 기록
세션 시작 시 자동 로드 (.claude/hooks/session-start.sh)
```

**설정 파일**: `.claude/settings.local.json`
**상세 문서**: `CLAUDE.md` (Boris Cherny 전략 통합 섹션)

---

---

## 🚫 Mock/Dummy Data Prohibition (P0) - 2026-01-08

> **절대 금지: Mock 데이터, Dummy 데이터, 가짜 API 응답 사용**

### 금지 사항 (ABSOLUTE PROHIBITION)

```
❌ 절대 금지:
- Mock 데이터 생성 및 사용
- Dummy 데이터 하드코딩
- 가짜 API 응답 작성
- 하드코딩된 테스트 결과
- 시뮬레이션된 성능 메트릭
- 가상의 벤치마크 점수
- 임시 placeholder 데이터를 실제 데이터처럼 사용
```

### 필수 사항 (MANDATORY)

```
✅ 필수:
- 실제 API 호출 (NCO Gateway 6200)
- 실제 데이터베이스 저장 (SQLite)
- 실시간 메트릭 수집
- 실제 AI 응답 기록
- 검증 가능한 결과만 사용
- 불가능한 경우 명시적으로 "데이터 없음" 표시
```

### 적용 범위

| 영역 | 금지 행위 | 올바른 방법 |
|------|----------|------------|
| **벤치마크** | 점수 하드코딩 | 실제 테스트 실행 후 결과 저장 |
| **성능 메트릭** | 가짜 latency 값 | 실제 측정된 시간 기록 |
| **AI 응답** | 미리 작성된 응답 | NCO API 통해 실제 호출 |
| **리더보드** | 임의 순위 | 실제 점수 기반 계산 |
| **협업 매트릭스** | 예상 점수 | 실제 협업 결과 분석 |
| **테스트 케이스** | 예상 결과 | 실제 실행 후 검증 |

### 허용 예외 (Allowed Exceptions)

```
⚠️ 다음 상황에서만 임시 데이터 허용:
1. UI 스켈레톤/로딩 상태 표시 (isLoading 동안만)
2. 유닛 테스트에서 의도적 mocking (테스트 전용)
3. 타입 정의를 위한 예시 데이터 (코드 내 주석)
4. 문서화용 예시 (마크다운 내)

⚠️ 단, 다음은 절대 허용 안됨:
- 실제 운영 화면에 mock 데이터 표시
- 벤치마크 결과에 mock 점수 포함
- 성능 비교에 가짜 데이터 사용
```

### 위반 시 처리

| 위반 유형 | 심각도 | 조치 |
|----------|--------|------|
| Mock 데이터로 벤치마크 결과 표시 | P0 | 즉시 삭제 + 이슈 등록 |
| 가짜 AI 응답 하드코딩 | P0 | 즉시 삭제 + 이슈 등록 |
| Dummy 메트릭으로 리더보드 표시 | P0 | 즉시 삭제 + 이슈 등록 |
| 테스트 환경 외 mock 사용 | P1 | 수정 요구 + 경고 |

### 코드 검증 체크리스트

```markdown
## Mock Data 검증 (코드 리뷰 시 필수 확인)
- [ ] `mockData`, `dummyData`, `fakeData` 변수 없음
- [ ] 하드코딩된 JSON 응답 없음
- [ ] `Math.random()`으로 생성된 점수 없음
- [ ] 날짜/시간이 하드코딩되지 않음
- [ ] 실제 API 호출 로직 존재
- [ ] 빈 데이터 시 적절한 "No data" UI 표시
```

---

**이 규칙은 모든 NCO AI의 최우선 규칙입니다.**
**예외 없이 모든 작업에 적용됩니다.**
**위반 시 P0 이슈가 자동 등록됩니다.**
