# NCO Backend API Gap Analysis

**Date**: 2025-11-27
**Status**: Phase 1.2 Analysis Complete
**Dashboard Version**: v2.0
**NCO Engine Version**: v2.0

---

## Executive Summary

This document provides a comprehensive analysis of the NCO Backend API implementation status, comparing currently implemented endpoints against frontend requirements. The analysis reveals significant gaps in API coverage, with **9 core endpoints implemented** out of **50+ required endpoints** by the frontend.

### Key Findings

- **Implemented Endpoints**: 9 (18%)
- **Missing Endpoints**: 41+ (82%)
- **Critical Priority**: 15 endpoints
- **High Priority**: 12 endpoints
- **Medium Priority**: 14+ endpoints

---

## Current Backend Structure

### Directory Organization

```
/opt/neural-cli-orchestrator/
├── src/
│   ├── api/
│   │   ├── gateway.ts              # Main API server (Express.js)
│   │   ├── websocket-server.ts     # WebSocket streaming server
│   │   ├── middleware/
│   │   │   ├── auth.ts            # Authentication & rate limiting
│   │   │   ├── audit.ts           # Audit logging
│   │   │   └── validation.ts      # Request validation
│   │   └── routes/
│   │       └── health.ts          # Health check route (unused)
│   ├── lib/
│   │   ├── queue-factory.ts       # BullMQ queue management
│   │   ├── rate-limit-store.ts    # Redis-based rate limiting
│   │   ├── response-cache.ts      # Response caching
│   │   └── [20+ utility modules]
│   ├── workers/
│   │   ├── gemini-worker.ts
│   │   ├── codex-worker.ts
│   │   ├── ollama-worker.ts
│   │   ├── claude-code-worker.ts
│   │   ├── copilot-worker.ts
│   │   └── cursor-agent-worker.ts
│   └── orchestrators/             # (Not examined in detail)
├── ecosystem.config.js            # PM2 process management
├── scripts/
│   ├── start-nco.sh
│   ├── stop-nco.sh
│   └── status-nco.sh
└── package.json
```

### Process Architecture (PM2)

The NCO backend runs 8 PM2-managed processes:

1. `nco-api-gateway` - REST API (port 3000)
2. `nco-websocket` - WebSocket streaming (port 3001)
3. `nco-gemini-worker` - Gemini AI worker
4. `nco-codex-worker` - Codex AI worker
5. `nco-ollama-worker` - Ollama AI worker
6. `nco-claude-code-worker` - Claude Code AI worker
7. `nco-copilot-worker` - Copilot AI worker
8. `nco-cursor-agent-worker` - Cursor Agent AI worker

**Note**: There is NO daemon management API - only PM2 CLI commands are available.

---

## Implemented API Endpoints (9)

### Core Task Management (4 endpoints)

| Endpoint | Method | Status | Notes |
|----------|--------|--------|-------|
| `/api/tasks` | POST | ✅ Implemented | Task creation with validation |
| `/api/tasks/:taskId` | GET | ✅ Implemented | Task status polling (requires `?ai=` param) |
| `/api/tasks/:taskId` | DELETE | ✅ Implemented | Task cancellation (requires `?ai=` param) |
| `/health` | GET | ✅ Implemented | Simple health check (status, timestamp, version) |

### Queue Management (4 endpoints)

| Endpoint | Method | Status | Notes |
|----------|--------|--------|-------|
| `/api/queues` | GET | ✅ Implemented | All queue metrics |
| `/api/queues/:ai` | GET | ✅ Implemented | Specific queue metrics |
| `/api/queues/:ai/pause` | POST | ✅ Implemented | Pause queue (requires auth) |
| `/api/queues/:ai/resume` | POST | ✅ Implemented | Resume queue (requires auth) |

### Rate Limiting & Cache (5 endpoints)

| Endpoint | Method | Status | Notes |
|----------|--------|--------|-------|
| `/api/rate-limits` | GET | ✅ Implemented | All AI rate limit status |
| `/api/rate-limits/:ai` | DELETE | ✅ Implemented | Clear specific AI rate limit |
| `/api/cache/metrics` | GET | ✅ Implemented | Cache metrics |
| `/api/cache/clear` | POST | ✅ Implemented | Clear cache (all or specific) |

