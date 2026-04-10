# Commander Activity API Reference

Real-time worker activity synchronization between CLI and Dashboard for unified system monitoring.

## Overview

The Commander Activity API enables:
- **CLI-Dashboard Sync**: Share worker status between CLI statusline and web dashboard
- **Real-time Updates**: Server-Sent Events (SSE) stream for live activity broadcast
- **Activity Logging**: Record task lifecycle events (start, complete, fail)
- **State Persistence**: File-based state sync across processes

**File Location**: `plugins/vite-commander-activity-plugin.ts`
**Dev Server**: `http://localhost:6260`
**Persistence**: `/tmp/nco-commander-state.json`

---

## Endpoints

### GET `/api/commander/active-workers`
List currently active workers.

**Response** (200 OK):
```json
{
  "success": true,
  "activeWorkers": ["claude-code", "gemini"],
  "count": 2,
  "lastUpdated": "2026-01-10T15:30:45.123Z"
}
```

**CLI Usage**:
```bash
curl -s http://localhost:6260/api/commander/active-workers | jq '.activeWorkers[]'
# Output: claude-code, gemini
```

---

### GET `/api/commander/activities`
Fetch recent activities with optional filtering.

**Query Parameters**:
| Param | Type | Default | Description |
|-------|------|---------|-------------|
| `limit` | int | 50 | Max activities returned |
| `worker` | string | - | Filter by worker name |
| `type` | string | - | Filter by activity type |

**Example**: Get last 10 activities for `claude-code`:
```bash
curl "http://localhost:6260/api/commander/activities?limit=10&worker=claude-code"
```

**Response**:
```json
{
  "success": true,
  "activities": [
    {
      "id": "act-3jkh9a-f2k1",
      "timestamp": "2026-01-10T15:30:45.123Z",
      "type": "task_completed",
      "role": "worker",
      "worker": "claude-code",
      "title": "claude-code Completed Task",
      "description": "Code review completed successfully",
      "status": "completed",
      "progress": 100,
      "duration": 8500
    }
  ],
  "total": 1
}
```

**Activity Types**:
- `command` - High-level command execution
- `task_started` - Worker began processing
- `task_completed` - Task finished successfully
- `task_failed` - Task encountered error
- `task_assigned` - Commander assigned task to worker

---

### GET `/api/commander/state`
Full commander state snapshot.

**Response**:
```json
{
  "success": true,
  "state": {
    "activeWorkers": ["claude-code", "gemini"],
    "currentCommand": "Code review for auth module",
    "recentActivities": [],
    "stats": {
      "totalCommands": 42,
      "tasksAssigned": 156,
      "tasksCompleted": 152,
      "tasksFailed": 4,
      "verificationsPassed": 89,
      "verificationsFailed": 2
    },
    "lastUpdated": "2026-01-10T15:30:45.123Z"
  }
}
```

---

### POST `/api/commander/activity`
Record arbitrary activity event.

**Required Fields**:
- `type` (string): Activity type
- `worker` (string): Worker identifier
- `title` (string): Human-readable title

**Optional Fields**:
- `role` (string): Worker role (default: "worker")
- `targetWorker` (string): Destination worker
- `description` (string): Detailed description
- `status` (string): Current status
- `progress` (number): 0-100
- `duration` (number): Milliseconds
- `metadata` (object): Custom data

**Example**:
```bash
curl -X POST http://localhost:6260/api/commander/activity \
  -H "Content-Type: application/json" \
  -d '{
    "type": "command",
    "worker": "nco-cli",
    "title": "Code Generation",
    "description": "Generate React component",
    "role": "commander"
  }'
```

**Response** (201 Created):
```json
{
  "success": true,
  "activity": {
    "id": "act-3jkh9a-f2k1",
    "timestamp": "2026-01-10T15:30:45.123Z",
    "type": "command",
    "worker": "nco-cli",
    "title": "Code Generation",
    "description": "Generate React component",
    "role": "commander"
  }
}
```

---

### POST `/api/commander/worker-start`
Task lifecycle: worker started.

```bash
curl -X POST http://localhost:6260/api/commander/worker-start \
  -H "Content-Type: application/json" \
  -d '{
    "worker": "claude-code",
    "task": "Code review for authentication module",
    "taskId": "task-abc123"
  }'
```

