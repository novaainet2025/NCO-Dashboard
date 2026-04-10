# Plan Usage Guide

Complete guide for using the NCO Plan system for workspace planning, AI task distribution, and task execution.

---

## Overview

The Plan system enables structured work planning before execution:
- Define objectives, specifications, and skills required
- Allocate AI providers and collaboration modes
- Create and link tasks to Kanban or Task Master
- Track real-time status across all linked tasks
- Sync with Claude Code Plan Mode

---

## Dashboard Access

Navigate to: **Operations > Plan** in the sidebar

Or directly: `http://localhost:6260/plan`

---

## Plan Structure

### Required Fields

| Field | Description | Example |
|-------|-------------|---------|
| `workspace` | Workspace name | `nco-dashboard` |
| `title` | Plan title | `Dashboard Performance Optimization` |
| `sessionId` | Session identifier | `session-2026-01-08` |
| `sessionName` | Human-readable session name | `Perf Sprint 1` |

### Content Fields

| Field | Description |
|-------|-------------|
| `spec` | Objectives and specifications |
| `skills` | Required skills/tools |
| `aiPlan` | AI provider distribution and roles |
| `artifacts` | Expected outputs |
| `taskPlan` | Detailed task list (parsed for task creation) |

### Linkage Fields

| Field | Description |
|-------|-------------|
| `taskSources` | Task systems (`kanban`, `task-master`, `ai-collaboration`, etc.) |
| `taskIds` | Linked task IDs for status sync |

---

## Task Plan Format

Write tasks in `taskPlan` field using these formats:

```markdown
## Task Plan

1. Analyze current performance bottlenecks (claude-code) P0
2. Implement lazy loading for charts (gemini) P1
3. Add bundle size monitoring (cursor-agent) P2
- [ ] Create performance baseline tests
- [ ] Document optimization results

#performance #optimization
```

### Supported Formats

| Format | Example | Notes |
|--------|---------|-------|
| Numbered | `1. Task name` | Sequential execution |
| Priority | `P0: Critical task` | P0 > P1 > P2 > P3 |
| Checklist | `- [ ] Task` | Non-sequential |
| AI Assignment | `(claude-code)` | In parentheses |
| Tags | `#tag` or `[tag]` | Metadata |

---

## AI Distribution

Document AI assignments in `aiPlan` field:

```markdown
## AI Distribution

### Primary (claude-code)
- Architecture decisions
- Complex refactoring
- Final review

### Support (gemini, cursor-agent)
- Implementation tasks
- Testing
- Documentation

### Parallel Tasks
- Use gemini + cursor-agent for independent subtasks

### Collaboration Mode
- Discussion: architecture decisions (3 rounds)
- Consensus: API design (threshold: 0.8)
- Parallel: code review + tests
```

---

## API Reference

### Create Plan

```bash
curl -X POST http://localhost:6260/api/plans \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Dashboard Enhancement Plan",
    "workspace": "nco-dashboard",
    "sessionId": "session-001",
    "sessionName": "Sprint 1",
    "spec": "Improve dashboard performance and UX",
    "skills": "React, TypeScript, Performance Optimization",
    "aiPlan": "claude-code: architecture\ngemini: implementation",
    "taskPlan": "1. Analyze bottlenecks\n2. Implement fixes\n3. Test and verify",
    "taskSources": ["kanban"],
    "taskIds": []
  }'
```

### List Plans

```bash
curl http://localhost:6260/api/plans
```

### Update Plan

```bash
curl -X PUT http://localhost:6260/api/plans/{id} \
  -H "Content-Type: application/json" \
  -d '{"status": "in_progress"}'
```

### Delete Plan

```bash
curl -X DELETE http://localhost:6260/api/plans/{id}
```

---

## Task Registration

### Register to Kanban

```bash
curl -X POST http://localhost:6260/api/plans/{id}/register/kanban \
  -H "Content-Type: application/json" \
  -d '{
    "selectedTaskIndices": [1, 2, 3],
    "defaultAI": "claude-code",
    "aiAssignments": { "1": "claude-code", "2": "gemini" }
  }'
```

### Register to Task Master