---

## Missing API Endpoints (41+)

### CRITICAL Priority (15 endpoints)

These endpoints are essential for basic Dashboard functionality and are frequently called by the frontend.

#### 1. Daemon/Process Management (5 endpoints)

**Frontend Usage**:
- `DashboardPage.tsx` - Restart all button
- `AITestPanel.tsx` - Daemon status display
- `DaemonMonitor.tsx` - Debug panel

| Endpoint | Method | Description | Current Workaround |
|----------|--------|-------------|-------------------|
| `/api/daemons` | GET | List all PM2 processes with status | ❌ None - PM2 CLI only |
| `/api/daemons/status` | GET | Health status of all workers | ❌ None |
| `/api/daemons/:name/start` | POST | Start specific daemon | ❌ None - PM2 CLI only |
| `/api/daemons/:name/stop` | POST | Stop specific daemon | ❌ None - PM2 CLI only |
| `/api/daemons/:name/restart` | POST | Restart specific daemon | ❌ None - PM2 CLI only |
| `/api/daemons/restart-all` | POST | Restart all daemons | ❌ None - PM2 CLI only |

**Gap Impact**: Frontend cannot control or monitor NCO processes programmatically.

#### 2. Chat/Message Management (5 endpoints)

**Frontend Usage**:
- `ChatSidebar.tsx` - Main chat interface
- `AITestPanel.tsx` - Test messages
- `NCOIntegratedChat.tsx` - Integrated chat

| Endpoint | Method | Description | Current Workaround |
|----------|--------|-------------|-------------------|
| `/api/chat/messages` | POST | Send chat message to AI | ❌ Hardcoded `ncoClient.submitTask()` |
| `/api/chat/messages` | GET | Get chat history for workspace | ❌ None |
| `/api/chat/messages` | DELETE | Clear chat history | ❌ None |
| `/api/chat/ais` | GET | Get available AI providers with status | ❌ Hardcoded list in frontend |
| `/api/chat/workspaces` | GET | List chat workspaces | ❌ None |

**Gap Impact**: Chat functionality is severely limited - no history, no workspace management.

#### 3. Statistics & Monitoring (5 endpoints)

**Frontend Usage**:
- `DashboardPage.tsx` - Main stats display
- `StatsCards.tsx` - Dashboard cards
- `TaskMasterPage.tsx` - Task statistics

| Endpoint | Method | Description | Current Workaround |
|----------|--------|-------------|-------------------|
| `/api/stats` | GET | Dashboard statistics summary | ❌ None |
| `/api/monitoring/auto-recovery-status` | GET | Auto-recovery status | ❌ None |
| `/api/tasks/queue/summary` | GET | Queue summary across all AIs | ⚠️ Partial via `/api/queues` |
| `/api/monitoring/last-heartbeat` | GET | Last heartbeat timestamp | ❌ None |
| `/api/monitoring/events` | GET | System event log | ❌ None |

**Gap Impact**: Dashboard stats are non-functional.

---

### HIGH Priority (12 endpoints)

These endpoints are needed for advanced features but have fallback mechanisms.

#### 4. Task Management Extended (4 endpoints)

**Frontend Usage**:
- `TaskList.tsx` - Bulk operations
- `StuckTaskCleanup.tsx` - Cleanup utilities
- `TaskDetailModal.tsx` - Task details

| Endpoint | Method | Description | Current Workaround |
|----------|--------|-------------|-------------------|
| `/api/tasks` | GET | List all tasks with filters | ⚠️ Poll individual tasks |
| `/api/tasks/cleanup-pending` | POST | Cleanup stuck/pending tasks | ❌ None |
| `/api/tasks/delete-multiple` | POST | Bulk delete tasks | ⚠️ Loop individual DELETE calls |
| `/api/tasks/:taskId/status` | GET | Detailed task status | ⚠️ Use `/api/tasks/:taskId` |

**Gap Impact**: Inefficient task management - no bulk operations.

#### 5. Task Master System (4 endpoints)

**Frontend Usage**:
- `TaskMasterPage.tsx` - Task orchestration
- `TaskMasterIntegration.tsx` - Dashboard integration