---

### POST `/api/commander/worker-complete`
Task lifecycle: worker completed successfully.

```bash
curl -X POST http://localhost:6260/api/commander/worker-complete \
  -H "Content-Type: application/json" \
  -d '{
    "worker": "claude-code",
    "result": "Code review passed: 5 minor suggestions",
    "duration": 8500,
    "taskId": "task-abc123"
  }'
```

---

### POST `/api/commander/worker-fail`
Task lifecycle: worker failed.

```bash
curl -X POST http://localhost:6260/api/commander/worker-fail \
  -H "Content-Type: application/json" \
  -d '{
    "worker": "gemini",
    "error": "Rate limit exceeded (429)",
    "taskId": "task-def456"
  }'
```

---

### GET `/api/commander/stream` (SSE)
Real-time activity stream via Server-Sent Events.

**Usage**:
```bash
curl -N http://localhost:6260/api/commander/stream
```

**Events**:
- `state` - Initial commander state
- `commander_activity` - New activity recorded
- `state_cleared` - Activities reset

**Event Format**:
```
event: commander_activity
data: {"type":"commander_activity","activity":{...},"source":"server","timestamp":1234567890}

:heartbeat

event: state_cleared
data: {"timestamp":1234567890}
```

---

### DELETE `/api/commander/clear`
Reset all activities and statistics.

```bash
curl -X DELETE http://localhost:6260/api/commander/clear
```

**Response**:
```json
{
  "success": true,
  "message": "Activities cleared"
}
```

---

## CLI Statusline Integration

### Display Active Workers
Add to `.claude/hooks/nco-statusline.sh`:

```bash
#!/bin/bash
# Get active workers
ACTIVE=$(curl -s http://localhost:6260/api/commander/active-workers | jq -r '.activeWorkers[]')

# Display count
COUNT=$(echo "$ACTIVE" | wc -l)
echo "🧠 Workers: $COUNT active"

# Show worker names
for worker in $ACTIVE; do
  echo "  ├─ $worker"
done
```

### Real-time Activity Stream
```bash
# Watch live activity
curl -N http://localhost:6260/api/commander/stream | while read line; do
  [[ $line == data:* ]] && echo "${line#data: }" | jq .
done
```

---

## JavaScript Client Usage

### React Hook
```typescript
import { useState, useEffect } from 'react';

function useCommanderActivity() {
  const [state, setState] = useState(null);

  useEffect(() => {
    const es = new EventSource('http://localhost:6260/api/commander/stream');

    es.addEventListener('state', (e) => {
      setState(JSON.parse(e.data));
    });

    es.addEventListener('commander_activity', (e) => {
      const activity = JSON.parse(e.data).activity;
      setState(s => ({
        ...s,
        recentActivities: [activity, ...s.recentActivities].slice(0, 100)
      }));
    });

    return () => es.close();
  }, []);

  return state;
}
```

### HTTP Fetch
```typescript
async function recordActivity(activity) {
  const res = await fetch('http://localhost:6260/api/commander/activity', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(activity)
  });
  return res.json();
}
```

---

## State Persistence

Commander state persists to `/tmp/nco-commander-state.json`:

```json
{
  "activeWorkers": ["claude-code"],
  "currentCommand": "Fix auth bug",
  "recentActivities": [...],
  "stats": {...},
  "lastUpdated": "2026-01-10T15:30:45.123Z"
}
```

File is automatically:
- Loaded on plugin initialization
- Updated on every activity record
- Synchronized across multiple processes

---

## Error Handling

All endpoints return error structure on failure:

```json
{
  "success": false,
  "error": "Missing required fields: type, worker, title"
}
```

**Common Errors**:
| HTTP | Message | Cause |
|------|---------|-------|
| 400 | Missing required fields | Incomplete POST body |
| 400 | Invalid JSON | Malformed JSON in request |
| 500 | Unknown error | Server-side exception |

---

## Performance

- **Memory**: ~500KB per 100 activities
- **Disk**: 5-50KB state file (minimal)
- **SSE Clients**: Up to 100 concurrent streams
- **Activity Retention**: Last 100 activities in memory
- **Heartbeat**: 30-second keepalive for SSE
