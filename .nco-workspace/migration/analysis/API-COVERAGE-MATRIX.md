# NCO Backend API Coverage Matrix

**Visual representation of API implementation status across all categories**

---

## Coverage Overview

```
Total Endpoints Required: 50+
Implementation Rate: 18% (9/50)

████░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 18%

Legend:
  █ Implemented (9)
  ░ Missing (41+)
```

---

## Category-Level Coverage

```
Core Tasks         █████████░░░   50%  (4/8)
Queue Management   ████████████  100%  (4/4)
Daemon Control     ░░░░░░░░░░░░    0%  (0/6)
Chat System        ░░░░░░░░░░░░    0%  (0/5)
Statistics         ░░░░░░░░░░░░    0%  (0/5)
Rate Limiting      ████████████  100%  (2/2)
Cache              ████████████  100%  (2/2)
Health/Recovery    ███░░░░░░░░░   25%  (1/4)
File Operations    ░░░░░░░░░░░░    0%  (0/7)
Skills             ░░░░░░░░░░░░    0%  (0/3)
Advanced Features  ░░░░░░░░░░░░    0%  (0/4+)
```

---

## Detailed Endpoint Matrix

### Task Management (50% Coverage)

| Endpoint | Method | Status | Priority | Frontend Usage |
|----------|--------|--------|----------|----------------|
| `/api/tasks` | POST | ✅ DONE | Core | NCOIntegratedChat, AITestPanel |
| `/api/tasks/:id` | GET | ✅ DONE | Core | TaskList, TaskDetailModal |
| `/api/tasks/:id` | DELETE | ✅ DONE | Core | TaskList, StuckTaskCleanup |
| `/health` | GET | ✅ DONE | Core | HealthDashboard |
| `/api/tasks` | GET | ❌ TODO | HIGH | TaskList (all tasks) |
| `/api/tasks/cleanup-pending` | POST | ❌ TODO | HIGH | StatsCards |
| `/api/tasks/delete-multiple` | POST | ❌ TODO | HIGH | StuckTaskCleanup |
| `/api/tasks/:id/status` | GET | ❌ TODO | MED | AITestPanel |

**Impact**: Basic task operations work, but no list/bulk operations

---

### Queue Management (100% Coverage) ✅

| Endpoint | Method | Status | Priority | Frontend Usage |
|----------|--------|--------|----------|----------------|
| `/api/queues` | GET | ✅ DONE | Core | DashboardPage, StatsCards |
| `/api/queues/:ai` | GET | ✅ DONE | Core | ChatSidebar |
| `/api/queues/:ai/pause` | POST | ✅ DONE | Core | ChatSidebar |
| `/api/queues/:ai/resume` | POST | ✅ DONE | Core | ChatSidebar |

**Impact**: Queue management fully functional

---

### Daemon Control (0% Coverage) ⛔

| Endpoint | Method | Status | Priority | Frontend Usage |
|----------|--------|--------|----------|----------------|
| `/api/daemons` | GET | ❌ TODO | CRITICAL | DaemonMonitor |
| `/api/daemons/status` | GET | ❌ TODO | CRITICAL | AITestPanel, DashboardPage |
| `/api/daemons/:name/start` | POST | ❌ TODO | CRITICAL | DaemonMonitor |
| `/api/daemons/:name/stop` | POST | ❌ TODO | CRITICAL | DaemonMonitor |
| `/api/daemons/:name/restart` | POST | ❌ TODO | CRITICAL | DaemonMonitor |
| `/api/daemons/restart-all` | POST | ❌ TODO | CRITICAL | DashboardPage (Restart All button) |

**Impact**: Cannot control NCO processes from Dashboard (PM2 CLI only)

**Workaround**: SSH access + `pm2 restart nco-api-gateway`

---

### Chat System (0% Coverage) ⛔

