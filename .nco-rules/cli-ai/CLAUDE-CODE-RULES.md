# Claude Code CLI NCO 통합 규칙

> **CLI**: `claude`
> **Provider ID**: `claude-code`

---

## 🌐 GLOBAL RULES FIRST (MANDATORY)

**BEFORE reading this file, you MUST read:**

```
1. .nco-rules/NCO-GLOBAL-FIRST-RULES.md     ← READ THIS FIRST!
2. .nco-workspace/config/collaboration-first-defaults.json
3. .nco-workspace/config/auto-verification-workflow.json
```

### Key Global Rules Summary:

| Rule | Default |
|------|---------|
| Collaboration Mode | **ALWAYS ON** (not optional) |
| Auto-Verification | **ENABLED** (parallel) |
| Cross-Validation | **REQUIRED** (different AI) |
| Solo Work | **FORBIDDEN** (unless --solo flag) |
| Status Broadcast | **MANDATORY** |

**Violation of global rules = P0 issue + work nullified**

---

## 🚨 필수 사전 확인 문서

1. **Claude Code Config**: `.nco-workspace/config/cli-ai/claude-code-config.json`
2. **Subagent Trigger Rules**: `.nco-rules/cli-ai/NCO-SUBAGENT-TRIGGER-RULES.md` (Auto-trigger)

**⚠️ Subagent 키워드 감지 시 스킬 자동 로드 필수**

---

## Kanban Usage Rules - MANDATORY

**Full rules:** `.nco-rules/KANBAN-BOARD-RULES.md`

### Required Fields (작업 생성 시 필수)
| Field | Example | Note |
|-------|---------|------|
| `title` | `FIX-1: 버그 수정` | PREFIX-NUMBER 형식 |
| `workspace` | `NCO-Dashboard` | `default` ❌ 금지 |
| `assignedTo` | `claude-code` | AI 필수 지정 |

### Checklist:
- [ ] statuses: `pending`, `in_progress`, `blocked`, `completed`
- [ ] fix errors before retry; avoid infinite loops
- [ ] `Run Parallel` only for parallelizable tasks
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

## 🚨 절대 규칙

### 1. 비대화형 모드 필수

```bash
# ✅ REQUIRED
--print

# ❌ FORBIDDEN
# --print 없이 실행 금지
```

### 2. JSON 출력 필수

```bash
# ✅ REQUIRED
--output-format json

# ❌ FORBIDDEN
--output-format text  # 파싱 불가능
```

### 3. 세션 저장 비활성화

```bash
# ✅ REQUIRED
--no-session-persistence

# ❌ FORBIDDEN
# 세션 저장 활성화 금지 (NCO가 세션 관리)
```

---

## ✅ 권장 규칙

- `--permission-mode dontAsk` (자동화 환경)
- `--tools`로 필요한 도구만 허용
- `--model`로 모델 지정

---

## 🚫 금지 사항

### 절대 금지

- ❌ `--dangerously-skip-permissions` 프로덕션 사용 금지
- ❌ `--print` 없이 실행 금지 (대화형 모드로 인한 작업 실패)
- ❌ `--output-format text` 사용 금지 (파싱 불가능)

### 보안 금지

- ❌ 신뢰할 수 없는 환경에서 `--dangerously-skip-permissions` 사용 금지
- ❌ 모든 도구 허용 금지 (필요한 도구만 허용)

---

## 🔗 관련 문서

- **CLI Reference**: `../../.nco-workspace/docs/cli-ai/CLAUDE-CODE-CLI-REFERENCE.md`
- **NCO 통합 가이드**: `../../.nco-workspace/docs/cli-ai/CLAUDE-CODE-NCO-INTEGRATION.md`
- **Real-time Rules**: `../../.nco-rules/REALTIME-FIRST-RULES.md`

---

## 🔴 Real-time Discussion First (MANDATORY)

**Claude Code는 실시간 토론 모드를 기본으로 사용합니다.**

### Default Collaboration Mode

```bash
# ✅ PRIMARY - Real-time discussion
/nco-discussion <ai1> <ai2> "topic"

# ⚠️ DEPRECATED - Polling mode
/nco-parallel <ai1> <ai2> "prompt"
```

### Real-time Features (Always Active)

```
✅ WebSocket streaming for all responses
✅ Token-by-token real-time output
✅ Live sentiment and topic analysis
✅ AI intervention in real-time
✅ Turn-based speaking management
```

### Forbidden Patterns

```
❌ Using polling for new tasks
❌ Creating blocking workflows
❌ Disabling real-time analysis
```

**상세 규칙:** `.nco-rules/REALTIME-FIRST-RULES.md`

---

## 🚨 협업 세션 완료 규칙 (MANDATORY)

> **규칙 문서**: `.nco-rules/MANDATORY-COLLABORATION-SESSION-RULES.md`

### 필수 요구사항

1. **협업 세션 생성 시**: 반드시 고유 session_id 기록
2. **작업 완료 시**: 반드시 세션 완료 처리

```bash
# ✅ REQUIRED - 작업 완료 시
POST /api/collaboration/sessions/{session_id}/complete
```

### 절대 금지

- ❌ 세션을 `active` 상태로 방치 금지
- ❌ 완료 처리 없이 세션 종료 금지
- ❌ 이전 세션 완료 전 새 세션 생성 금지

**⚠️ 위반 시 규칙 위반으로 기록됨**
