# NCO Kanban Board Rules

**Priority**: P1 - REQUIRED
**Applies To**: All NCO AI providers
**Scope**: Task creation, execution, retry, grouping
**Last Updated**: 2026-01-08

---

## 1) Task Registration Rules (작업 등록 규칙)

### 1.1 Required Fields (필수 필드)

| Field | Type | Description | Example |
|-------|------|-------------|---------|
| `title` | string | **필수** - PREFIX-NUMBER 포함 | `WD-1: CSS URL 변환` |
| `workspace` | string | **필수** - 유효 워크스페이스 | `NCO-Dashboard` |
| `assignedTo` | AIProvider | **필수** - AI 지정 | `gemini` |
| `status` | string | **필수** - 초기값 `pending` | `pending` |

### 1.2 Optional Fields (선택 필드)

| Field | Type | Description | Example |
|-------|------|-------------|---------|
| `description` | string | 작업 상세/프롬프트 | `CSS URL 변환 구현` |
| `priority` | string | 우선순위 | `high` |
| `tags` | string[] | 실행 태그 | `['parallel']` |

### 1.3 Title Prefix Rules (제목 접두사)

| Prefix | Usage | Example |
|--------|-------|---------|
| `WD-N` | Web Downloader | `WD-1: CSS 변환` |
| `KP-N` | Kanban-Plan | `KP-1: 동기화` |
| `UI-N` | UI/UX | `UI-1: 다크모드` |
| `FIX-N` | 버그 수정 | `FIX-1: 누수 해결` |
| `FEAT-N` | 새 기능 | `FEAT-1: 알림` |
| `TEST-N` | 테스트 | `TEST-1: E2E` |
| `PERF-N` | 성능 | `PERF-1: 최적화` |
| `SEC-N` | 보안 | `SEC-1: XSS 방어` |

**Priority Prefix:** `**P0**`, `**P1**`, `**P2**`, `**P3**`
Example: `**P0** WD-1: CSS URL 변환`

---

## 2) Valid Workspaces (유효 워크스페이스)

### 2.1 Allowed Workspaces

| Workspace | Description |
|-----------|-------------|
| `NCO-Dashboard` | NCO Dashboard 프로젝트 |
| `nova-web` | Nova Web 프로젝트 |
| `Computer-Use` | Computer Use 프로젝트 |
| `test-global` | 글로벌 테스트 |
| `test-global-nco` | NCO 글로벌 테스트 |

### 2.2 Forbidden Workspaces (금지)

| Value | Reason |
|-------|--------|
| `default` | ❌ 사용 금지 - NCO에 없음 |
| `""` | ❌ 빈 문자열 금지 |
| `undefined` | ❌ 미정의 금지 |

---

## 3) Status Model (상태 모델)

### 3.1 Valid Statuses

| Status | Column | Description |
|--------|--------|-------------|
| `pending` | To Do | 대기 중 |
| `in_progress` | In Progress | 작업 중 |
| `blocked` | Blocked | 차단/에러 |
| `completed` | Completed | 완료 |

**Note:** `done`은 deprecated → `completed` 사용

### 3.2 Status Transitions

```
pending → in_progress → [Verification Phase] → completed
                ↓               ↓
            blocked     ←   blocked (Review Needed)
```

---

## 4) AI Provider Assignment (AI 할당)

### 4.1 Active Providers

| Provider | Score | Best For |
|----------|-------|----------|
| `claude-code` | 95 | 복잡한 구현 |
| `gemini` | 85 | 일반 작업 |
| `gemini-api` | 85 | API 작업 |
| `aider` | 82 | 코드 편집 |
| `cursor-agent` | 78 | IDE 통합 |
| `copilot` | 75 | 코드 완성 |
| `ollama` | 70 | 로컬 실행 |

### 4.2 All Providers Active

| Provider | Score | Notes |
|----------|-------|-------|
| `codex` | 83 | ✅ 재활성화 (2026-01-08) - `codex exec --json` 사용 |

**Note:** 모든 8개 AI 프로바이더 활성화 상태

---

## 5) Execution Modes (실행 모드)

### 5.1 Batch Execution

| Button | Behavior |
|--------|----------|
| **Run All To Do** | `pending` 작업 순차 실행 |
| **Run Parallel** | 병렬화 가능 작업만 동시 실행 |
| **Retry Errors** | `blocked` 작업 재시도 |