| Endpoint | Method | Status | Priority | Frontend Usage |
|----------|--------|--------|----------|----------------|
| `/api/chat/messages` | POST | ❌ TODO | CRITICAL | ChatSidebar, AITestPanel |
| `/api/chat/messages` | GET | ❌ TODO | CRITICAL | ChatSidebar (history) |
| `/api/chat/messages` | DELETE | ❌ TODO | CRITICAL | ChatSidebar (clear) |
| `/api/chat/ais` | GET | ❌ TODO | CRITICAL | ChatSidebar (AI list) |
| `/api/chat/workspaces` | GET | ❌ TODO | CRITICAL | ChatSidebar (workspace list) |

**Impact**: Chat history not saved, workspaces broken, AI status hardcoded

**Workaround**: Use `/api/tasks` directly, no history

---

### Statistics & Monitoring (0% Coverage) ⛔

| Endpoint | Method | Status | Priority | Frontend Usage |
|----------|--------|--------|----------|----------------|
| `/api/stats` | GET | ❌ TODO | CRITICAL | DashboardPage (main stats) |
| `/api/monitoring/auto-recovery-status` | GET | ❌ TODO | CRITICAL | DashboardPage, EventMonitoringPage |
| `/api/tasks/queue/summary` | GET | ❌ TODO | CRITICAL | DashboardPage |
| `/api/monitoring/last-heartbeat` | GET | ❌ TODO | CRITICAL | DashboardPage, EventMonitoringPage |
| `/api/monitoring/events` | GET | ❌ TODO | HIGH | EventMonitoringPage |

**Impact**: Dashboard stats empty, monitoring non-functional

**Workaround**: Use `/api/queues` for basic queue info

---

### Rate Limiting (100% Coverage) ✅

| Endpoint | Method | Status | Priority | Frontend Usage |
|----------|--------|--------|----------|----------------|
| `/api/rate-limits` | GET | ✅ DONE | Core | AIStatusPanel |
| `/api/rate-limits/:ai` | DELETE | ✅ DONE | Core | AIStatusPanel |

**Impact**: Rate limit monitoring fully functional

---

### Cache Management (100% Coverage) ✅

| Endpoint | Method | Status | Priority | Frontend Usage |
|----------|--------|--------|----------|----------------|
| `/api/cache/metrics` | GET | ✅ DONE | Core | Debug panels |
| `/api/cache/clear` | POST | ✅ DONE | Core | Debug panels |

**Impact**: Cache management fully functional

---

### Health & Recovery (25% Coverage)

| Endpoint | Method | Status | Priority | Frontend Usage |
|----------|--------|--------|----------|----------------|
| `/health` | GET | ✅ DONE | Core | HealthDashboard (basic) |
| `/api/health/status` | GET | ❌ TODO | HIGH | HealthMonitoringPage (detailed) |
| `/api/health/alerts` | GET | ❌ TODO | HIGH | HealthMonitoringPage |
| `/api/recovery/stats` | GET | ❌ TODO | HIGH | RecoveryDashboard |
| `/api/recovery/timeline` | GET | ❌ TODO | HIGH | RecoveryDashboard |

**Impact**: Health monitoring limited to basic check, no recovery tracking

**Workaround**: Use `/health` for basic status

---

### File Operations (0% Coverage)

| Endpoint | Method | Status | Priority | Frontend Usage |
|----------|--------|--------|----------|----------------|
| `/api/file-tree/workspaces` | GET | ❌ TODO | MED | FileTreePage |
| `/api/file-tree/file` | POST | ❌ TODO | MED | FileTreePage (read) |
| `/api/file-tree/new-file` | POST | ❌ TODO | MED | FileTreePage |
| `/api/file-tree/new-folder` | POST | ❌ TODO | MED | FileTreePage |
| `/api/file-tree/rename` | POST | ❌ TODO | MED | FileTreePage |
| `/api/file-tree/changes/:taskId` | GET | ❌ TODO | MED | DiffViewer |
| `/api/file-tree/apply-changes` | POST | ❌ TODO | MED | DiffViewer |

**Impact**: File browser non-functional

**Workaround**: Use VSCode directly

---

### Skills & Marketplace (0% Coverage)

