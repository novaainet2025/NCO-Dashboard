# CLI-Dashboard Sync Architecture

Real-time synchronization between NCO CLI (Claude Code) and NCO Dashboard via the Commander Activity System.

## System Overview

```
Claude Code CLI          →  Commander Activity API  →  NCO Dashboard
(nco-statusline.sh)        (Vite Plugin)               (React Components)
      ↓                           ↓                           ↓
   Record                   Persist State              Subscribe
   Activity                  (JSON File)                 (SSE Stream)
```

The Commander Activity System enables bi-directional CLI-Dashboard sync through:
- **Activity Recording**: CLI records what AIs are doing
- **File Persistence**: State persisted to `/tmp/nco-commander-state.json`
- **SSE Real-time Broadcast**: Dashboard subscribes to live activity stream
- **100% Sync Recovery**: State file ensures sync even after refresh

---

## Commander Activity System

### Core Components

**Activity Stream** (`src/lib/commander/activity-stream.ts`)
- Singleton `CommanderActivityStream` class
- Maintains in-memory activity log and commander state
- Publishes events to listeners (React hooks, Vite plugin)
- Tracks 100 most recent activities

**Activity Types**
```typescript
'command'           // Commander issued command
'task_assigned'     // Task assigned to worker
'task_started'      // Worker started task
'task_progress'     // Task progress update
'task_completed'    // Task completed
'task_failed'       // Task failed
'verification'      // Cross-verification activity
'discussion'        // AI discussion/collaboration
'error'             // Error occurred
```

**Commander Roles**
```typescript
'commander'  // Primary AI (Claude Code)
'supervisor' // Secondary AI (Gemini)
'worker'     // Executing AI
'verifier'   // Verification AI
```

---

## API Endpoints (`/api/commander/*`)

### GET /api/commander/active-workers
Returns current active workers for CLI statusline.
```bash
curl http://localhost:6260/api/commander/active-workers
# { "activeWorkers": ["claude-code", "gemini"], "count": 2 }
```

### GET /api/commander/activities
Fetch recent activities with optional filtering.
```bash
# All activities (limit 50)
curl http://localhost:6260/api/commander/activities?limit=50

# Filter by worker
curl http://localhost:6260/api/commander/activities?worker=claude-code

# Filter by type
curl http://localhost:6260/api/commander/activities?type=task_completed
```

**Response**
```json
{
  "success": true,
  "activities": [
    {
      "id": "act-abc123-def4",
      "timestamp": "2026-01-10T10:30:00Z",
      "type": "task_completed",
      "role": "worker",
      "worker": "claude-code",
      "title": "claude-code Completed Task",
      "description": "Task result...",
      "status": "completed",
      "progress": 100,
      "duration": 5000
    }
  ],
  "total": 1
}
```

### GET /api/commander/state
Returns full commander state.
```bash
curl http://localhost:6260/api/commander/state
```

### POST /api/commander/activity
Record new activity from CLI.
```bash
curl -X POST http://localhost:6260/api/commander/activity \
  -H "Content-Type: application/json" \
  -d '{
    "type": "task_started",
    "role": "worker",
    "worker": "claude-code",
    "title": "Starting task",
    "description": "Analyzing code...",
    "status": "in_progress"
  }'
```

### POST /api/commander/worker-start
Shortcut for recording task start.
```bash
curl -X POST http://localhost:6260/api/commander/worker-start \
  -d '{"worker": "claude-code", "task": "code review", "taskId": "task-123"}'
```

### POST /api/commander/worker-complete
Shortcut for recording task completion.
```bash
curl -X POST http://localhost:6260/api/commander/worker-complete \
  -d '{"worker": "claude-code", "result": "Review complete", "duration": 5000}'
```

### POST /api/commander/worker-fail
Shortcut for recording task failure.
```bash
curl -X POST http://localhost:6260/api/commander/worker-fail \
  -d '{"worker": "claude-code", "error": "Rate limited"}'
```

### GET /api/commander/stream
Server-Sent Events stream for real-time updates.
```bash
curl http://localhost:6260/api/commander/stream

# Server pushes events:
# event: state
# data: {...state...}
#
# event: commander_activity
# data: {...activity...}
```

---

## Data Flow: CLI → API → File → Dashboard

### 1. CLI Records Activity (nco-statusline.sh)

Claude Code CLI hook records when an AI starts/completes tasks:

```bash
# From nco-statusline.sh
curl -X POST http://localhost:6260/api/commander/worker-start \
  -d '{"worker": "'$AI'", "task": "'$TASK'", "taskId": "'$TASK_ID'"}'
```

### 2. Vite Plugin Processes Activity

**Vite Plugin** (`plugins/vite-commander-activity-plugin.ts`)
- Receives POST request with activity data
- Validates required fields: `type`, `worker`, `title`
- Updates in-memory commander state
- **Saves to file**: `/tmp/nco-commander-state.json`
- Broadcasts to all SSE clients

```typescript
// Activity recorded in plugin
recordActivity({
  type: 'task_started',
  role: 'worker',
  worker: 'claude-code',
  title: 'Starting task',
  description: '...'
})

// State persisted to file
fs.writeFileSync('/tmp/nco-commander-state.json',
  JSON.stringify(commanderState, null, 2))

// Broadcast to SSE clients
broadcastSSE('commander_activity', { activity, ... })
```

### 3. File Persistence

**Location**: `/tmp/nco-commander-state.json`

