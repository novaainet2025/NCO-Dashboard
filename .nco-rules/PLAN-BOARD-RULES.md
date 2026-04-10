# NCO Plan Board Rules

**Priority**: P1 - REQUIRED
**Applies To**: All NCO AI providers
**Scope**: Planning, AI distribution, task linkage, sync
**Version**: 2.0.0 (2026-01-08)

---

## 1. Plan Purpose

Every significant task group should start with a Plan:
- Define objectives before execution
- Document AI distribution and collaboration mode
- Create traceable task linkages
- Enable real-time status monitoring

---

## 2. Required Fields

### Core Fields (Mandatory)

| Field | Type | Description |
|-------|------|-------------|
| `workspace` | string | Workspace name (e.g., `nco-dashboard`) |
| `title` | string | Plan title |
| `sessionId` | string | Session identifier |
| `sessionName` | string | Human-readable session name |

### Content Fields (Recommended)

| Field | Description |
|-------|-------------|
| `spec` | Objectives, specifications, requirements |
| `skills` | Required skills, tools, technologies |
| `aiPlan` | AI provider distribution and roles |
| `artifacts` | Expected outputs/deliverables |
| `taskPlan` | Detailed task list (parseable for task creation) |

### Linkage Fields

| Field | Description |
|-------|-------------|
| `taskSources` | Array of task systems (`kanban`, `task-master`, etc.) |
| `taskIds` | Array of linked task IDs |

### Collaboration Fields (Required)

| Field | Description |
|-------|-------------|
| `collaboration` | Object defining mode and participants |
| `collaboration.mode` | `discussion`, `parallel`, or `consensus` |
| `collaboration.participants` | Array of AI providers |
| `collaboration.discussionId` | ID of the mandatory discussion |

---

## 3. Task Linkage & Sync

### Linking Tasks

Plans must link to task systems for status tracking:

```json
{
  "taskSources": ["kanban", "task-master"],
  "taskIds": ["task-001", "task-002", "task-003"]
}
```

### Status Sync

Status is derived from linked tasks:
- All `completed` -> Plan is `completed`
- Any `in_progress` -> Plan is `in_progress`
- Any `blocked` -> Plan is `blocked`
- Otherwise -> Plan is `pending`

### Sync Commands

| Action | API Endpoint | Method |
|--------|--------------|--------|
| Task sync | `/api/plans` | GET (refresh) |
| Claude sync | `/api/plans/sync` | POST |
| Push to Claude | `/api/plans/sync/push/{id}` | POST |
| Pull from Claude | `/api/plans/sync/pull/{filename}` | GET |

---

## 4. Collaboration Metadata

Plan must document the collaboration strategy:

### AI Distribution

```markdown
## AI Distribution

Primary: claude-code
- Architecture decisions
- Complex implementations

Support: gemini, cursor-agent
- Subtask implementation
- Documentation
```

### Collaboration Mode

| Mode | Command | When to Use |
|------|---------|-------------|
| Parallel | `/nco-parallel` | Independent tasks |
| Discussion | `/nco-discussion` | Architecture, design |
| Consensus | `/nco-consensus` | Critical decisions |

### Execution Order

```markdown
## Execution Order

Sequential:
1. Design (claude-code) -> 2. Implement (gemini) -> 3. Review (cursor-agent)

Parallel:
- Tests + Documentation (concurrent)
```

---

## 5. Task Plan Format

Write tasks in `taskPlan` for automatic parsing:

### Supported Formats

```markdown
# Numbered (sequential)
1. Analyze requirements (claude-code) P0
2. Design architecture (claude-code) P1
3. Implement features (gemini) P2

# Checklist (non-sequential)
- [ ] Write unit tests (aider)
- [ ] Create documentation (cursor-agent)

# Priority markers
P0: Critical security fix
P1: Core feature
P2: Enhancement
```

### AI Assignment Syntax

```markdown
Task name (ai-provider-name)
```

---

## 6. Task Registration (Auto Task Creation)

Plan을 Kanban에 등록하면 `taskPlan`에서 자동으로 Task를 생성합니다.

### Register to Kanban