| Endpoint | Method | Status | Priority | Frontend Usage |
|----------|--------|--------|----------|----------------|
| `/api/skills/marketplace/download` | POST | ❌ TODO | MED | SkillsMarketplace |
| `/api/skills/download-stats` | GET | ❌ TODO | MED | SkillsMarketplace |
| `/api/skills/:name/content` | GET | ❌ TODO | MED | SkillsManagement |

**Impact**: Skills marketplace non-functional

**Workaround**: Manual plugin installation in `.nco-workspace/plugins/`

---

### Task Master System (0% Coverage)

| Endpoint | Method | Status | Priority | Frontend Usage |
|----------|--------|--------|----------|----------------|
| `/api/task-master/stats` | GET | ❌ TODO | HIGH | TaskMasterPage |
| `/api/task-master/workspaces` | GET | ❌ TODO | HIGH | TaskMasterPage |
| `/api/task-master/search` | GET | ❌ TODO | HIGH | TaskMasterPage |
| `/api/task-master/tasks/:id/delegate` | POST | ❌ TODO | HIGH | TaskMasterPage |

**Impact**: Task Master orchestration non-functional

**Workaround**: None - feature disabled

---

### Advanced Features (0% Coverage)

| Category | Endpoints | Status | Priority | Frontend Usage |
|----------|-----------|--------|----------|----------------|
| Personas | 4 | ❌ TODO | MED | PersonaManagementPage |
| Collaboration | 2 | ❌ TODO | MED | CollaborationTimeline |
| Debug Tools | 3 | ❌ TODO | MED | Debug panels |
| Self-Evolving | 3 | ❌ TODO | LOW | SelfEvolvingPage |

**Impact**: Advanced features disabled

**Workaround**: None - features not critical

---

## Priority Heatmap

```
CRITICAL (Frontend Blocked)
┌──────────────────────────────────────────────────────────┐
│ Daemon Control       [░░░░░░] 0% (0/6)  ⛔ HIGHEST       │
│ Chat System          [░░░░░] 0% (0/5)   ⛔ HIGHEST       │
│ Statistics/Monitor   [░░░░░] 0% (0/5)   ⛔ HIGHEST       │
└──────────────────────────────────────────────────────────┘

HIGH (Degraded UX)
┌──────────────────────────────────────────────────────────┐
│ Task Extended        [░░░] 0% (0/4)     🔴 HIGH          │
│ Task Master          [░░░░] 0% (0/4)    🔴 HIGH          │
│ Health/Recovery      [█░░] 25% (1/4)    🔴 HIGH          │
└──────────────────────────────────────────────────────────┘

MEDIUM (Can Be Deferred)
┌──────────────────────────────────────────────────────────┐
│ File Operations      [░░░░░░░] 0% (0/7)  🟡 MEDIUM       │
│ Skills/Marketplace   [░░░] 0% (0/3)      🟡 MEDIUM       │
│ Advanced Features    [░░░░+] 0% (0/4+)   🟡 MEDIUM       │
└──────────────────────────────────────────────────────────┘

COMPLETE (No Action Needed)
┌──────────────────────────────────────────────────────────┐
│ Queue Management     [████] 100% (4/4)   ✅ COMPLETE     │
│ Rate Limiting        [██] 100% (2/2)     ✅ COMPLETE     │
│ Cache Management     [██] 100% (2/2)     ✅ COMPLETE     │
│ Core Tasks           [████] 50% (4/8)    ⚠️ PARTIAL      │
└──────────────────────────────────────────────────────────┘
```

---

## Frontend Impact Analysis

### Pages Completely Non-Functional (10)

Due to missing APIs, these pages show no data or errors:

