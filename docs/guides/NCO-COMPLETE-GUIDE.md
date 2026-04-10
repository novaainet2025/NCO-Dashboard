# NCO Complete Guide - Neural CLI Orchestrator

> **NCO Dashboard**: 9 AI providers collaborating in real-time via WebSocket streaming.
>
> **Last Updated:** 2026-01-30 | **Version:** 3.0.0

---

## Table of Contents

1. [System Overview](#1-system-overview)
2. [AI Providers (9 Active)](#2-ai-providers-9-active)
3. [Slash Commands (37 Commands)](#3-slash-commands-37-commands)
4. [MCP Tools (20 NCO + 11 External)](#4-mcp-tools-20-nco--11-external)
5. [Collaboration Modes](#5-collaboration-modes)
6. [Commander Hierarchy](#6-commander-hierarchy)
7. [Smart Collaboration Strategy](#7-smart-collaboration-strategy)
8. [System Management](#8-system-management)
9. [Debugging](#9-debugging)
10. [3-Tier Rule System](#10-3-tier-rule-system)
11. [Dashboard Pages](#11-dashboard-pages)
12. [API Endpoints](#12-api-endpoints)
13. [Data Storage & Configuration](#13-data-storage--configuration)
14. [Workspace Structure](#14-workspace-structure)
15. [Mandatory Report Format](#15-mandatory-report-format)
16. [Prohibitions & Requirements](#16-prohibitions--requirements)
17. [Quick Reference Card](#17-quick-reference-card)

---

## 1. System Overview

| Item | Value |
|------|-------|
| **Platform** | Real-time AI discussion platform |
| **Mode** | WebSocket streaming (PRIMARY) |
| **Stack** | React 19 + Vite 7 + TypeScript 5.9 + Tailwind CSS 3.4 |
| **Tests** | 427 E2E specs (Playwright) |
| **Engine** | `/opt/neural-cli-orchestrator` (WSL/Linux) |
| **AI Providers** | 9 active |
| **Slash Commands** | 37 |
| **MCP Tools** | 31 (20 NCO + 11 external) |
| **Vite Plugins** | 60+ |

### Ports

| Port | Service | Protocol |
|------|---------|----------|
| 6200 | NCO API Gateway | HTTP |
| 6201 | NCO WebSocket | WebSocket |
| 6260 | Dashboard Dev Server | HTTP |
| 6210 | LLM Agent | HTTP |
| 6270 | LangChain Service | HTTP |
| 6379 | Redis | TCP |
| 11434 | Ollama (Windows host) | HTTP |

### Communication Flow

```
Dashboard -> Vite Proxy -> NCO Gateway (6200) -> BullMQ -> AI CLI
          \-> WebSocket (PRIMARY) -> NCO WS (6201) -> Real-time streaming
```

---

## 2. AI Providers (9 Active)

```typescript
type AIProvider = 'claude-code' | 'opencode' | 'gemini' | 'gemini-api' |
                  'codex' | 'aider' | 'cursor-agent' | 'copilot' | 'ollama';
```

| Provider | Score | Role | Specialization | Speed |
|----------|-------|------|----------------|-------|
| **claude-code** | 95 | Commander | Architecture, code review, security, final decisions | Slow |
| **opencode** | 90 | Super Provider | 75+ LLMs via Antigravity, multi-model access | Fast |
| **gemini** | 85 | Vice Commander | Analysis, documentation, general purpose | Fast |
| **gemini-api** | 85 | Vice Commander | API tasks, 14-key rotation | Fast |
| **codex** | 83 | Worker | Code generation, algorithm implementation | Fast |
| **aider** | 82 | Worker | Code editing, large-scale refactoring | Medium |
| **cursor-agent** | 78 | Analyst | Code review, analysis, IDE integration | Fast |
| **copilot** | 75 | Worker | Code completion, suggestions | Fast |
| **ollama** | 70 | Worker | Local LLM (Windows host, localhost:11434) | Slow |

> **Ollama Note:** Runs on Windows host. Access from WSL via `localhost:11434`. Do NOT install/run Ollama inside WSL.

### Auto-Selection Keywords

| User Input (KO/EN) | Triggered Mode | Selected AIs |
|---------------------|----------------|--------------|
| "complex", "difficult", "deep analysis" | `/nco-parallel` | claude-code + gemini |
| "review", "analyze", "inspect" | `/nco-discussion` | claude-code + aider |
| "decide", "choose", "architecture" | `/nco-consensus` | claude-code + gemini + gemini-api |
| "quick", "simple" | single task | codex or copilot |
| "bug", "fix", "repair" | `/nco-parallel` | claude-code + aider |
| "refactor", "improve" | single task | aider |

---

## 3. Slash Commands (37 Commands)

### 3.1 Real-time Collaboration (PRIMARY)

| Command | Description | Usage |
|---------|-------------|-------|
| `/nco-discussion "topic"` | Multi-AI discussion via WebSocket (DEFAULT, RECOMMENDED) | `/nco-discussion "How to implement auth?"` |
| `/nco-realtime "topic"` | Quick real-time session (instant start) | `/nco-realtime "Review this PR"` |
| `/nco-parallel "task"` | Parallel AI execution (multiple AIs simultaneously) | `/nco-parallel "Analyze performance issues"` |
| `/nco-consensus "topic"` | AI consensus mode (AIs reach agreement) | `/nco-consensus "Choose state management"` |
| `/nco-broadcast "msg"` | Broadcast message to all AIs | `/nco-broadcast "New coding standards"` |

### 3.2 AI Orchestration

| Command | Description | Usage |
|---------|-------------|-------|
| `/nco-hive "task"` | Unified AI Hive (9 AIs = 1 AI) | `/nco-hive "Complete project restructuring"` |
| `/nco-commander` | Commander hierarchy mode | `/nco-commander` |
| `/nco-conductor` | Chief Conductor auto-dispatch | `/nco-conductor` |
| `/nco-task <ai> "prompt"` | Single AI task delegation | `/nco-task codex "Generate component"` |
| `/nco-ai-roles` | View AI roles and hierarchy | `/nco-ai-roles` |

### 3.3 System Management

| Command | Description | Usage |
|---------|-------------|-------|
| `/nco-start` | Start full NCO stack (Redis + Backend + Dashboard) | `/nco-start` |
| `/nco-stop` | Stop all NCO services | `/nco-stop` |
| `/nco-status` | System health & AI daemon status | `/nco-status` |
| `/nco-providers` | List AI providers with status | `/nco-providers` |
| `/nco-daemons` | Manage AI daemons (list, start, stop, restart) | `/nco-daemons` |
| `/nco-init` | Initialize workspace (auto-start system) | `/nco-init` |
| `/nco-verify` | Verify global configuration | `/nco-verify` |
| `/nco-dashboard` | Start dev server | `/nco-dashboard` |
| `/nco-test-api` | Test NCO API connectivity | `/nco-test-api` |
| `/nco-hmr` | HMR status & verification | `/nco-hmr` |

### 3.4 Debugging

| Command | Description | Usage |
|---------|-------------|-------|
| `/nco-debug` | Comprehensive debugging (browser + console + network) | `/nco-debug` |
| `/nco-debug-browser` | Chrome DevTools Protocol debugging | `/nco-debug-browser` |
| `/nco-debug-console` | Console log monitoring | `/nco-debug-console` |
| `/nco-debug-network` | Network request analysis | `/nco-debug-network` |

### 3.5 Workspace & Skills

| Command | Description | Usage |
|---------|-------------|-------|
| `/nco-workspace` | Manage workspaces (list, add, remove) | `/nco-workspace` |
| `/nco-skills` | List and manage NCO skills | `/nco-skills` |
| `/nco-tools` | Discover and list all available tools | `/nco-tools` |
| `/nco-plan-sync` | Sync plans with Claude Code | `/nco-plan-sync` |
| `/nco-optimize` | Run optimization master plan | `/nco-optimize` |
| `/nco-issue` | Log issues to NCO Dashboard | `/nco-issue` |
| `/nco-logs` | View engine logs | `/nco-logs` |

### 3.6 Rules System

| Command | Description | Usage |
|---------|-------------|-------|
| `/nco-tier1` | TIER 1: Absolute rules (always active) | `/nco-tier1` |
| `/nco-tier2` | TIER 2: Session rules (auto-loaded) | `/nco-tier2` |
| `/nco-tier3` | TIER 3: Reference index (manual load) | `/nco-tier3` |
| `/nco-help` | Show command reference | `/nco-help` |

### 3.7 Communication Reference

| Command | Description | Usage |
|---------|-------------|-------|
| `/nco-comm-methods` | Communication methods guide (WebSocket, SSE, REST, Polling) | `/nco-comm-methods` |
| `/nco-comm-compare` | Compare communication methods | `/nco-comm-compare` |

### 3.8 Global Menu

| Command | Description | Usage |
|---------|-------------|-------|
| `/nco` | NCO Global Menu (initialize + manage all commands) | `/nco` |

---

## 4. MCP Tools (20 NCO + 11 External)

### 4.1 NCO MCP Server (20 Tools)

Registered in `.mcp.json`. Source: `mcp/nco-mcp-server/src/index.ts`.

#### Collaboration Tools (6)

| MCP Tool | Description | Parameters |
|----------|-------------|------------|
| `nco_discussion` | Start real-time multi-AI discussion (PRIMARY) | `topic` (required), `participants` (optional), `rounds` (default: 3) |
| `nco_parallel` | Execute task in parallel across AIs | `task` (required), `ais` (optional), `timeout` (default: 60s) |
| `nco_consensus` | Reach AI consensus on topic | `topic` (required), `participants` (optional), `maxRounds` (default: 5) |
| `nco_hive` | Unified AI Hive mode (9=1) | `task` (required), `participants` (optional, default: all 9) |
| `nco_task` | Submit task to single AI | `provider` (required), `prompt` (required), `workspace` (optional) |
| `nco_broadcast` | Broadcast to all AIs | `message` (required), `ais` (optional) |

#### Status Tools (6)

| MCP Tool | Description | Parameters |
|----------|-------------|------------|
| `nco_status` | Quick health check | (none) |
| `nco_providers` | List AI providers | `enabledOnly` (default: true) |
| `nco_daemons` | Check daemon statuses | (none) |
| `nco_health` | Detailed health info | (none) |
| `nco_rate_limits` | Rate limit status | (none) |
| `nco_queue_metrics` | Queue metrics | (none) |

#### Session Management (3)

| MCP Tool | Description | Parameters |
|----------|-------------|------------|
| `nco_list_sessions` | List discussion sessions | `limit` (default: 20), `status` (optional) |
| `nco_get_session` | Get session details | `sessionId` (required) |
| `nco_session_messages` | Get session messages | `sessionId` (required), `limit` (default: 50) |

#### Task Management (2)

| MCP Tool | Description | Parameters |
|----------|-------------|------------|
| `nco_get_task` | Get task status | `taskId` (required) |
| `nco_list_tasks` | List all tasks | `status` (optional), `limit` (default: 20) |

#### System Control (3)

| MCP Tool | Description | Parameters |
|----------|-------------|------------|
| `nco_start` | Start NCO system | (none) |
| `nco_stop` | Stop NCO system | (none) |
| `nco_verify` | Verify configuration | (none) |

### 4.2 External MCP Servers (11)

| Server | Package | Category | Description |
|--------|---------|----------|-------------|
| **filesystem** | `@modelcontextprotocol/server-filesystem` | filesystem | Read, write, manage files |
| **memory** | `@modelcontextprotocol/server-memory` | utilities | Persistent memory storage |
| **github** | `@modelcontextprotocol/server-github` | git | GitHub API (issues, PRs, repos) |
| **gitlab** | `@modelcontextprotocol/server-gitlab` | git | GitLab API (issues, MRs) |
| **playwright** | `@playwright/mcp` | web | Browser automation (Microsoft) |
| **brave-search** | `@brave/brave-search-mcp-server` | search | Web search |
| **chrome-devtools** | `chrome-devtools-mcp` | debugging | Chrome DevTools Protocol |
| **chrome-devtools-ext** | `chrome-devtools-mcp-for-extension` | debugging | Chrome extension debugging |
| **langchain-adapters** | `@langchain/mcp-adapters` | ai | LangChain integration |
| **desktop-commander** | `@wonderwhy-er/desktop-commander` | automation | Desktop automation |
| **context7** | `@upstash/context7-mcp` | context | Library documentation lookup |

### 4.3 MCP Priority Rule

```
1. MCP Tool (auto-called by AI)  -> HIGHEST PRIORITY
2. Skill (/nco-* command)         -> User explicit input
3. Manual curl                    -> ONLY if MCP is offline
```

---

## 5. Collaboration Modes

### 5.1 Discussion Mode (DEFAULT)

**Command:** `/nco-discussion "topic"` | **MCP:** `nco_discussion`

Multi-AI takes turns discussing a topic. Real-time token streaming via WebSocket.

```
/nco-discussion "How should we implement user authentication?"
```

**Flow:**
1. Session created on NCO Gateway (6200)
2. WebSocket connection established (6201)
3. Each AI takes turn speaking
4. Tokens streamed in real-time
5. Session auto-saved to SQLite

**Best for:** Architecture discussions, code reviews, planning

### 5.2 Parallel Mode

**Command:** `/nco-parallel "task"` | **MCP:** `nco_parallel`

Multiple AIs work on the same task simultaneously. Results compared.

```
/nco-parallel "Optimize this database query"
```

**Flow:**
1. Task sent to all selected AIs simultaneously
2. Each AI works independently
3. Results collected and compared
4. Best result selected or merged

**Best for:** Code review, bug hunting, optimization proposals

### 5.3 Consensus Mode

**Command:** `/nco-consensus "topic"` | **MCP:** `nco_consensus`

AIs discuss until they reach agreement on a topic.

```
/nco-consensus "Should we use Redux or Zustand for state management?"
```

**Flow:**
1. Topic presented to all participants
2. AIs express opinions in rounds
3. Agreement percentage tracked
4. Session ends when consensus reached or maxRounds hit

**Best for:** Architecture decisions, tech stack choices, important trade-offs

### 5.4 Hive Mode

**Command:** `/nco-hive "task"` | **MCP:** `nco_hive`

All 9 AI providers work as a single unified intelligence.

```
/nco-hive "Complete project restructuring with zero downtime"
```

**Flow:**
1. Task split across all 9 AIs
2. Shared context via Redis + SQLite
3. Real-time sync (10ms latency)
4. Collective intelligence synthesis
5. Single unified output

**Best for:** Complex tasks requiring multiple perspectives (complexity 8-10)

### 5.5 Task Mode

**Command:** `/nco-task <provider> "prompt"` | **MCP:** `nco_task`

Delegate a specific task to a single AI provider.

```
/nco-task codex "Generate a React component for user profile"
/nco-task aider "Refactor authentication module"
```

**Best for:** Simple, targeted operations (complexity 1-4)

### 5.6 Broadcast Mode

**Command:** `/nco-broadcast "message"` | **MCP:** `nco_broadcast`

Broadcast a message to all or selected AI providers. Each responds independently.

```
/nco-broadcast "New coding standards: all functions must have JSDoc"
```

**Best for:** System-wide announcements, information distribution

### 5.7 Commander Mode

**Command:** `/nco-commander`

Activates the full commander hierarchy with automatic task dispatch.

```
/nco-commander
```

**Flow:**
1. Claude Code (Commander) analyzes task
2. Evaluates complexity (1-10)
3. Selects appropriate AIs
4. Dispatches sub-tasks
5. Collects and verifies results
6. Reports to user

### 5.8 Conductor Mode

**Command:** `/nco-conductor`

Chief Conductor auto-dispatch mode. Automatically routes tasks to optimal AIs.

```
/nco-conductor
```

---

## 6. Commander Hierarchy

```
User (Supreme Commander)
    |
    v
Commander (claude-code, Score: 95)
  - Strategy, analysis, verification, quality assurance
    |
    +--- Vice Commander 1 (gemini, Score: 85)
    |      - Code generation, documentation, analysis
    |
    +--- Vice Commander 2 (aider, Score: 82)
    |      - Code editing, refactoring
    |
    +--- Workers
           - codex (Score: 83) - Code generation
           - opencode (Score: 90) - Multi-LLM access
           - cursor-agent (Score: 78) - Code review
           - copilot (Score: 75) - Code completion
           - ollama (Score: 70) - Local LLM
           - gemini-api (Score: 85) - API tasks
```

### Role Responsibilities

| Role | Responsibilities |
|------|-----------------|
| **Commander** (claude-code) | Task analysis, complexity evaluation, result verification, quality assurance |
| **Vice Commander** (gemini, aider) | Code generation, refactoring, documentation |
| **Worker** (codex, ollama, etc.) | Simple/repetitive tasks, code completion |

---

## 7. Smart Collaboration Strategy

### Complexity-Based Selection

| Complexity | Level | Mode | AI Count | Example |
|------------|-------|------|----------|---------|
| 1-4 (Simple) | Level 1 | `/nco-task` (Single AI + Verify) | 1-2 | Fix typo, add comment |
| 5-7 (Medium) | Level 2 | `/nco-discussion` or `/nco-parallel` | 2-3 | Refactor module, add feature |
| 8-10 (Complex) | Level 3 | `/nco-consensus` or `/nco-hive` | 3+ | Architecture redesign, system migration |

### Decision Tree

```
Task Received
    |
    v
Evaluate Complexity (1-10)
    |
    +-- [1-4] --> /nco-task (single AI)
    |               |
    |               +-- Verify with 2nd AI
    |
    +-- [5-7] --> /nco-discussion (2-3 AIs)
    |               |
    |               +-- Compare results
    |               +-- Select best approach
    |
    +-- [8-10] --> /nco-consensus or /nco-hive
                    |
                    +-- All AIs collaborate
                    +-- Reach agreement
                    +-- Execute with verification
```

---

## 8. System Management

### Starting NCO

```bash
# Full stack (Redis + Backend + Dashboard)
/nco-start
# or
npm run nco:start

# Dashboard only
/nco-dashboard
# or
npm run dev
```

### Stopping NCO

```bash
/nco-stop
# or
npm run nco:stop
```

### Health Check

```bash
/nco-status

# Manual verification
curl -s localhost:6200/health | jq .
curl -s localhost:6260/api/ai-providers/enabled | jq .
curl -s localhost:6260/api/rate-limits/status | jq .
pm2 status
```

### Daemon Management

```bash
/nco-daemons

# Individual daemon control
# Start/stop/restart specific daemon via NCO API
```

### Workspace Management

```bash
/nco-workspace          # List workspaces
/nco-workspace add <name> <path>   # Add workspace
/nco-workspace remove <name>       # Remove workspace
```

### Skill Management

```bash
/nco-skills             # List installed skills
```

---

## 9. Debugging

### 9.1 Comprehensive Debug

```bash
/nco-debug              # Full debug (browser + console + network)
```

### 9.2 Browser Debugging

```bash
/nco-debug-browser      # Chrome DevTools Protocol
```

Available browser operations:
- `browser_navigate` - Navigate to URL
- `browser_snapshot` - Accessibility tree snapshot
- `browser_take_screenshot` - Capture screenshot
- `browser_click` - Click element
- `browser_type` - Type text
- `browser_evaluate` - Execute JavaScript
- `browser_console_messages` - Get console logs
- `browser_network_requests` - Get network requests

### 9.3 Console Monitoring

```bash
/nco-debug-console      # Real-time console log monitoring
```

Features:
- Real-time console log streaming
- Error/warning/info filtering
- Stack trace analysis
- Pattern detection

### 9.4 Network Analysis

```bash
/nco-debug-network      # Network request analysis
```

Features:
- Request/response inspection
- Failed request tracking
- API endpoint testing
- WebSocket monitoring

### 9.5 Self-Debugging Protocol

AI must self-debug without asking the user:

1. Capture state BEFORE changes (screenshot)
2. Monitor logs in real-time (`tail -f`)
3. Apply changes
4. Navigate browser and take screenshot
5. Check console for errors
6. Capture AFTER screenshot
7. Compare before/after
8. Report with verification evidence

**FORBIDDEN:** "Please check this for me" (AI checks itself)

### 9.6 Debug Dashboard API

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/debug/dashboard` | GET | Debug dashboard UI |
| `/api/debug/logs/stream` | GET | SSE real-time log streaming |
| `/api/debug/screenshots` | GET | Screenshot list |
| `/api/debug/media/:filename` | GET | Serve media files |
| `/api/debug/logs` | GET | Recent logs |
| `/api/debug/status` | GET | Debug server status |

---

## 10. 3-Tier Rule System

### TIER 1: Absolute Rules (16 - Always Active)

| # | Rule | Description |
|---|------|-------------|
| 1 | Trust > Competence | Honest "I don't know" > false "Done" |
| 2 | No source = No report | All results must cite `[Provider via Method]` |
| 3 | No verification = No completion | Never report "test passed" without running tests |
| 4 | No fake workers | Haiku subagents are NOT NCO AI workers |
| 5 | VRAM/API verification | Verify actual AI usage |
| 6 | Lint changed files only | FORBIDDEN: `npx eslint .` (whole project) |
| 7 | Re-check before reporting | Re-read user request before declaring "complete" |
| 8 | NCO Commander System | Never work alone; use AI collaboration |
| 9 | Use /nco-* commands | Mandatory NCO command usage |
| 10 | Use NCO tools | No manual work; use automation |
| 11 | User = Supreme Commander | User instructions override all |
| 12 | Check commander conclusion | Verify collaboration results |
| 13 | Self-Debugging | AI debugs itself; never ask user to check |
| 14 | i18n Required | All UI text must use translation keys `t('key')` |
| 15 | Pre-Execution Gate | Must call NCO API before code when receiving `/nco-*` |
| 16 | MCP Over Manual | Use MCP tools instead of manual curl |

### TIER 2: Session Rules (Auto-loaded per task type)

- Loaded based on task type (coding, review, debugging, etc.)
- Context-specific guidelines
- Temporary session constraints

### TIER 3: Reference Index (Manual load)

- Optional deep-dive documentation
- Loaded only when needed via `/nco-tier3`

### Rule Files Reference

| Category | File |
|----------|------|
| Absolute Rules | `.nco-rules/TIER1-ABSOLUTE-RULES.md` |
| Session Rules | `.nco-rules/TIER2-SESSION-RULES.md` |
| Reference Index | `.nco-rules/TIER3-REFERENCE-INDEX.md` |
| NCO Master Rules | `.nco-rules/MANDATORY-NCO-MASTER-RULES.md` |
| AI Collaboration | `.nco-rules/MANDATORY-AI-COLLABORATION-RULES.md` |
| Anti-False Reporting | `.nco-rules/MANDATORY-ANTI-FALSE-REPORTING-RULES.md` |
| Commander Hierarchy | `.nco-rules/MANDATORY-COMMANDER-HIERARCHY-RULES.md` |
| Commander System | `.nco-rules/MANDATORY-AI-COMMANDER-SYSTEM-RULES.md` |
| Visual Verification | `.nco-rules/MANDATORY-VISUAL-VERIFICATION-RULES.md` |
| Data Centralization | `.nco-rules/MANDATORY-DATA-CENTRALIZATION-RULES.md` |
| HMR Rules | `.nco-rules/MANDATORY-HMR-RULES.md` |
| i18n Rules | `.nco-rules/MANDATORY-I18N-RULES.md` |
| Debugging Rules | `.nco-rules/MANDATORY-DEBUGGING-RULES.md` |
| Unified AI Hive | `.nco-rules/MANDATORY-UNIFIED-AI-HIVE-RULES.md` |
| Kanban Board | `.nco-rules/KANBAN-BOARD-RULES.md` |
| Plan 100% Rules | `.nco-rules/MANDATORY-PLAN-100-PERCENT-RULES.md` |
| MCP-Skill Sync | `.nco-rules/MANDATORY-MCP-SKILL-SYNC-RULES.md` |
| Realtime Streaming | `.nco-rules/MANDATORY-REALTIME-STREAMING-RULES.md` |
| Session Init | `.nco-rules/MANDATORY-SESSION-INIT-RULES.md` |
| Chief Conductor | `.nco-rules/MANDATORY-CHIEF-CONDUCTOR-AUTO-DISPATCH.md` |
| Browser Integration | `.nco-rules/MANDATORY-BROWSER-USE-INTEGRATION-RULES.md` |
| CLI Debugging | `.nco-rules/MANDATORY-CLI-DEBUGGING-RULES.md` |
| Workspace Isolation | `.nco-rules/MANDATORY-WORKSPACE-ISOLATION-RULES.md` |
| AI Selection | `.nco-rules/AI-SELECTION-CRITERIA.md` |
| AI Roles | `.nco-rules/NCO-AI-ROLES-SPECIFICATION.md` |

---

## 11. Dashboard Pages

| Page | Route | Description |
|------|-------|-------------|
| Dashboard | `/` | Main dashboard with stats |
| Realtime Discussion | `/realtime` | Real-time AI discussions |
| Kanban Board | `/kanban` | Task management board |
| Plan Board | `/plan` | Project planning |
| Vibe Coding | `/vibe` | AI-powered coding environment |
| Web Downloader | `/web-downloader` | Website cloning & asset extraction |
| Designer | `/designer` | NCO Design Canvas |
| LLM Agent | `/llm-agent` | LLM Agent management |
| AI Settings | `/ai-settings` | AI provider configuration |
| File Tree | `/file-tree` | Project file browser |
| Workspace Analyzer | `/workspace-analyzer` | Codebase analysis |
| Checkpoints | `/checkpoints` | Version checkpoints |
| Learning Dashboard | `/learning` | AI learning insights |
| Self-Healing | `/self-healing` | System recovery |
| Task Master | `/task-master` | Unified task management |
| Landing | `/landing` | Landing page |

---

## 12. API Endpoints

### Real-time (WebSocket First)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/realtime/discussion` | POST | Create real-time discussion |
| `/api/realtime/parallel` | POST | Create parallel session |
| `/api/realtime/consensus` | POST | Create consensus session |
| `ws://localhost:6201/discussion/:id` | WS | WebSocket connection |

### Chat (Legacy)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/chat/messages` | POST | Single AI (non-streaming) |
| `/api/chat/parallel` | POST | Parallel (polling) |
| `/api/chat/discussion` | POST | Discussion (polling) |
| `/api/chat/consensus` | POST | Consensus (polling) |

### Tasks

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/tasks` | POST | Create task |
| `/api/tasks/:id` | GET | Get task status |
| `/api/task-master/tasks` | GET | List tasks |

### Daemons

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/daemons` | GET | List all daemons |
| `/api/daemons/:name/start` | POST | Start daemon |
| `/api/daemons/:name/stop` | POST | Stop daemon |

### Monitoring

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/health` | GET | Health check |
| `/api/ai-providers` | GET | List providers |
| `/api/ai-providers/enabled` | GET | List enabled providers |
| `/api/rate-limits/status` | GET | Rate limit status |
| `/api/events` | GET | SSE event stream |

### Learning

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/learning/data` | GET | Learning data |
| `/api/learning/patterns` | GET | Detected patterns |

### Plans

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/plans` | GET/POST | Plan CRUD |
| `/api/plans/:id` | GET/PUT/DELETE | Individual plan |

---

## 13. Data Storage & Configuration

### Storage Locations

| Type | Location | Purpose |
|------|----------|---------|
| Runtime data | `db/nco.db` (SQLite) | Chat history, sessions, tasks |
| Config | `.nco-workspace/*.json` | Workspace settings |
| Cache/Queue | Redis (6379) | Real-time context, job queues |
| Skills | `.nco-workspace/skills/` | Installed skill definitions |
| Plans | `.nco-workspace/plans.json` | Project plans |
| Learning | `.nco-workspace/learning-data.json` | AI learning data |
| Issues | `.nco-workspace/issue-log.json` | Issue tracking |
| Providers | `.nco-workspace/ai-providers.json` | AI provider configs |

### Key Configuration Files

| File | Purpose |
|------|---------|
| `.mcp.json` | MCP server configuration (12 servers) |
| `.nco-workspace/mcp-config.json` | NCO MCP registry |
| `.nco-workspace/ai-providers.json` | AI provider settings |
| `.nco-workspace/settings.json` | Workspace settings |
| `.nco-workspace/permissions.json` | Permission rules |
| `.nco-workspace/hooks.json` | Lifecycle hooks |
| `.nco-workspace/feature-flags.json` | Feature flags |
| `vite.config.ts` | Vite + 60 plugins |
| `package.json` | npm scripts |
| `.env` | Environment variables |

### Environment Variables

```env
VITE_NCO_API_URL=http://localhost:6200
VITE_NCO_WS_URL=ws://localhost:6201
```

---

## 14. Workspace Structure

```
/mnt/d/NCO-Dashboard/
|-- .claude/
|   |-- commands/           # 37 slash command definitions (nco-*.md)
|   +-- hooks/              # Session hooks
|
|-- .nco-rules/             # 70+ rule files
|   |-- TIER1-ABSOLUTE-RULES.md
|   |-- TIER2-SESSION-RULES.md
|   |-- TIER3-REFERENCE-INDEX.md
|   |-- MANDATORY-*.md      # Mandatory rules
|   +-- *-CLI-NCO-RULES.md  # Per-AI rules
|
|-- .nco-workspace/         # NCO workspace data
|   |-- skills/             # Installed skills
|   |-- collaboration/      # Session data
|   |-- checkpoints/        # Version checkpoints
|   |-- plans.json          # Project plans
|   |-- learning-data.json  # Learning data
|   +-- *.json              # Various configs
|
|-- mcp/
|   +-- nco-mcp-server/     # NCO MCP Server (20 tools)
|       +-- src/index.ts
|
|-- plugins/                # 60+ Vite plugins
|-- src/                    # Dashboard source
|   |-- components/         # UI components
|   |-- pages/              # Page components
|   |-- hooks/              # React hooks
|   |-- lib/                # Utilities
|   |-- stores/             # State stores
|   +-- types/              # TypeScript types
|
|-- db/nco.db               # SQLite database
|-- scripts/                # NCO shell scripts
|-- tests/e2e/              # 427 E2E specs
|-- langchain-service/      # LangChain RAG service
+-- docs/                   # Documentation
```

---

## 15. Mandatory Report Format

### Standard Report

```markdown
Task: [description]
Source: [provider] via [NCO API/CLI/WebSocket]
Verification: [method and result]
Uncertain: [if any, state explicitly]
```

### Full Collaboration Report

```markdown
## NCO Execution Report

### Participating AIs
| AI Provider | Role | Tool Used | Task | Result |
|-------------|------|-----------|------|--------|
| claude-code | Commander | Analysis | Orchestration | OK |
| gemini | Vice Commander | Code gen | Implementation | OK |
| aider | Worker | Refactoring | File edits | OK |

### Failed AIs (if any)
| AI Provider | Failure Reason | Error Message |
|-------------|---------------|---------------|
| ollama | timeout | Connection refused |

### Result Summary
- Success: N AIs / Total N AIs
- Duration: Nms
- Source: [provider] via [method]
- Verification: [method]
```

---

## 16. Prohibitions & Requirements

| FORBIDDEN | REQUIRED |
|-----------|----------|
| `npx eslint .` (full project lint) | Lint changed files only (max 20) |
| `pm2 restart` for code changes | Wait for HMR (2-3s) |
| `new Database()` | Use `getDB()` singleton |
| Working alone on complex tasks | Use `/nco-*` collaboration |
| Hardcoded UI text | Use `t('translation.key')` |
| Port 8080 | Use NCO ports (6200/6201/6260) |
| Manual curl (when MCP active) | Use MCP tools |
| "Please check this" to user | Self-debug and report results |
| Haiku disguised as NCO AI | Real AI worker only |
| Reporting without verification | Verify before reporting |
| Writing 5+ lines without AI collab | Delegate to other AIs |
| Installing Ollama in WSL | Use Windows host (localhost:11434) |

---

## 17. Quick Reference Card

### Most Common Commands

```bash
# Start system
/nco-start

# Check health
/nco-status

# Simple task (complexity 1-4)
/nco-task codex "Generate simple component"

# Medium task (complexity 5-7)
/nco-discussion "Analyze and refactor authentication"

# Complex task (complexity 8-10)
/nco-consensus "Choose state management architecture"

# All 9 AIs as one
/nco-hive "Complete project restructuring"

# Debug issues
/nco-debug

# View logs
/nco-logs

# Stop system
/nco-stop
```

### When In Doubt

Use `/nco-discussion` - it is the PRIMARY collaboration mode.

### Health Verification

```bash
curl -s localhost:6200/health | jq .
curl -s localhost:6260/api/ai-providers/enabled | jq .
pm2 status
```

---

**Document maintained by NCO Team. See CLAUDE.md for project-level instructions.**
