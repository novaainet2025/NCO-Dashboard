# Kanban Usage Guide

This guide explains how to use the NCO Dashboard Kanban board consistently across all AI providers.

---

## Status Definitions

- `pending`: queued and waiting to run
- `in_progress`: running
- `blocked`: failed and needs fixes
- `completed`: finished (includes previous `done`)

---

## Running Tasks

- **Run All To Do** runs `pending` tasks sequentially.
- **Run Parallel** runs only parallelizable tasks together.
- **Retry Errors** re-runs all `blocked` tasks after fixes are applied.

---

## Parallel vs Sequential

Parallelizable by default, but **sequential** if any of the following apply:
- `metadata.parallelizable: false`
- tag `sequential`, `serial`, or `exclusive`
- `metadata.source: "computer-use"` or `metadata.requires_gui: true`

Mark explicitly parallel with:
- `metadata.parallelizable: true` or tag `parallel`

---

## Workspace + Session Grouping

Each task should include:
- `workspace` (string)
- `metadata.sessionId` (string)
- `metadata.sessionName` (string)

UI grouping format:
```
workspace - sessionId (sessionName)
```

---

## When a Task Fails

1) Read the error and fix the root cause  
2) Move task to `in_progress` to retry  
3) Avoid infinite retry loops

---

## Reference

- Rules: `.nco-rules/KANBAN-BOARD-RULES.md`

## Maintenance

When rules change, update references in:
- `README.md`
- `CLAUDE.md`, `GEMINI.md`
- `.nco-rules/*` and `.nco-rules/cli-ai/*` summaries