1. **DashboardPage** - Missing `/api/stats`, `/api/monitoring/*`
2. **TaskMasterPage** - Missing `/api/task-master/*`
3. **EventMonitoringPage** - Missing `/api/monitoring/events`
4. **FileTreePage** - Missing `/api/file-tree/*`
5. **SkillsMarketplace** - Missing `/api/skills/*`
6. **PersonaManagementPage** - Missing `/api/personas/*`
7. **RecoveryDashboard** - Missing `/api/recovery/*`
8. **HealthMonitoringPage** - Missing `/api/health/*` (detailed)
9. **SelfEvolvingPage** - Missing `/api/self-evolving/*`
10. **MessageMonitorPage** - Missing `/api/monitor/*`

### Pages Partially Functional (5)

Basic features work, advanced features broken:

1. **ChatSidebar** - Can submit tasks, but no history/workspaces
2. **TaskList** - Can view/delete individual tasks, no bulk ops
3. **AITestPanel** - Can test tasks, but no daemon control
4. **DaemonMonitor** - Shows nothing (missing `/api/daemons`)
5. **HealthDashboard** - Basic health only (missing alerts)

### Components Completely Functional (3)

These work with current API:

1. **Queue Management** - Full control (pause/resume)
2. **Rate Limit Panel** - Full monitoring and control
3. **Cache Management** - Full control

---

## Implementation Sequence (Optimal Order)

### Week 1-2: Critical Path (15 endpoints)

**Phase 1A: Daemon Management** (Days 1-3)
```
✓ GET /api/daemons                    # List processes
✓ GET /api/daemons/status             # Health check
✓ POST /api/daemons/:name/start       # Start daemon
✓ POST /api/daemons/:name/stop        # Stop daemon
✓ POST /api/daemons/:name/restart     # Restart daemon
✓ POST /api/daemons/restart-all       # Restart all

Unblocks: DashboardPage, DaemonMonitor, AITestPanel
```

**Phase 1B: Statistics** (Days 4-6)
```
✓ GET /api/stats                      # Dashboard stats
✓ GET /api/monitoring/auto-recovery   # Recovery status
✓ GET /api/tasks/queue/summary        # Queue summary
✓ GET /api/monitoring/last-heartbeat  # Heartbeat
✓ GET /api/monitoring/events          # Event log

Unblocks: DashboardPage, EventMonitoringPage
```

**Phase 1C: Chat System** (Days 7-10)
```
✓ POST /api/chat/messages             # Send message
✓ GET /api/chat/messages              # Get history
✓ DELETE /api/chat/messages           # Clear history
✓ GET /api/chat/ais                   # AI list
✓ GET /api/chat/workspaces            # Workspace list

Unblocks: ChatSidebar, AITestPanel (full features)
```

**Phase 1 Result**: 30% coverage, core Dashboard functional

---

### Week 3: High Priority (8 endpoints)

**Phase 2A: Task Extended** (Days 11-12)
```
✓ GET /api/tasks                      # List all
✓ POST /api/tasks/cleanup-pending     # Cleanup
✓ POST /api/tasks/delete-multiple     # Bulk delete
✓ GET /api/tasks/:id/status           # Detailed status

Unblocks: TaskList (bulk ops), StuckTaskCleanup
```

**Phase 2B: Task Master** (Days 13-15)
```
✓ GET /api/task-master/stats          # Stats
✓ GET /api/task-master/workspaces     # Workspaces
✓ GET /api/task-master/search         # Search
✓ POST /api/task-master/tasks/:id/delegate  # Delegate

Unblocks: TaskMasterPage (full features)
```

**Phase 2 Result**: 46% coverage, task management efficient

---

### Week 4+: Medium Priority (18+ endpoints)

**Phase 3A: Health/Recovery** (Days 16-17)
```
✓ GET /api/health/status              # Detailed health
✓ GET /api/health/alerts              # Alerts
✓ GET /api/recovery/stats             # Recovery stats
✓ GET /api/recovery/timeline          # Recovery events

Unblocks: HealthMonitoringPage, RecoveryDashboard
```

**Phase 3B: File Operations** (Days 18-21)
```
✓ GET /api/file-tree/workspaces
✓ POST /api/file-tree/file
✓ POST /api/file-tree/new-file
✓ POST /api/file-tree/new-folder
✓ POST /api/file-tree/rename
✓ GET /api/file-tree/changes/:taskId
✓ POST /api/file-tree/apply-changes

Unblocks: FileTreePage, DiffViewer
```