### 5.2 Parallelization Rules

**Parallel 허용:**
- `tags` contains `parallel` or `batch`
- `metadata.parallelizable: true`

**Sequential 강제:**
- `tags` contains `sequential`, `serial`, `exclusive`
- `metadata.parallelizable: false`
- `metadata.requires_gui: true`

---

## 6) Error Handling & Retry (에러 처리)

### 6.1 Rules

- **Do not loop retries.** Fix root cause first.
- Use **Retry Errors** only after fix applied.
- Fix → `pending` → re-run

### 6.2 Common Errors

| Error | Solution |
|-------|----------|
| Rate Limited | 대기 후 재시도 |
| Timeout | 작업 분할 |
| API Error | AI 변경 |

---

## 7) API Endpoints (API 엔드포인트)

### 7.1 Task CRUD

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/tasks` | 작업 목록 |
| POST | `/api/tasks` | 작업 생성 |
| PATCH | `/api/tasks/:id` | 작업 수정 |
| DELETE | `/api/tasks/:id` | 작업 삭제 |
| PATCH | `/api/tasks/:id/status` | 상태 변경 |

### 7.2 Create Task Request

```json
{
  "ai": "gemini",
  "prompt": "작업 설명",
  "task_name": "WD-1: CSS URL 변환",
  "workspace": "NCO-Dashboard"
}
```

---

## 8) Validation Checklist (검증 체크리스트)

작업 등록 전 확인:

- [ ] **Title에 PREFIX-NUMBER 포함?** (필수)
- [ ] **Workspace가 유효한 값?** (필수, `default` ❌ 금지)
- [ ] **AI Provider가 지정됨?** (필수, 활성화된 AI만)
- [ ] Status가 `pending`으로 시작?
- [ ] 병렬/순차 태그가 올바름?

**필수 필드 누락 시 생성 거부됩니다.**

---

## 9) Example Tasks (예제)

### 9.1 Simple Task

```typescript
{
  title: "WD-1: CSS URL 변환",
  workspace: "NCO-Dashboard",
  status: "pending",
  description: "CSS 내 상대 URL을 절대 URL로 변환",
  assignedTo: "gemini",
  priority: "high"
}
```

### 9.2 Critical Task

```typescript
{
  title: "**P0** SEC-1: XSS 방어 강화",
  workspace: "NCO-Dashboard",
  status: "pending",
  assignedTo: "claude-code",
  priority: "critical",
  tags: ["security", "sequential"]
}
```

---

## 11) 100% Implementation Workflow (완전 구현 워크플로우)

### 11.1 Verification Phase (검증 단계)
Tasks with `verificationCommand` in metadata automatically enter the Verification Phase.

1. **Implementation**: AI executes the task prompt.
2. **Auto-Transition**: Task stays `in_progress` but moves to `_phase: verification`.
3. **Verification**: Runner executes `verificationCommand` (e.g., `npm test`).
4. **Completion**:
   - **PASS**: Task moves to `completed`.
   - **FAIL**: Task moves to `blocked` with `Review Needed` badge.

### 11.2 Smart Error Handling (지능형 에러 처리)
- **Transient Errors** (Network, Rate Limit): Auto-retry with backoff (up to 3 times).
- **Fatal Errors** (Auth, Config): Immediately block task.
- **Verification Failures**: Block task and flag for manual review.

### 11.3 Manual Review Process (수동 리뷰)
Blocked tasks with `Review Needed` badge require human intervention:
- **Approve**: Force complete the task.
- **Reject & Fix**: Enter edit mode to fix prompt/code and retry.

---

## 12) Documentation Maintenance

When these rules change, update:
- `README.md`
- `CLAUDE.md`, `GEMINI.md`
- `.nco-rules/*` and `.nco-rules/cli-ai/*`
- `docs/kanban-usage.md`

---

**Version History:**

| Version | Date | Changes |
|---------|------|---------|
| 3.0 | 2026-01-24 | Added 100% Implementation Workflow (Verification, Auto-Retry, Review) |
| 2.0 | 2026-01-08 | Extended registration rules, workspace validation |
| 1.0 | 2026-01-02 | Initial version |
