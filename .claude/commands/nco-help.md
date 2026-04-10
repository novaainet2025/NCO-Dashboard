---
description: NCO 명령어 참조 및 문서 표시
---

# NCO (Neural CLI Orchestrator) Commands


## 사용 예시

```bash
# 그냥 실행 - 전체 명령어 참조를 표시합니다
/nco-help
```

> **옵션 없음** - 모든 NCO 슬래시 명령어를 카테고리별로 정리하여 표시합니다.

## Slash Commands

### Real-time Collaboration (Recommended ⭐)

| Command | Description |
|---------|-------------|
| `/nco-realtime` | **Quick real-time AI discussion** (instant start) ⭐ |
| `/nco-discussion` | **Primary collaboration mode** (real-time multi-AI) |
| `/nco-consensus` | Real-time consensus mode (AIs reach agreement) |
| `/nco-parallel` | Real-time parallel execution (multiple AIs) |

### Legacy Commands

| Command | Description |
|---------|-------------|
| `/nco-task` | Submit task to AI provider (now with real-time) |
| `/nco-broadcast` | Broadcast to all AIs |

### AI Orchestration (NEW ⭐)

| Command | Description |
|---------|-------------|
| `/nco-hive` | **Unified AI Hive mode** (9 AIs as one) ⭐ |
| `/nco-conductor` | Chief Conductor auto-dispatch |
| `/nco-commander` | Commander hierarchy |
| `/nco-verify` | Anti-false-reporting verification |

### 3-Tier Rules System (NEW)

| Command | Description |
|---------|-------------|
| `/nco-tier1` | **TIER 1: Absolute rules** (always active) |
| `/nco-tier2` | TIER 2: Session rules (auto-loaded by task type) |
| `/nco-tier3` | TIER 3: Reference index (manual load) |

### System Management

| Command | Description |
|---------|-------------|
| `/nco-start` | **Start full NCO stack** (Redis + Backend + Dashboard) |
| `/nco-stop` | Stop all NCO services |
| `/nco-status` | System health & AI daemon status |
| `/nco-providers` | List AI providers |
| `/nco-daemons` | Manage AI daemons |
| `/nco-logs` | View engine logs |
| `/nco-workspace` | Manage workspaces |
| `/nco-skills` | List and manage skills |
| `/nco-init` | Initialize workspace |
| `/nco-help` | This help |

### OpenCode Integration (NEW)

| Command | Description |
|---------|-------------|
| `/opencode-help` | OpenCode quick reference |
| `/opencode-agents` | Sisyphus agents (oh-my-opencode) |
| `/opencode-models` | Antigravity models (free quota rotation) |
| `/opencode-run` | Run OpenCode with message |
| `/ultrawork` | Magic keyword for all features |

## Quick Start

```bash
cd /mnt/d/NCO-Dashboard
npm run nco:start     # Start everything
npm run nco:stop      # Stop everything
npm run nco:status    # Check health
```

## Port Configuration

| Service | Port |
|---------|------|
| NCO API Gateway | http://localhost:6200 |
| NCO WebSocket | ws://localhost:6201 |
| Dashboard Dev | http://localhost:6260 |

## Key API Endpoints

### Chat (Real-time First)
- `POST /api/chat/discussion/sessions` - Create real-time discussion ⭐
- `POST /api/chat/discussion/sessions/:id/messages` - Send to session
- `GET /api/chat/discussion/sessions/:id` - Get session details
- `ws://localhost:6201/discussion/:id` - WebSocket connection
- `POST /api/chat/messages` - Legacy single AI (non-streaming)
- `POST /api/chat/parallel` - Legacy parallel (non-streaming)
- `POST /api/chat/broadcast` - All AIs broadcast
- `POST /api/chat/discussion` - Legacy discussion (polling)
- `POST /api/chat/consensus` - Legacy consensus (polling)

### Daemons
- `GET /api/daemons` - List all daemons
- `POST /api/daemons/:name/start` - Start daemon
- `POST /api/daemons/:name/stop` - Stop daemon

### Tasks
- `GET /api/task-master/tasks` - List tasks
- `POST /api/task-master/tasks` - Create task
- `POST /api/task-master/tasks/:id/delegate` - Delegate

### Monitoring
- `GET /api/monitor/status` - System status
- `GET /api/monitor/queues` - Queue status
- `GET /api/events` - SSE event stream

## Paths
- Engine: `/opt/neural-cli-orchestrator/`
- Dashboard: `/mnt/d/NCO-Dashboard/`
- Skills: `/mnt/d/NCO-Dashboard/.nco-skills/`

## AI Providers
gemini, gemini-api, codex, ollama, claude-code, copilot, cursor-agent, aider, opencode

**Recommended for Real-time:**
- `gemini` + `claude-code` (best combination)
- `gemini` + `claude-code` + `cursor-agent` (architecture discussions)
- `gemini` + `claude-code` + `aider` (code refactoring)

## Documentation
- API Reference: `.nco-skills/nco-api-reference/SKILL.md`
- CLAUDE.md: Project instructions