**Content**
```json
{
  "activeWorkers": ["claude-code", "gemini"],
  "currentCommand": "Code review",
  "recentActivities": [...100 most recent activities...],
  "stats": {
    "totalCommands": 42,
    "tasksAssigned": 127,
    "tasksCompleted": 119,
    "tasksFailed": 3,
    "verificationsPassed": 98,
    "verificationsFailed": 2
  },
  "lastUpdated": "2026-01-10T10:30:00Z"
}
```

**Benefits**:
- Survives dashboard refresh
- CLI can read state without API dependency
- Enables 100% sync recovery
- Used by CLI statusline for display

### 4. Dashboard Subscribes (Real-time)

**Hook** (`hooks/useCommanderActivity.ts`)
- Subscribes to activity stream
- Receives SSE updates from `/api/commander/stream`
- Filters by activity type or worker
- Maximum 100 activities in-memory

**Usage**
```typescript
const { activities, activeWorkers, stats } = useCommanderActivity({
  maxActivities: 100,
  filterTypes: ['task_completed'],
  refreshInterval: 5000 // manual refresh every 5s
})
```

---

## SSE Real-time Sync Mechanism

### Server-Sent Events Stream

**Endpoint**: `GET /api/commander/stream`

**Connection Lifecycle**
```
Client connects
    ↓
Server sends full state ("state" event)
    ↓
Client holds connection (keep-alive)
    ↓
Server broadcasts changes ("commander_activity" event)
    ↓
Heartbeat every 30 seconds (:heartbeat)
    ↓
Client disconnects → cleanup
```

**Event Types**

1. **Initial State** (on connect)
```
event: state
data: {"activeWorkers": [], "recentActivities": [...], ...}
```

2. **Activity Update** (on new activity)
```
event: commander_activity
data: {
  "type": "commander_activity",
  "activity": {...},
  "source": "server",
  "timestamp": 1610101800000
}
```

3. **Heartbeat** (every 30s)
```
:heartbeat
```

### Dashboard Connection Pattern

```typescript
// In useCommanderActivity hook
useEffect(() => {
  const eventSource = new EventSource('/api/commander/stream')

  eventSource.addEventListener('state', (e) => {
    setState(JSON.parse(e.data))
  })

  eventSource.addEventListener('commander_activity', (e) => {
    const { activity } = JSON.parse(e.data)
    setActivities(prev => [activity, ...prev].slice(0, 100))
  })

  return () => eventSource.close()
}, [])
```

---

## CLI Statusline Integration

### nco-statusline.sh Hook

**Location**: `.claude/hooks/nco-statusline.sh`

**Responsibilities**
- Displays AI daemon status (green/red/gray)
- Shows active workers from `/api/commander/active-workers`
- Displays command counter from state
- Updates in real-time as Claude Code executes tasks

**Sample Output**
```
Model: claude-3.5-sonnet | API: ✓ | WS: ✓
Workers: 2/9 | Commands: 42 | Tasks: 119/127 | Failed: 3
  Cla: ● Gem: ● GmA: ○ Cdx: ○ Oll: ○ Cop: ○ Cur: ○ Aid: ○ Opn: ○
```

**Integration Points**
```bash
# 1. Check active workers
curl http://localhost:6260/api/commander/active-workers

# 2. Get current state
curl http://localhost:6260/api/commander/state

# 3. Record activity when Claude Code starts task
curl -X POST http://localhost:6260/api/commander/worker-start \
  -d '{"worker": "claude-code", "task": "...", ...}'

# 4. Record when Claude Code completes task
curl -X POST http://localhost:6260/api/commander/worker-complete \
  -d '{"worker": "claude-code", "result": "...", ...}'
```

---

## Sync State Recovery

### 100% Sync After Dashboard Refresh

**Scenario**: User closes and reopens dashboard

1. **Plugin startup**: Loads state from `/tmp/nco-commander-state.json`
2. **Client connects**: SSE endpoint sends full state
3. **Activities restored**: Up to 100 most recent activities loaded
4. **No data loss**: CLI-recorded activities persist across refreshes

```typescript
// In plugin startup
function loadState(): void {
  if (fs.existsSync(ACTIVITY_STATE_FILE)) {
    commanderState = JSON.parse(
      fs.readFileSync(ACTIVITY_STATE_FILE, 'utf-8')
    )
  }
}
```

---

## Implementation Checklist

| Component | File | Status |
|-----------|------|--------|
| Activity Stream | `src/lib/commander/activity-stream.ts` | ✅ |
| Vite Plugin | `plugins/vite-commander-activity-plugin.ts` | ✅ |
| React Hook | `src/hooks/useCommanderActivity.ts` | ✅ |
| CLI Integration | `.claude/hooks/nco-statusline.sh` | ✅ |
| Persistent State | `/tmp/nco-commander-state.json` | ✅ |
| Component | `src/components/commander/CommanderActivityPanel.tsx` | ✅ |

---

## Best Practices

1. **Activity Recording**: Always include `type`, `worker`, and `title`
2. **Worker Tracking**: Use `task_started`/`task_completed` for accurate active worker count
3. **File Persistence**: State file updated on every activity (auto-recovery)
4. **SSE Heartbeat**: 30-second heartbeat prevents stale connections
5. **Activity Limit**: Keep 100 most recent activities for memory efficiency
6. **Filtering**: Use hooks' `filterTypes` or `filterWorkers` for dashboard views