| Endpoint | Method | Description | Current Workaround |
|----------|--------|-------------|-------------------|
| `/api/task-master/stats` | GET | Task Master statistics | ❌ None |
| `/api/task-master/workspaces` | GET | List Task Master workspaces | ❌ None |
| `/api/task-master/search` | GET | Search tasks by keyword | ❌ None |
| `/api/task-master/tasks/:id/delegate` | POST | Delegate task to AI | ❌ None |

**Gap Impact**: Task Master features completely non-functional.

#### 6. Health & Recovery (4 endpoints)

**Frontend Usage**:
- `HealthMonitoringPage.tsx` - Health dashboard
- `RecoveryDashboard.tsx` - Recovery status

| Endpoint | Method | Description | Current Workaround |
|----------|--------|-------------|-------------------|
| `/api/health/status` | GET | Detailed health status | ⚠️ Basic `/health` endpoint |
| `/api/health/alerts` | GET | Active health alerts | ❌ None |
| `/api/recovery/stats` | GET | Recovery statistics | ❌ None |
| `/api/recovery/timeline` | GET | Recovery event timeline | ❌ None |

**Gap Impact**: Health monitoring is basic, no recovery tracking.

---

### MEDIUM Priority (14+ endpoints)

These endpoints are for specialized features and can be deferred.

#### 7. File Operations (7 endpoints)

**Frontend Usage**:
- `FileTreePage.tsx` - File browser
- `DiffViewer.tsx` - Code diffs
- `InlineEditPopup.tsx` - Inline editing

| Endpoint | Method | Description | Status |
|----------|--------|-------------|--------|
| `/api/file-tree/workspaces` | GET | List file workspaces | ❌ Missing |
| `/api/file-tree/file` | POST | Read file content | ❌ Missing |
| `/api/file-tree/new-file` | POST | Create new file | ❌ Missing |
| `/api/file-tree/new-folder` | POST | Create new folder | ❌ Missing |
| `/api/file-tree/rename` | POST | Rename file/folder | ❌ Missing |
| `/api/file-tree/changes/:taskId` | GET | Get file changes for task | ❌ Missing |
| `/api/file-tree/apply-changes` | POST | Apply file changes | ❌ Missing |

**Gap Impact**: File management features non-functional (can use VSCode directly).

#### 8. Skills & Marketplace (3 endpoints)

**Frontend Usage**:
- `SkillsMarketplace.tsx` - Skill discovery
- `StreamingMarketplacePage.tsx` - Skill installation

| Endpoint | Method | Description | Status |
|----------|--------|-------------|--------|
| `/api/skills/marketplace/download` | POST | Download skill | ❌ Missing |
| `/api/skills/download-stats` | GET | Download statistics | ❌ Missing |
| `/api/skills/:name/content` | GET | Skill content | ❌ Missing |

**Gap Impact**: Skills marketplace non-functional (use manual plugin installation).

#### 9. Advanced Features (4+ endpoints)

| Category | Endpoints | Status | Impact |
|----------|-----------|--------|--------|
| Personas | `/api/personas/*` (4 endpoints) | ❌ Missing | Persona management disabled |
| Collaboration | `/api/collaboration/*` (2 endpoints) | ❌ Missing | Collaboration features disabled |
| Debug Tools | `/api/debug/*` (3 endpoints) | ❌ Missing | Debug panels show no data |
| Self-Evolving | `/api/self-evolving/*` (3 endpoints) | ❌ Missing | Learning features disabled |

---

## Implementation Priority Matrix

### Phase 1: Core API (Week 1-2) - 15 endpoints

**Goal**: Enable basic Dashboard functionality

1. **Daemon Management** (Priority: CRITICAL)
   - Implement PM2 API wrapper
   - Endpoints: `/api/daemons/*` (5 endpoints)
   - Estimated effort: 2-3 days

2. **Chat System** (Priority: CRITICAL)
   - Implement chat history storage
   - Endpoints: `/api/chat/*` (5 endpoints)
   - Estimated effort: 3-4 days