```bash
curl -X POST http://localhost:6260/api/plans/{id}/register/taskmaster \
  -H "Content-Type: application/json" \
  -d '{
    "selectedTaskIndices": [1, 2, 3],
    "projectName": "Dashboard Optimization",
    "defaultAI": "claude-code",
    "executionMode": "manual"
  }'
```

---

## Claude Code Sync

### Push Plan to Claude

```bash
curl -X POST http://localhost:6260/api/plans/sync/push/{id}
```

Creates/updates `~/.claude/plans/{filename}.md`

### Pull Plan from Claude

```bash
curl http://localhost:6260/api/plans/sync/pull/{filename}
```

### Full Sync

```bash
curl -X POST http://localhost:6260/api/plans/sync
```

### Check Sync Status

```bash
curl http://localhost:6260/api/plans/sync/status
```

---

## Execution

### Start Execution

```bash
curl -X POST http://localhost:6260/api/plans/{id}/execute \
  -H "Content-Type: application/json" \
  -d '{"mode": "sequential", "defaultAI": "claude-code"}'
```

Modes:
- `sequential`: Execute tasks one by one
- `parallel`: Execute up to 4 tasks concurrently

### Check Execution Status

```bash
curl http://localhost:6260/api/plans/executions/{executionId}
```

### Cancel Execution

```bash
curl -X POST http://localhost:6260/api/plans/executions/{executionId}/cancel
```

---

## Status Flow

```
pending → in_progress → completed
            ↓
          blocked
            ↓
    (fix and retry)
```

### Status Sync

Plan status automatically derives from linked tasks:
- All completed → `completed`
- Any in_progress → `in_progress`
- Any blocked → `blocked`
- Otherwise → `pending`

Use **Reactivate** to force plan back to `pending`.

---

## Workflow Example

### 1. Create Plan

```bash
POST /api/plans
{
  "title": "Plan Feature Implementation",
  "workspace": "nco-dashboard",
  "spec": "Add plan management UI with task linking",
  "aiPlan": "claude-code: core logic\ngemini: UI components",
  "taskPlan": "1. Create plan types (claude-code)\n2. Build plan store (claude-code)\n3. Create PlanPage UI (gemini)\n4. Add sidebar menu (cursor-agent)\n5. Write tests (aider)"
}
```

### 2. Register Tasks

```bash
POST /api/plans/{id}/register/kanban
{
  "selectedTaskIndices": [1, 2, 3, 4, 5],
  "defaultAI": "claude-code"
}
```

### 3. Start Collaboration

Use NCO commands to execute:
```bash
/nco-parallel claude-code gemini "Implement plan components"
/nco-discussion claude-code aider "Review plan architecture"
```

### 4. Monitor Progress

Dashboard shows real-time status for each linked task.

### 5. Complete Plan

When all tasks are done, plan status auto-updates to `completed`.

---

## Best Practices

1. **Create Plan First**: Always plan before coding
2. **Link All Tasks**: Keep taskIds synced for accurate status
3. **Use Collaboration**: Use `/nco-parallel`, `/nco-discussion`, `/nco-consensus` for complex work
4. **Sync with Claude**: Push plans to Claude Code for CLI access
5. **Document AI Roles**: Clearly define which AI does what

---

## Troubleshooting

### Plan not syncing

```bash
# Force refresh from server
curl http://localhost:6260/api/plans

# Check Claude sync status
curl http://localhost:6260/api/plans/sync/status
```

### Tasks not linking

- Ensure task IDs exist in Kanban/Task Master
- Use "Sync" button in UI
- Check `/api/tasks` for available tasks

### Status stuck

- Use "Reactivate" button to reset
- Manually update via API:
  ```bash
  curl -X PUT /api/plans/{id} -d '{"status":"pending"}'
  ```

---

## Reference

- **Rules**: `.nco-rules/PLAN-BOARD-RULES.md`
- **Model Selection**: `.nco-rules/MODEL-SELECTION-GUIDELINES.md`
- **Store**: `src/stores/plan-store.ts`
- **Page**: `src/pages/PlanPage.tsx`
- **Plugin**: `plugins/vite-plan-plugin.ts`
