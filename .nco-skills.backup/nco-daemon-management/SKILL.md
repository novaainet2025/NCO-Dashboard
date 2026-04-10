---
name: NCO Daemon Management
description: Managing NCO AI daemon processes - start, stop, restart, status
version: 2.0.0
category: nco-core
author: NCO Team
tags: [nco, daemon, ai, process-management]
---

# NCO Daemon Management

NCO AI 데몬 프로세스 관리

## AI Daemons

| Daemon | Description |
|--------|-------------|
| gemini | Google Gemini AI daemon |
| codex | OpenAI Codex daemon |
| ollama | Ollama local LLM daemon |
| claude-code | Claude Code daemon |
| copilot | GitHub Copilot daemon |
| cursor-agent | Cursor Agent daemon |

## List All Daemons

```bash
curl -s http://localhost:6200/api/daemons
```

Response:
```json
{
  "success": true,
  "daemons": [
    {
      "name": "gemini",
      "status": "running",
      "pid": 12345,
      "uptime": "2h 30m",
      "lastActivity": "2025-12-09T10:00:00Z",
      "tasksCompleted": 150,
      "currentLoad": 2
    }
  ]
}
```

## Get Daemon Status

```bash
curl -s http://localhost:6200/api/daemons/gemini/status
```

Response:
```json
{
  "success": true,
  "daemon": {
    "name": "gemini",
    "status": "running",
    "pid": 12345,
    "metrics": {
      "tasksCompleted": 150,
      "tasksFailed": 3,
      "avgResponseTime": 1200,
      "queueLength": 0
    }
  }
}
```

## Start Daemon

```bash
curl -s -X POST http://localhost:6200/api/daemons/gemini/start \
  -H "Authorization: Bearer test-token"
```

Response:
```json
{
  "success": true,
  "message": "Daemon gemini started",
  "pid": 12345
}
```

## Stop Daemon

```bash
curl -s -X POST http://localhost:6200/api/daemons/gemini/stop \
  -H "Authorization: Bearer test-token"
```

Response:
```json
{
  "success": true,
  "message": "Daemon gemini stopped"
}
```

## Restart Daemon

```bash
curl -s -X POST http://localhost:6200/api/daemons/gemini/restart \
  -H "Authorization: Bearer test-token"
```

Response:
```json
{
  "success": true,
  "message": "Daemon gemini restarted",
  "newPid": 12346
}
```

## Get Daemons by Workspace

```bash
curl -s http://localhost:6200/api/daemons/by-workspace
```

## WebSocket Daemon Status

실시간 데몬 상태 모니터링:

```javascript
const ws = new WebSocket('ws://localhost:6201/ws/daemon-status');
ws.onmessage = (event) => {
  const status = JSON.parse(event.data);
  console.log('Daemon status:', status);
};
```

## Health Check Integration

데몬 상태는 전체 헬스 체크에 포함됨:

```bash
curl -s http://localhost:6200/health/status
```

## Error Handling

### Daemon Not Found
```json
{
  "success": false,
  "error": "Daemon not found",
  "code": "DAEMON_NOT_FOUND"
}
```

### Daemon Already Running
```json
{
  "success": false,
  "error": "Daemon already running",
  "code": "DAEMON_ALREADY_RUNNING"
}
```

### Permission Denied
```json
{
  "success": false,
  "error": "Permission denied",
  "code": "UNAUTHORIZED"
}
```

## Operational Patterns

### 1. Health Check Flow
```bash
# Check overall health
curl -s http://localhost:6200/health

# If unhealthy, check daemons
curl -s http://localhost:6200/api/daemons

# Restart failed daemons
curl -s -X POST http://localhost:6200/api/daemons/gemini/restart \
  -H "Authorization: Bearer test-token"
```

### 2. Rolling Restart
```bash
for daemon in gemini codex ollama; do
  curl -s -X POST http://localhost:6200/api/daemons/$daemon/restart \
    -H "Authorization: Bearer test-token"
  sleep 5
done
```

### 3. Load Balancing Check
```bash
curl -s http://localhost:6200/api/daemons | \
  jq '.daemons | sort_by(.currentLoad) | .[0].name'
```

---
**Test Status**: Verified 2025-12-09
