# GEMINI.md

This file provides project-specific context and instructions for the Gemini CLI agent.

## 🚀 Project Overview

**NCO Dashboard v2.0** is a standalone React + Vite frontend client for the **Neural CLI Orchestrator (NCO)**. It provides a web-based UI for interacting with various AI models managed by the NCO engine running on WSL/Linux.

*   **Type:** Web Application (Frontend Only)
*   **Key Technologies:** React 19, Vite 7, TypeScript 5.9, Tailwind CSS, TanStack Query.
*   **Architecture:** Headless-first. No backend logic in this repo. Communicates via HTTP/WebSocket with NCO Engine.

## 🏗️ Architecture & constraints

### Kanban Usage Rules (All AIs) - MANDATORY

**Full rules:** `.nco-rules/KANBAN-BOARD-RULES.md`

#### Required Fields (작업 생성 시 필수)
| Field | Example | Note |
|-------|---------|------|
| `title` | `WD-1: CSS 변환` | PREFIX-NUMBER 형식 |
| `workspace` | `NCO-Dashboard` | `default` ❌ 금지 |
| `assignedTo` | `gemini` | AI 필수 지정 |

#### Checklist:
- [ ] statuses: `pending`, `in_progress`, `blocked`, `completed`
- [ ] fix errors before retry; avoid infinite loops
- [ ] `Run Parallel` only for parallelizable tasks
- [ ] group by `workspace` + `sessionId/sessionName`

### Plan Usage Rules (All AIs)

Follow plan creation and sync rules:
- `.nco-rules/PLAN-BOARD-RULES.md`
- `docs/plan-usage.md`

Checklist:
- [ ] create a plan before execution
- [ ] record AI distribution and collaboration mode
- [ ] link tasks and keep status synced
- [ ] keep plan fields detailed

### CRITICAL: NCO-Only Ports
*   **HTTP API:** `http://localhost:6200` (NCO Gateway) - ✅ **REQUIRED**
*   **WebSocket:** `ws://localhost:6201` (NCO WS Server) - ✅ **REQUIRED**
*   **FORBIDDEN:** Do not use port `8080` or direct Redis/IPC connections.

### Immutable Core
The following files are **FIXED** and should not be modified directly. Changes to core functionality should be implemented via plugins.
*   `src/core/fixed/App.tsx`
*   `src/core/fixed/main.tsx`
*   `src/core/fixed/plugin-loader.ts`

### File Organization (`.nco-workspace/`)
*   **Docs:** `.nco-workspace/docs/`
*   **Plugins:** `.nco-workspace/plugins/`
*   **Tasks:** `.nco-workspace/tasks/`
*   **Reports:** `.nco-workspace/reports/`

## 🛠️ Building and Running

*   **Start Dev Server:** `npm run dev` (Starts at `http://localhost:6260`)
*   **Build for Production:** `npm run build`
*   **Preview Build:** `npm run preview`
*   **Run Tests:** `npm run test` (Playwright)
*   **Lint:** `npm run lint`

## 💻 Development Conventions

*   **Language:** TypeScript (Strict mode).
*   **Styling:** Tailwind CSS for styling, Framer Motion for animations.
*   **State:** React Query for server state, React Context for simple UI state (theme/sidebar).
*   **Path Alias:** Use `@/` to import from `src/` (e.g., `@/components/...`).
*   **Issue Logging:** All critical/high severity issues must be logged via `.claude/hooks/auto-issue-logger.sh` or the API.

## 🧩 Key Components

*   **`src/components/NCOIntegratedChat.tsx`**: Main interface for chatting with AIs.
*   **`src/hooks/useNCOTask.ts`**: Hook for submitting tasks to the NCO engine.
*   **`src/lib/nco-client.ts`**: HTTP client wrapper for the NCO API.
*   **`src/lib/nco-websocket.ts`**: WebSocket client for real-time updates.

## 🤖 AI Integration (Phase 7)

This project integrates 8 AI providers (Gemini, Gemini API, Codex, Ollama, Claude Code, Copilot, Cursor Agent, Aider).
*   Providers can access files via MCP-like commands (e.g., `file_read`, `file_write`).
*   **Guardian Module:** Enforces security rules (e.g., blocking access to `.env` files).

---

## 🤝 NCO Collaboration Commands (v2.0 - NEW)

**As of v2.0, ALL AI CLIs including Gemini can initiate collaboration sessions.**

### Available Commands

```bash
# Parallel execution - send to multiple AIs simultaneously
/nco-parallel <ai1> <ai2> [ai3...] "<prompt>"
# Example: /nco-parallel claude-code aider "Review this code"

# Multi-turn discussion
/nco-discussion <ai1> <ai2> [ai3...] --rounds <N> "<topic>"
# Example: /nco-discussion claude-code codex --rounds 3 "Architecture design"

# Consensus building
/nco-consensus <ai1> <ai2> [ai3...] --threshold <0.0-1.0> "<topic>"
# Example: /nco-consensus claude-code aider codex --threshold 0.8 "Database migration"

# Broadcast to all
/nco-broadcast "<prompt>"
```

### Via API

```bash
# Parallel
curl -X POST http://localhost:6260/api/chat/parallel \
  -H "Content-Type: application/json" \
  -d '{"providers":["claude-code","aider"],"message":"Review code","initiator":"gemini"}'

# Discussion
curl -X POST http://localhost:6260/api/chat/discussion \
  -H "Content-Type: application/json" \
  -d '{"participants":["claude-code","codex"],"topic":"Design","rounds":3,"initiator":"gemini"}'

# Consensus
curl -X POST http://localhost:6260/api/chat/consensus \
  -H "Content-Type: application/json" \
  -d '{"participants":["claude-code","aider"],"topic":"Migration","threshold":0.8,"initiator":"gemini"}'
```

### Gemini's Role: Supervisor

As a Supervisor, Gemini has these permissions:
*   **canInitiateCollaboration:** YES - Start any collaboration session
*   **canDelegateToOthers:** YES - Delegate tasks to Workers
*   **canSupervise:** YES - Coordinate and moderate discussions
*   **canFinalApprove:** NO - Final approval requires Commander (claude-code)

### When to Initiate Collaboration

| Scenario | Recommended Mode |
|----------|------------------|
| Need code review | `/nco-parallel claude-code codex` |
| Architecture discussion | `/nco-discussion claude-code aider` |
| Important decision | `/nco-consensus claude-code aider codex` |
| Gather multiple perspectives | `/nco-parallel` with 3+ AIs |

### Documentation

*   `.nco-workspace/commands/collaboration/nco-parallel.md`
*   `.nco-workspace/commands/collaboration/nco-discussion.md`
*   `.nco-workspace/commands/collaboration/nco-consensus.md`
*   `.nco-rules/UNIFIED-AI-COLLABORATION-RULES.md`
