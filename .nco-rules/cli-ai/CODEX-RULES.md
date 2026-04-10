# Codex CLI NCO 통합 규칙

> **CLI**: `codex`
> **Provider ID**: `codex`
> **규칙 버전**: 1.0.0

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

1. **Codex Config**: `.nco-workspace/config/cli-ai/codex-config.json`
2. **Subagent Trigger Rules**: `.nco-rules/cli-ai/NCO-SUBAGENT-TRIGGER-RULES.md` (Auto-trigger)

**⚠️ Subagent 키워드 감지 시 스킬 자동 로드 필수**

---

## Kanban Usage Rules

Follow Kanban execution and grouping rules:
- `.nco-rules/KANBAN-BOARD-RULES.md`
- `docs/kanban-usage.md`

Checklist:
- [ ] statuses: `pending`, `in_progress`, `blocked`, `completed`
- [ ] fix errors before retry
- [ ] `Run Parallel` only for eligible tasks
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

## 🚨 절대 규칙 (MANDATORY)

### 1. 샌드박스 필수 사용

```bash
# ✅ REQUIRED
--sandbox workspace-write

# ❌ FORBIDDEN
--dangerously-bypass-approvals-and-sandbox
--sandbox danger-full-access  # 프로덕션 금지
```

### 2. JSON 출력 필수

```bash
# ✅ REQUIRED
--json

# ❌ FORBIDDEN
# JSON 출력 없이 실행 금지 (파싱 불가능)
```

### 3. 작업 디렉토리 지정 필수

```bash
# ✅ REQUIRED
-C, --cd "$WORKSPACE_DIR"

# ❌ FORBIDDEN
# 작업 디렉토리 없이 실행 금지
```

---

## ✅ 권장 규칙

### 1. 승인 정책

```bash
# ✅ RECOMMENDED
--ask-for-approval on-request

# ⚠️ CONDITIONAL
--ask-for-approval never  # 신뢰 환경에서만
```

### 2. 모델 지정

```bash
# ✅ RECOMMENDED
-m, --model "o3"  # 또는 적절한 모델

# ⚠️ OPTIONAL
# 모델 미지정 시 기본 모델 사용
```

### 3. 색상 제거

```bash
# ✅ RECOMMENDED
--color never  # 파싱 용이

# ⚠️ OPTIONAL
--color auto  # 기본값
```

---

## 📋 실행 패턴 규칙

### 기본 실행 패턴 (MANDATORY)

```bash
codex exec \
  --json \
  --sandbox workspace-write \
  --ask-for-approval on-request \
  -C "$WORKSPACE_DIR" \
  "$PROMPT"
```

### 코드 리뷰 패턴

```bash
codex review \
  --uncommitted \
  "$REVIEW_INSTRUCTIONS"
```

---

## 🔒 보안 규칙

### 금지 사항

1. ❌ `--dangerously-bypass-approvals-and-sandbox` 절대 사용 금지
2. ❌ `--sandbox danger-full-access` 프로덕션 사용 금지
3. ❌ 워크스페이스 외부 디렉토리 접근 금지 (필요시 `--add-dir` 사용)

### 필수 사항

1. ✅ 항상 샌드박스 사용
2. ✅ 최소 권한 원칙 적용
3. ✅ 워크스페이스 경로 검증

---

## 📊 에러 처리 규칙

### Exit Code 처리

- `0`: 성공
- `1`: 실패
- 기타: 에러

### JSON 파싱

- ✅ JSONL 형식으로 파싱
- ✅ 각 라인을 개별 이벤트로 처리
- ✅ 에러 이벤트 감지 및 처리

---

## 🔗 관련 문서

- **CLI Reference**: `../../.nco-workspace/docs/cli-ai/CODEX-CLI-REFERENCE.md`
- **NCO 통합 가이드**: `../../.nco-workspace/docs/cli-ai/CODEX-NCO-INTEGRATION.md`
- **설정 파일**: `../../.nco-workspace/config/cli-ai/codex-config.json`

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
