# NCO System Management

Skill for managing the NCO (Neural CLI Orchestrator) system startup, shutdown, and health monitoring.

## Overview

This skill provides knowledge about starting, stopping, and managing the complete NCO stack including Redis, Backend services, and the Dashboard.

## Quick Start Commands

### Start Full Stack
```bash
cd /mnt/d/NCO-Dashboard
./scripts/start-nco.sh
# or
npm run nco:start
```

### Stop All Services
```bash
./scripts/stop-nco.sh
# or
npm run nco:stop
```

### Check Status
```bash
npm run nco:status
# or
pm2 status
curl http://localhost:6200/health
```

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    NCO System Stack                          │
├─────────────────────────────────────────────────────────────┤
│  Redis (6379)                                               │
│    └── Message queue backend for BullMQ                     │
├─────────────────────────────────────────────────────────────┤
│  NCO Backend (PM2 managed)                                  │
│    ├── nco-api-gateway (6200)     - REST API               │
│    ├── nco-websocket (6201)       - Real-time streaming    │
│    ├── nco-gemini-worker          - Gemini AI worker       │
│    ├── nco-codex-worker           - OpenAI Codex worker    │
│    ├── nco-ollama-worker          - Ollama local AI        │
│    ├── nco-claude-code-worker     - Claude Code worker     │
│    ├── nco-copilot-worker         - GitHub Copilot worker  │
│    └── nco-cursor-agent-worker    - Cursor Agent worker    │
├─────────────────────────────────────────────────────────────┤
│  Dashboard (6260)                                           │
│    └── Vite dev server with React frontend                  │
└─────────────────────────────────────────────────────────────┘
```

## Service Ports

| Service | Port | Protocol |
|---------|------|----------|
| NCO API Gateway | 6200 | HTTP |
| NCO WebSocket | 6201 | WS |
| Dashboard | 6260 | HTTP |
| Redis | 6379 | TCP |

## Scripts

### start-nco.sh

Location: `/mnt/d/NCO-Dashboard/scripts/start-nco.sh`

**Features:**
- Checks and starts Redis if not running
- Starts NCO Backend via PM2
- Waits for health check before proceeding
- Starts Dashboard dev server
- Shows summary on completion

**Options:**
- `--backend-only`: Start only Redis and Backend
- `--dashboard-only`: Start only Dashboard

### stop-nco.sh

Location: `/mnt/d/NCO-Dashboard/scripts/stop-nco.sh`

**Features:**
- Stops Dashboard process
- Stops all PM2 NCO processes
- Optionally stops Redis with `--all` flag

## npm Scripts

```json
{
  "nco:start": "./scripts/start-nco.sh",
  "nco:stop": "./scripts/stop-nco.sh",
  "nco:restart": "./scripts/stop-nco.sh && ./scripts/start-nco.sh",
  "nco:backend": "./scripts/start-nco.sh --backend-only",
  "nco:status": "pm2 status && curl -s http://localhost:6200/health | jq ."
}
```

## Troubleshooting

### Redis not starting
```bash
# Check if Redis is installed
which redis-server

# Start manually
redis-server --daemonize yes

# Verify
redis-cli ping
```

### Backend health check fails
```bash
# Check PM2 logs
pm2 logs nco-api-gateway --lines 50

# Restart backend
pm2 restart all
```

### Dashboard not starting
```bash
# Check port 6260
lsof -i :6260

# Check Vite logs
cat /tmp/nco-dashboard.log

# Manual start for debugging
npm run dev
```

## Slash Commands

- `/nco-start` - Start full NCO stack
- `/nco-stop` - Stop all NCO services
- `/nco-status` - Check system health
- `/nco-backend` - Start backend only

## Related Skills

- `nco-api-reference` - NCO API documentation
- `nco-daemon-management` - AI daemon control
- `nco-task-master` - Task orchestration