**Phase 3C: Skills & Advanced** (Days 22-24)
```
✓ POST /api/skills/marketplace/download
✓ GET /api/skills/download-stats
✓ GET /api/skills/:name/content
✓ [Personas, Collaboration, Debug, etc.]

Unblocks: SkillsMarketplace, Advanced features
```

**Phase 3 Result**: 100% coverage, all Dashboard features functional

---

## Testing Checklist

### Phase 1 (Critical Path)

```
Daemon Management:
  [ ] List all PM2 processes
  [ ] Get daemon health status
  [ ] Start/stop/restart individual daemon
  [ ] Restart all daemons
  [ ] Handle PM2 connection errors
  [ ] Verify process states update

Statistics:
  [ ] Aggregate queue metrics across all AIs
  [ ] Calculate total tasks (queued/completed/failed)
  [ ] Track auto-recovery status
  [ ] Log monitoring events
  [ ] Handle Redis connection errors
  [ ] Cache stats for performance

Chat System:
  [ ] Send message and store in database
  [ ] Retrieve chat history for workspace
  [ ] Clear chat history
  [ ] List available AIs with status
  [ ] Manage workspaces (CRUD)
  [ ] Handle concurrent message submissions
```

### Phase 2 (High Priority)

```
Task Extended:
  [ ] List tasks with pagination
  [ ] Filter tasks by status/AI/date
  [ ] Bulk delete tasks
  [ ] Cleanup stuck/pending tasks
  [ ] Get detailed task status

Task Master:
  [ ] Get Task Master statistics
  [ ] List workspaces
  [ ] Search tasks by keyword
  [ ] Delegate task to specific AI
  [ ] Handle delegation failures
```

### Phase 3 (Medium Priority)

```
Health/Recovery:
  [ ] Detailed health status with metrics
  [ ] Active alerts with severity
  [ ] Recovery statistics over time
  [ ] Recovery event timeline

File Operations:
  [ ] List file workspaces
  [ ] Read file content safely
  [ ] Create new files/folders
  [ ] Rename files/folders
  [ ] Track file changes per task
  [ ] Apply/revert changes safely
```

---

## Success Metrics per Phase

### Phase 1 Completion Criteria

```
Coverage:     15/50 endpoints (30%)
Frontend:     60% of pages functional
Performance:  API < 100ms (p95), Dashboard load < 2s
Tests:        70% coverage for new code
Reliability:  API uptime 99%, error rate < 1%
```

### Phase 2 Completion Criteria

```
Coverage:     23/50 endpoints (46%)
Frontend:     80% of pages functional
Performance:  Bulk operations < 500ms
Tests:        75% coverage for new code
Reliability:  Zero P1 bugs, API uptime 99.5%
```

### Phase 3 Completion Criteria

```
Coverage:     50/50 endpoints (100%)
Frontend:     95% of pages functional
Performance:  All operations < 1s
Tests:        80% coverage for new code
Reliability:  Zero P1/P2 bugs, API uptime 99.9%
```

---

## Appendix: Legend

### Status Symbols

- ✅ **DONE** - Fully implemented and tested
- ❌ **TODO** - Not implemented
- ⚠️ **PARTIAL** - Partially implemented, needs work
- 🔴 **HIGH** - High priority (degraded UX)
- ⛔ **CRITICAL** - Critical priority (frontend blocked)
- 🟡 **MEDIUM** - Medium priority (can be deferred)

### Progress Bars

```
████████████  100%  Fully implemented
█████████░░░   75%  Mostly implemented
██████░░░░░░   50%  Half implemented
███░░░░░░░░░   25%  Partially implemented
░░░░░░░░░░░░    0%  Not implemented
```

---

**Document Version**: 1.0
**Last Updated**: 2025-11-27
**Related**: BACKEND-API-GAP.md, BACKEND-API-SUMMARY.md