3. **Statistics & Monitoring** (Priority: CRITICAL)
   - Aggregate queue/task metrics
   - Endpoints: `/api/stats`, `/api/monitoring/*` (5 endpoints)
   - Estimated effort: 2-3 days

### Phase 2: Task Management (Week 3) - 8 endpoints

**Goal**: Improve task management efficiency

4. **Task Extended API**
   - List, bulk operations, cleanup
   - Endpoints: `/api/tasks/*` (4 endpoints)
   - Estimated effort: 2 days

5. **Task Master System**
   - Task orchestration, delegation
   - Endpoints: `/api/task-master/*` (4 endpoints)
   - Estimated effort: 3 days

### Phase 3: Advanced Features (Week 4+) - 18+ endpoints

**Goal**: Enable specialized features

6. **Health & Recovery** (4 endpoints) - 2 days
7. **File Operations** (7 endpoints) - 4 days
8. **Skills & Marketplace** (3 endpoints) - 2 days
9. **Personas/Collaboration/Debug** (4+ endpoints) - 2-3 days

---

## Technical Debt & Architecture Issues

### 1. No Modular Route Structure

**Current**: All routes defined in single `gateway.ts` file (525 lines)

**Problem**:
- Hard to maintain and extend
- No separation of concerns
- Middleware tightly coupled

**Recommendation**:
```
src/api/
├── gateway.ts              # Main server setup
├── routes/
│   ├── tasks.ts           # Task CRUD
│   ├── daemons.ts         # Daemon management
│   ├── chat.ts            # Chat endpoints
│   ├── stats.ts           # Statistics
│   └── [...]
├── controllers/
│   ├── TaskController.ts
│   ├── DaemonController.ts
│   └── [...]
└── services/
    ├── TaskService.ts
    ├── DaemonService.ts
    └── [...]
```

### 2. No Task History/Persistence

**Current**: Tasks stored only in Redis (ephemeral)

**Problem**:
- No long-term task history
- Cannot implement chat history
- No analytics over time

**Recommendation**:
- Add PostgreSQL/SQLite for task persistence
- Store task results, chat messages, statistics
- Keep Redis for real-time queue management

### 3. PM2 Management via CLI Only

**Current**: No programmatic PM2 API

**Problem**:
- Cannot restart daemons from Dashboard
- No process monitoring API
- Requires SSH/shell access

**Recommendation**:
- Add `pm2` npm package to dependencies
- Create `DaemonService` wrapping PM2 API
- Implement `/api/daemons/*` endpoints

### 4. No WebSocket Authentication

**Current**: WebSocket server (port 3001) has no auth

**Problem**:
- Anyone can connect and receive streams
- No user/session tracking

**Recommendation**:
- Implement token-based WebSocket auth
- Validate JWT on connection
- Track active WebSocket sessions

### 5. Frontend Expects Different Response Format

**Current Backend** (`/api/queues`):
```json
{
  "gemini": { "waiting": 0, "active": 0, ... },
  "codex": { "waiting": 0, "active": 0, ... }
}
```

**Frontend Expects** (`/api/stats`):
```json
{
  "totalTasks": 100,
  "completedTasks": 80,
  "failedTasks": 5,
  "queuedTasks": 15,
  "aiProviders": [
    { "name": "gemini", "status": "online", "queueSize": 5 },
    { "name": "codex", "status": "online", "queueSize": 10 }
  ]
}
```

**Recommendation**:
- Create aggregation layer for stats
- Implement data transformation utilities
- Document API response schemas

---

## Dependencies & Requirements

### Required NPM Packages (Backend)

```json
{
  "pm2": "^5.3.0",              // PM2 programmatic API
  "better-sqlite3": "^9.2.2",   // Task history storage
  "joi": "^17.11.0"             // Advanced validation
}
```

### Environment Variables (New)

```bash
# Task History Database
TASK_HISTORY_DB=/opt/neural-cli-orchestrator/data/tasks.db
TASK_HISTORY_RETENTION_DAYS=30

# Chat Storage
CHAT_HISTORY_ENABLED=true
CHAT_MAX_MESSAGES_PER_WORKSPACE=1000

# Daemon Management
PM2_API_ENABLED=true
PM2_HOME=/home/nova/.pm2
```

### Redis Key Schema (Additions)