```bash
POST /api/plans/{id}/register/kanban
{
  "selectedTaskIndices": [1, 2, 3],
  "defaultAI": "claude-code",
  "aiAssignments": { "1": "claude-code", "2": "gemini", "3": "aider" }
}
```

### Auto-Creation Result

```json
{
  "success": true,
  "target": "kanban",
  "createdTaskIds": ["task-001", "task-002", "task-003"],
  "totalCreated": 3
}
```

### What Gets Created

| Plan Field | Task Field |
|------------|------------|
| Task title from `taskPlan` | `title` |
| Task description | `prompt` |
| `aiAssignments[index]` | `ai` (assigned provider) |
| `plan.workspace` | `workspace` |
| Priority from `(P0/P1/P2)` | `priority` |
| `plan.sessionId` | `sessionId` |

### After Registration

- Plan's `taskIds` is automatically updated with created task IDs
- Plan's `taskSources` includes `"kanban"`
- Task execution syncs status back to Plan

### Register to Task Master

```bash
POST /api/plans/{id}/register/taskmaster
{
  "selectedTaskIndices": [1, 2, 3],
  "projectName": "Project Name",
  "executionMode": "manual"
}
```

---

## 7. Execution

### Start Execution

```bash
POST /api/plans/{id}/execute
{
  "mode": "sequential",  // or "parallel"
  "defaultAI": "claude-code"
}
```

### Execution Modes

| Mode | Description |
|------|-------------|
| `sequential` | One task at a time |
| `parallel` | Up to 4 concurrent tasks |

### Execution Enforcement

1. **Mandatory Discussion**: Execution is BLOCKED if `collaboration.discussionId` is missing.
2. **Multi-AI Rule**: Single-AI execution is FORBIDDEN for complex plans.
   - Exception: Trivial tasks (one-shot).
3. **Error Loop**:
   - If error occurs -> Status = `blocked`
   - Auto-trigger analysis discussion
   - Fix -> Retry (Max 3 retries) -> If fail, escalate to human.

### Monitoring

| Action | API Endpoint |
|--------|--------------|
| Status | `GET /api/plans/executions/{executionId}` |
| Cancel | `POST /api/plans/executions/{executionId}/cancel` |

---

## 8. Retry Policy

- **No infinite retries**: Max 3 attempts per task
- **Fix before retry**: Address root cause
- **Document failures**: Record why task failed
- **Mandatory Discussion on Failure**: If a task fails, a discussion MUST be triggered to analyze the root cause before retrying.

---

## 9. Plan Status

| Status | Description |
|--------|-------------|
| `pending` | Not started |
| `in_progress` | Work ongoing |
| `blocked` | Issue preventing progress |
| `completed` | All tasks done |
| `failed_verification` | Verification stage failed |

### Manual Override

- **Reactivate**: Force plan back to `pending`
- **Complete**: Manually mark as `completed`

---

## 10. Documentation Maintenance

When Plan rules change, update:

| File | Location |
|------|----------|
| Plan guide | `docs/plan-usage.md` |
| CLAUDE.md | Root |
| GEMINI.md | Root |
| CLI AI rules | `.nco-rules/cli-ai/*.md` |
| Master rules | `.nco-rules/MANDATORY-NCO-MASTER-RULES.md` |

---

## 11. Checklist for AI Compliance

Before starting work:

```
[ ] Create Plan with all required fields
[ ] Document AI distribution in aiPlan
[ ] Define taskPlan with clear task list
[ ] Select appropriate collaboration mode
[ ] Link to task source (kanban/task-master)
```

During work:

```
[ ] Keep taskIds synced
[ ] Update plan status as work progresses
[ ] Document any blockers
[ ] Use collaboration modes for complex decisions
```

After completion:

```
[ ] Verify all linked tasks are completed
[ ] Mark plan as completed
[ ] Sync to Claude if needed
```

---

## Reference

- **Guide**: `docs/plan-usage.md`
- **Store**: `src/stores/plan-store.ts`
- **Page**: `src/pages/PlanPage.tsx`
- **Plugin**: `plugins/vite-plan-plugin.ts`