```
Current:
  nco:queue:gemini:*          # BullMQ queues
  nco:ratelimit:gemini:*      # Rate limits
  nco:cache:*                 # Response cache

Proposed Additions:
  nco:chat:workspace:{id}:*   # Chat messages
  nco:task:history:{taskId}   # Task full details
  nco:stats:hourly:{ts}       # Aggregated stats
  nco:daemon:status:{name}    # Daemon health
```

---

## Risks & Blockers

### High Risk

1. **No Task Persistence**
   - Risk: Cannot implement 40% of frontend features
   - Mitigation: Add SQLite database (low complexity)
   - Timeline: 2-3 days

2. **PM2 API Integration**
   - Risk: PM2 programmatic API may be unstable
   - Mitigation: Wrap with try-catch, fallback to CLI
   - Timeline: 2 days

3. **Breaking Changes to Existing Endpoints**
   - Risk: Dashboard may break during migration
   - Mitigation: Version API (`/api/v2/*`), maintain backwards compatibility
   - Timeline: N/A (design decision)

### Medium Risk

4. **WebSocket Authentication**
   - Risk: Complex to implement securely
   - Mitigation: Use existing JWT auth, document implementation
   - Timeline: 2 days

5. **Response Format Mismatches**
   - Risk: Frontend expects different data structures
   - Mitigation: Create adapter layer, comprehensive testing
   - Timeline: 1-2 days per endpoint category

---

## Testing Requirements

### Integration Tests Needed

```bash
tests/integration/
├── api/
│   ├── tasks.test.ts          # Task CRUD operations
│   ├── daemons.test.ts        # Daemon management
│   ├── chat.test.ts           # Chat endpoints
│   ├── stats.test.ts          # Statistics aggregation
│   └── health.test.ts         # Health monitoring
├── websocket/
│   └── streaming.test.ts      # WebSocket streaming
└── e2e/
    └── dashboard-flow.test.ts # End-to-end Dashboard flow
```

### Test Coverage Goals

- **Unit Tests**: 80% coverage for services/controllers
- **Integration Tests**: All API endpoints
- **E2E Tests**: Critical user flows (chat, task submission, daemon restart)

---

## Migration Strategy

### Step 1: Audit & Baseline (Week 1)
- ✅ Document all frontend API calls
- ✅ Map to backend implementation status
- ✅ Create this gap analysis document

### Step 2: Database Setup (Week 2)
- Add SQLite for task persistence
- Create migration scripts
- Implement `TaskHistoryService`

### Step 3: Core APIs (Week 2-3)
- Implement daemon management endpoints
- Implement chat endpoints
- Implement statistics endpoints

### Step 4: Extended APIs (Week 4)
- Implement task extended endpoints
- Implement Task Master endpoints

### Step 5: Advanced Features (Week 5+)
- Implement health/recovery endpoints
- Implement file operation endpoints
- Implement skills/marketplace endpoints

### Step 6: Testing & Deployment (Week 6)
- Write integration tests
- Performance testing
- Deploy to production

---

## Success Metrics

### Coverage Metrics

| Metric | Current | Target (Phase 1) | Target (Phase 3) |
|--------|---------|------------------|------------------|
| Implemented Endpoints | 9 (18%) | 24 (48%) | 50+ (100%) |
| Functional Frontend Pages | ~20% | ~60% | ~95% |
| API Test Coverage | ~10% | ~70% | ~85% |

### Performance Metrics

- API response time: < 100ms (p95)
- WebSocket latency: < 50ms
- Task submission: < 200ms
- Dashboard load time: < 2s

### Reliability Metrics

- API uptime: 99.9%
- Error rate: < 0.5%
- Daemon restart success: > 95%

---

## Appendix A: Complete Endpoint Inventory

### Implemented (9)

| # | Endpoint | Method | Category | Auth Required |
|---|----------|--------|----------|---------------|
| 1 | `/health` | GET | System | No |
| 2 | `/api/tasks` | POST | Task | Yes |
| 3 | `/api/tasks/:taskId` | GET | Task | No |
| 4 | `/api/tasks/:taskId` | DELETE | Task | Yes |
| 5 | `/api/queues` | GET | Queue | No |
| 6 | `/api/queues/:ai` | GET | Queue | No |
| 7 | `/api/queues/:ai/pause` | POST | Queue | Yes |
| 8 | `/api/queues/:ai/resume` | POST | Queue | Yes |
| 9 | `/api/rate-limits` | GET | System | No |
| 10 | `/api/rate-limits/:ai` | DELETE | System | Yes |
| 11 | `/api/cache/metrics` | GET | System | No |
| 12 | `/api/cache/clear` | POST | System | Yes |

### Missing - Critical (15)

| # | Endpoint | Method | Category | Priority |
|---|----------|--------|----------|----------|
| 13 | `/api/daemons` | GET | Daemon | CRITICAL |
| 14 | `/api/daemons/status` | GET | Daemon | CRITICAL |
| 15 | `/api/daemons/:name/start` | POST | Daemon | CRITICAL |
| 16 | `/api/daemons/:name/stop` | POST | Daemon | CRITICAL |
| 17 | `/api/daemons/:name/restart` | POST | Daemon | CRITICAL |
| 18 | `/api/daemons/restart-all` | POST | Daemon | CRITICAL |
| 19 | `/api/chat/messages` | POST | Chat | CRITICAL |
| 20 | `/api/chat/messages` | GET | Chat | CRITICAL |
| 21 | `/api/chat/messages` | DELETE | Chat | CRITICAL |
| 22 | `/api/chat/ais` | GET | Chat | CRITICAL |
| 23 | `/api/chat/workspaces` | GET | Chat | CRITICAL |
| 24 | `/api/stats` | GET | Stats | CRITICAL |
| 25 | `/api/monitoring/auto-recovery-status` | GET | Monitor | CRITICAL |
| 26 | `/api/tasks/queue/summary` | GET | Task | CRITICAL |
| 27 | `/api/monitoring/last-heartbeat` | GET | Monitor | CRITICAL |

### Missing - High (12)

| # | Endpoint | Method | Category | Priority |
|---|----------|--------|----------|----------|
| 28 | `/api/tasks` | GET | Task | HIGH |
| 29 | `/api/tasks/cleanup-pending` | POST | Task | HIGH |
| 30 | `/api/tasks/delete-multiple` | POST | Task | HIGH |
| 31 | `/api/task-master/stats` | GET | TaskMaster | HIGH |
| 32 | `/api/task-master/workspaces` | GET | TaskMaster | HIGH |
| 33 | `/api/task-master/search` | GET | TaskMaster | HIGH |
| 34 | `/api/task-master/tasks/:id/delegate` | POST | TaskMaster | HIGH |
| 35 | `/api/health/status` | GET | Health | HIGH |
| 36 | `/api/health/alerts` | GET | Health | HIGH |
| 37 | `/api/recovery/stats` | GET | Recovery | HIGH |
| 38 | `/api/recovery/timeline` | GET | Recovery | HIGH |
| 39 | `/api/monitoring/events` | GET | Monitor | HIGH |

### Missing - Medium (14+)

File operations, skills, personas, collaboration, debug tools (not fully enumerated).

---

## Appendix B: Frontend Files Requiring Backend APIs

### Critical Dependencies (5+ API calls)

1. `src/pages/DashboardPage.tsx` - 6 API calls
2. `src/components/chat/ChatSidebar.tsx` - 12 API calls
3. `src/pages/TaskMasterPage.tsx` - 8 API calls
4. `src/components/taskmaster/AITestPanel.tsx` - 5 API calls
5. `src/pages/FileTreePage.tsx` - 7 API calls

### Medium Dependencies (2-4 API calls)

- `src/components/dashboard/StatsCards.tsx` - 3 calls
- `src/components/dashboard/HealthDashboard.tsx` - 2 calls
- `src/pages/HealthMonitoringPage.tsx` - 4 calls
- `src/components/debug/DaemonMonitor.tsx` - 3 calls

---

## Appendix C: Quick Start Implementation Guide

### 1. Add Daemon Management Endpoint (Example)

**File**: `/opt/neural-cli-orchestrator/src/api/routes/daemons.ts`

```typescript
import { Router, Request, Response } from 'express';
import pm2 from 'pm2';

const router = Router();

// GET /api/daemons - List all processes
router.get('/', async (req: Request, res: Response) => {
  try {
    pm2.connect((err) => {
      if (err) throw err;

      pm2.list((err, processes) => {
        if (err) throw err;

        const daemons = processes
          .filter(p => p.name?.startsWith('nco-'))
          .map(p => ({
            name: p.name,
            status: p.pm2_env?.status || 'unknown',
            uptime: p.pm2_env?.pm_uptime || 0,
            restarts: p.pm2_env?.restart_time || 0,
            memory: p.monit?.memory || 0,
            cpu: p.monit?.cpu || 0
          }));

        pm2.disconnect();
        res.json({ daemons });
      });
    });
  } catch (error) {
    res.status(500).json({
      error: 'Failed to fetch daemons',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// POST /api/daemons/:name/restart - Restart daemon
router.post('/:name/restart', async (req: Request, res: Response) => {
  try {
    const { name } = req.params;

    pm2.connect((err) => {
      if (err) throw err;

      pm2.restart(name, (err) => {
        pm2.disconnect();

        if (err) throw err;

        res.json({
          message: `Daemon ${name} restarted successfully`,
          daemon: name
        });
      });
    });
  } catch (error) {
    res.status(500).json({
      error: 'Failed to restart daemon',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

export default router;
```

**Update `gateway.ts`**:

```typescript
import daemonRoutes from './routes/daemons';

// After existing routes
app.use('/api/daemons', daemonRoutes);
```

### 2. Add Task History Database

**File**: `/opt/neural-cli-orchestrator/src/lib/task-history.ts`

```typescript
import Database from 'better-sqlite3';
import path from 'path';

const DB_PATH = process.env.TASK_HISTORY_DB ||
  path.join(__dirname, '../../data/tasks.db');

class TaskHistoryService {
  private db: Database.Database;

  constructor() {
    this.db = new Database(DB_PATH);
    this.initialize();
  }

  private initialize() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS tasks (
        id TEXT PRIMARY KEY,
        ai TEXT NOT NULL,
        prompt TEXT NOT NULL,
        status TEXT NOT NULL,
        response TEXT,
        created_at INTEGER NOT NULL,
        completed_at INTEGER,
        execution_time INTEGER,
        error TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_tasks_ai ON tasks(ai);
      CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
      CREATE INDEX IF NOT EXISTS idx_tasks_created ON tasks(created_at);
    `);
  }

  saveTask(task: any) {
    const stmt = this.db.prepare(`
      INSERT INTO tasks (id, ai, prompt, status, response, created_at, completed_at, execution_time, error)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        status = excluded.status,
        response = excluded.response,
        completed_at = excluded.completed_at,
        execution_time = excluded.execution_time,
        error = excluded.error
    `);

    stmt.run(
      task.id,
      task.ai,
      task.prompt,
      task.status,
      task.response || null,
      task.createdAt,
      task.completedAt || null,
      task.executionTime || null,
      task.error || null
    );
  }

  getTasks(filters: any = {}) {
    let query = 'SELECT * FROM tasks WHERE 1=1';
    const params: any[] = [];

    if (filters.ai) {
      query += ' AND ai = ?';
      params.push(filters.ai);
    }

    if (filters.status) {
      query += ' AND status = ?';
      params.push(filters.status);
    }

    query += ' ORDER BY created_at DESC LIMIT ?';
    params.push(filters.limit || 100);

    return this.db.prepare(query).all(...params);
  }
}

export const taskHistoryService = new TaskHistoryService();
```

---

## Document Metadata

- **Author**: Claude Code Analysis
- **Version**: 1.0
- **Last Updated**: 2025-11-27
- **Next Review**: After Phase 1 implementation
- **Related Documents**:
  - `/mnt/d/NCO-Dashboard/CLAUDE.md` - Project overview
  - `/opt/neural-cli-orchestrator/README.md` - Backend documentation
  - `.nco-workspace/docs/API-REFERENCE.md` - API reference (if exists)

---

## Change Log

| Date | Version | Changes |
|------|---------|---------|
| 2025-11-27 | 1.0 | Initial gap analysis complete |
