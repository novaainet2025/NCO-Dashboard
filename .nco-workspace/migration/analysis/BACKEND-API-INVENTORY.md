# NCO Backend API Inventory & Gap Analysis

**Date**: 2025-11-27  
**Status**: Complete Analysis  
**Report Version**: 1.0

---

## Executive Summary

This document provides a comprehensive inventory of the Neural CLI Orchestrator (NCO) backend API endpoints and compares them with ipc-redis daemon management capabilities. The analysis identifies gaps between the current NCO HTTP API and the advanced daemon lifecycle management features available in ipc-redis.

**Key Findings**:
- NCO Backend: 12 HTTP API endpoints (task + queue + rate-limit + cache management)
- ipc-redis: 327+ shell libraries + 9 daemon types + 15+ monitoring systems
- Critical Gaps: Daemon lifecycle management, health monitoring, auto-recovery, inter-process communication
- Recommendation: Add daemon management API layer to bridge the gap

---

## Part 1: NCO Backend API Inventory

### 1.1 REST API Endpoints (HTTP)

Located: `/opt/neural-cli-orchestrator/src/api/gateway.ts`

#### Task Management (3 endpoints)

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| `POST` | `/api/tasks` | Required | Create new task for AI provider |
| `GET` | `/api/tasks/:taskId` | Optional | Get task status and results |
| `DELETE` | `/api/tasks/:taskId` | Required | Cancel task (requires `?ai=` param) |

**Request/Response Schema**:
- Input: `CreateTaskRequestSchema` (ai, prompt, systemPrompt, priority, timeout, stream, metadata)
- Response: `CreateTaskResponse` (taskId, status, queuePosition, estimatedTime)
- Status Values: queued, processing, completed, failed, timeout, cancelled

#### Queue Management (4 endpoints)

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| `GET` | `/api/queues` | Optional | Get all AI queue metrics |
| `GET` | `/api/queues/:ai` | Optional | Get specific AI queue metrics |
| `POST` | `/api/queues/:ai/pause` | Required | Pause queue processing |
| `POST` | `/api/queues/:ai/resume` | Required | Resume queue processing |

**Return Data**: Queue metrics (pending, active, completed, failed counts)

#### Rate Limiting (2 endpoints)

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| `GET` | `/api/rate-limits` | Optional | Get all AI rate limit statuses |
| `DELETE` | `/api/rate-limits/:ai` | Required | Clear rate limit for specific AI |

**Rate Limit Schema**:
- Fields: isRateLimited, ai_status, status_message, limited_at, retry_at, error_code

#### Response Caching (2 endpoints)

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| `GET` | `/api/cache/metrics` | Optional | Get cache metrics |
| `POST` | `/api/cache/clear` | Optional | Clear cache (optionally filtered by ai/prompt) |

**Cache Operations**: TTL-based cache with per-ai per-prompt keying

#### Health Check (1 endpoint)

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| `GET` | `/health` | Optional | Health check endpoint |

**Response**: status, timestamp, version

---

### 1.2 WebSocket Events (Real-time Streaming)

Located: `/opt/neural-cli-orchestrator/src/api/websocket-server.ts`

#### Client-to-Server Messages

| Type | Payload | Purpose |
|------|---------|---------|
| `subscribe` | `{ taskId: string }` | Subscribe to task updates |
| `unsubscribe` | `{ taskId: string }` | Unsubscribe from task |

#### Server-to-Client Messages

| Type | Payload | Purpose |
|------|---------|---------|
| `connected` | `{ clientId, timestamp }` | Connection established |
| `subscribed` | `{ taskId, timestamp }` | Subscription confirmed |
| `unsubscribed` | `{ taskId, timestamp }` | Unsubscription confirmed |
| `chunk` | Task stream data | Task progress/response chunk |
| `task_complete` | Task result | Task completion event |
| `error` | Error message | Error notification |

**Streaming Channel**: Redis Pub/Sub `nco:stream:{taskId}`

---

### 1.3 Middleware & Security

#### Authentication
- **Module**: `src/api/middleware/auth.ts`
- **Method**: Token-based authentication
- **Applies To**: POST/DELETE operations, protected endpoints

#### Rate Limiting
- **Module**: `src/lib/rate-limit-store.ts`
- **Strategy**: Per-IP rate limiting
- **Configurable**: RATE_LIMIT_WINDOW (default: 60000ms), RATE_LIMIT_MAX (default: 100 requests)
- **Storage**: Redis-backed

#### Audit Logging
- **Module**: `src/api/middleware/audit.ts`
- **Coverage**: All requests, rate limit violations, validation errors, suspicious activity
- **Security Checks**: SQL injection detection, XSS detection, path traversal detection

#### Input Validation
- **Module**: `src/api/middleware/validation.ts`
- **Checks**: Content-Type validation, body size limits (10KB max)

---

### 1.4 Supporting Libraries

| Module | Purpose |
|--------|---------|
| `queue-factory.ts` | BullMQ queue creation and management |
| `response-cache.ts` | TTL-based response caching |
| `rate-limit-store.ts` | Redis-backed rate limit tracking |
| `worker-pool.ts` | Worker thread pool for task processing |
| `circuit-breaker.ts` | Circuit breaker pattern for resilience |
| `retry-policy.ts` | Exponential backoff retry logic |
| `input-sanitizer.ts` | Prompt sanitization and validation |
| `response-validator.ts` | Response schema validation |
| `correlation-middleware.ts` | Request correlation tracking |

---

### 1.5 AI Providers Supported

Six providers with per-provider worker implementations:

1. **Gemini** - `src/workers/gemini-worker.ts` (+ pooled variant)
2. **Codex** - `src/workers/codex-worker.ts`
3. **Ollama** - `src/workers/ollama-worker.ts`
4. **Claude Code** - `src/workers/claude-code-worker.ts`
5. **Copilot** - `src/workers/copilot-worker.ts`
6. **Cursor Agent** - `src/workers/cursor-agent-worker.ts`

---

## Part 2: IPC-Redis Daemon Management Capabilities

### 2.1 Supported Daemons (9 types)

Located: `lib/centralized-daemon-manager.sh`

| Daemon Name | Purpose | Start Command |
|-------------|---------|----------------|
| `gemini` | Gemini AI agent | `ipc-redis-daemon-manager start gemini` |
| `claude-code` | Claude Code AI agent | `ipc-redis-daemon-manager start claude-code` |
| `codex` | OpenAI Codex agent | `ipc-redis-daemon-manager start codex` |
| `copilot` | GitHub Copilot agent | `ipc-redis-daemon-manager start copilot` |
| `cursor-agent` | Cursor IDE agent | `ipc-redis-daemon-manager start cursor-agent` |
| `ollama` | Ollama model server | `ipc-redis-daemon-manager start ollama` |
| `message-monitor` | Message queue monitor | `ipc-redis-daemon-manager start message-monitor` |
| `task-master` | Task orchestration | `ipc-redis-daemon-manager start task-master` |
| `stability-monitor` | System stability monitor | `ipc-redis-daemon-manager start stability-monitor` |

### 2.2 Daemon Management Functions

Provided by: `lib/centralized-daemon-manager.sh`

#### Core Daemon Operations

```bash
# Individual daemon control
cdm_start_daemon "gemini"           # Start single daemon
cdm_stop_daemon "gemini"            # Stop single daemon
cdm_restart_daemon "gemini"         # Restart single daemon
cdm_get_daemon_status "gemini"      # Get daemon status

# Batch operations
cdm_start_all()                     # Start all daemons
cdm_stop_all()                      # Stop all daemons
cdm_restart_all()                   # Restart all daemons
cdm_status_all()                    # Get all daemon statuses

# Cleanup and maintenance
cdm_is_daemon_running "gemini"      # Check if running
cdm_get_all_daemon_pids()           # List all daemon PIDs
cdm_kill_duplicate_daemons()        # Remove duplicate instances
cdm_cleanup_duplicates()            # Cleanup stale processes
```

#### Status Information Returned

- Daemon name
- PID (process ID)
- Status (running, stopped, failed)
- Memory usage
- CPU usage
- Last heartbeat timestamp
- Log file path

### 2.3 Monitoring & Health Systems (15+ modules)

Located: `lib/` directory with 327 shell library files

#### Health & Status Monitoring

| Module | Purpose |
|--------|---------|
| `daemon-health-monitor.sh` | Per-daemon health checks |
| `daemon-health-orchestrator.sh` | Aggregate health coordination |
| `ai-health-monitor.sh` | AI provider health status |
| `ai-heartbeat.sh` | Daemon heartbeat system |

#### Performance Monitoring

| Module | Purpose |
|--------|---------|
| `ai-performance.sh` | Performance metrics collection |
| `ai-profiler.sh` | CPU/memory/response time profiling |
| `daemon-process-monitor.sh` | Process-level monitoring |
| `queue-monitor.sh` | Queue length and throughput |
| `pending-task-monitor.sh` | Pending task tracking |

#### Auto-Recovery & Resilience

| Module | Purpose |
|--------|---------|
| `auto-recovery-monitor.sh` | Automatic daemon restart on failure |
| `event-monitor-auto-recovery.sh` | Event-driven recovery |
| `ai-failure-classifier.sh` | Failure type detection |
| `ai-fallback-system.sh` | Fallback AI selection |

#### Rate Limiting & Availability

| Module | Purpose |
|--------|---------|
| `ai-limit-detector.sh` | Rate limit detection |
| `ai-availability-checker.sh` | Availability status checking |

#### Advanced Features

| Module | Purpose |
|--------|---------|
| `ai-collaboration-system.sh` | Multi-AI coordination |
| `ai-inter-communication.sh` | Daemon-to-daemon messaging |
| `ai-inter-messaging.sh` | Async message routing |
| `ai-consensus.sh` | Multi-AI consensus building |
| `ai-p2p-handler.sh` | Peer-to-peer communication |

### 2.4 CLI Command Wrapper

Located: `scripts/ipc-redis-daemon-manager`

```
ipc-redis-daemon-manager start <daemon>      # Start specific daemon
ipc-redis-daemon-manager stop <daemon>       # Stop specific daemon
ipc-redis-daemon-manager restart <daemon>    # Restart specific daemon
ipc-redis-daemon-manager status <daemon>     # Get daemon status

ipc-redis-daemon-manager start-all           # Start all daemons
ipc-redis-daemon-manager stop-all            # Stop all daemons
ipc-redis-daemon-manager restart-all         # Restart all daemons
ipc-redis-daemon-manager status-all          # Get all statuses (alias: status)

ipc-redis-daemon-manager cleanup             # Clean duplicates
ipc-redis-daemon-manager health              # Run health check
ipc-redis-daemon-manager help                # Show help
```

### 2.5 Storage & Configuration

- **Lock Management**: `/tmp/ipc-redis-daemon-locks/`
- **PID Files**: `/tmp/` (ai-daemon-*.pid)
- **Log Files**: `/tmp/` (ai-daemon-*.log)
- **Redis State**: Key prefix `ipc-redis:daemon:v3`
- **Global Lock**: Prevents race conditions during daemon operations

---

## Part 3: Gap Analysis

### 3.1 Daemon Lifecycle Management - MISSING

**ipc-redis has**: Full daemon start/stop/restart/health with global lock, duplicate prevention, auto-recovery

**NCO Backend missing**: No HTTP endpoints for daemon management
- No way to start daemon via API
- No way to stop daemon via API
- No way to get daemon status via API
- No way to check daemon health via API
- No way to perform batch daemon operations

**Impact**: Frontend must shell out to local scripts; cannot be integrated into centralized dashboard

**Required Additions**:
```
POST   /api/daemons/{daemon}/start        - Start daemon
POST   /api/daemons/{daemon}/stop         - Stop daemon
POST   /api/daemons/{daemon}/restart      - Restart daemon
GET    /api/daemons/{daemon}/status       - Get daemon status
GET    /api/daemons/status-all            - Get all daemon statuses
POST   /api/daemons/start-all             - Start all daemons
POST   /api/daemons/stop-all              - Stop all daemons
POST   /api/daemons/restart-all           - Restart all daemons
```

### 3.2 Health & Monitoring - PARTIAL

**ipc-redis has**: 
- 15+ monitoring modules
- Daemon heartbeat system
- Performance profiling
- Health scoring
- Auto-recovery triggers

**NCO Backend has**: 
- Basic /health endpoint (process-level only)
- No daemon heartbeat tracking
- No performance metrics
- No health scoring
- No auto-recovery logic

**Impact**: Cannot track daemon health trends; no early warning system

**Required Additions**:
```
GET    /api/daemons/{daemon}/health           - Get daemon health details
GET    /api/monitoring/metrics                - Get all performance metrics
GET    /api/monitoring/health-history         - Get health trends
POST   /api/monitoring/auto-recovery/enable   - Enable auto-recovery
POST   /api/monitoring/auto-recovery/disable  - Disable auto-recovery
```

### 3.3 Task Management - ADEQUATE

**NCO Backend has**: POST /api/tasks, GET /api/tasks/:taskId, DELETE /api/tasks/:taskId

**ipc-redis adds**: Task-master daemon for cross-daemon coordination

**Gap**: No cross-daemon task dependency tracking

**Required Additions**:
```
POST   /api/tasks/{taskId}/chain-to/{nextTaskId}    - Chain tasks
GET    /api/tasks/{taskId}/dependencies              - Get dependencies
GET    /api/tasks/batch-status                       - Get multiple task statuses
```

### 3.4 Queue Management - ADEQUATE

**NCO Backend has**: GET /api/queues, GET /api/queues/:ai, pause/resume per AI

**ipc-redis adds**: Queue monitoring daemon with depth alerts

**Gap**: No queue metrics streaming, no depth thresholds

**Required Additions**:
```
GET    /api/queues/:ai/depth            - Get real-time queue depth
POST   /api/queues/:ai/alert-on-depth   - Set depth threshold alerts
WS     /queue-metrics                   - WebSocket for queue metric streaming
```

### 3.5 Rate Limiting - ADEQUATE

**NCO Backend has**: GET /api/rate-limits, DELETE /api/rate-limits/:ai

**ipc-redis adds**: ai-limit-detector daemon for proactive detection

**Gap**: No proactive detection API, no rate limit recovery timeline

**Required Additions**:
```
GET    /api/rate-limits/:ai/recovery-time     - Estimate when rate limit expires
POST   /api/rate-limits/:ai/fallback-to       - Switch to fallback AI
```

### 3.6 Inter-Process Communication - MISSING

**ipc-redis has**: 
- ai-inter-communication.sh
- ai-p2p-handler.sh  
- ai-consensus.sh
- Daemon-to-daemon messaging

**NCO Backend missing**: No daemon-to-daemon coordination APIs

**Impact**: Cannot implement multi-AI consensus, chain tasks across daemons

**Required Additions**:
```
POST   /api/daemons/message                      - Send message between daemons
GET    /api/daemons/{daemon}/messages            - Get received messages
POST   /api/daemons/consensus/vote               - Participate in consensus
GET    /api/daemons/consensus/{consensusId}     - Get consensus status
```

### 3.7 Failure Classification & Recovery - MISSING

**ipc-redis has**:
- ai-failure-classifier.sh (classifies error types)
- ai-fallback-system.sh (routes to backup AI)
- auto-recovery-monitor.sh (automatic recovery)

**NCO Backend missing**: No failure analysis or automatic recovery

**Impact**: Task failures go unanalyzed; no automatic fallback routing

**Required Additions**:
```
GET    /api/failures/{taskId}/classification      - Get failure analysis
POST   /api/failures/{taskId}/automatic-recovery  - Trigger auto-recovery
GET    /api/failures/statistics                   - Get failure trends
```

### 3.8 Workspace Isolation - PARTIAL

**NCO Backend has**: workspaceId field in TaskInputSchema

**ipc-redis has**: Namespace-based workspace isolation in Redis

**Gap**: No workspace-level API boundaries or quota management

**Required Additions**:
```
POST   /api/workspaces/{id}/quotas               - Set workspace quotas
GET    /api/workspaces/{id}/usage                - Get workspace usage
POST   /api/workspaces/{id}/reset                - Reset workspace resources
```

### 3.9 Audit & Compliance - PARTIAL

**NCO Backend has**: Audit logging middleware (all requests logged)

**ipc-redis has**: No centralized audit system

**Gap**: No centralized audit log querying

**Required Additions**:
```
GET    /api/audit-logs?filter=&limit=&offset=   - Query audit logs
GET    /api/audit-logs/{taskId}                 - Get logs for task
POST   /api/audit-logs/export                   - Export audit trail
```

---

## Part 4: Priority Gap Fixes

### P0: Critical (Blocking Dashboard Use)

| Feature | Current | Required | Effort | Risk |
|---------|---------|----------|--------|------|
| Daemon start/stop/status | Shell only | HTTP API | High | Low |
| Health monitoring | Process only | Daemon + metrics | Medium | Low |
| Auto-recovery | Manual | Automatic | Medium | Medium |

**Estimated Dev Time**: 2-3 days (3 endpoints, middleware, worker integration)

### P1: High (Dashboard Usability)

| Feature | Current | Required | Effort | Risk |
|---------|---------|----------|--------|------|
| Health history | None | Time-series DB | High | Medium |
| Rate limit recovery | Manual | API-driven | Low | Low |
| Task dependencies | None | DAG tracking | High | High |
| Inter-process comms | None | Message broker | Medium | High |

**Estimated Dev Time**: 1 week (4 endpoints, messaging system, state tracking)

### P2: Medium (Enterprise Features)

| Feature | Current | Required | Effort | Risk |
|---------|---------|----------|--------|------|
| Failure classification | None | ML-based analysis | High | High |
| Workspace quotas | None | Resource management | Medium | Medium |
| Audit log querying | Basic | Full search/export | Medium | Low |
| Daemon inter-communication | None | P2P protocol | High | High |

**Estimated Dev Time**: 2 weeks

---

## Part 5: Implementation Roadmap

### Phase 1: Daemon Management APIs (Days 1-2)

**Endpoints**: 8 new REST endpoints

```typescript
// Location: src/api/daemon-management.ts (NEW)

POST /api/daemons/{daemon}/start
POST /api/daemons/{daemon}/stop
POST /api/daemons/{daemon}/restart
GET  /api/daemons/{daemon}/status
GET  /api/daemons/status
POST /api/daemons/start-all
POST /api/daemons/stop-all
```

**Integration Points**:
- Call `lib/centralized-daemon-manager.sh` functions via child_process
- Cache daemon status in Redis for 5-second TTL
- Add audit logging for all daemon operations

**Testing**:
- Unit tests for each endpoint
- Integration tests with actual daemon control

### Phase 2: Health Monitoring APIs (Days 3-4)

**Endpoints**: 5 new REST endpoints + WebSocket stream

```typescript
// Location: src/api/health-monitoring.ts (NEW)

GET  /api/daemons/{daemon}/health
GET  /api/monitoring/metrics
GET  /api/monitoring/health-history
POST /api/monitoring/auto-recovery/enable
POST /api/monitoring/auto-recovery/disable
WS   /ws/health-metrics  (streaming)
```

**Integration Points**:
- Subscribe to ipc-redis health events via Redis Pub/Sub
- Store health metrics in time-series DB (optional: InfluxDB)
- Auto-trigger recovery using CDM functions

### Phase 3: Advanced Features (Weeks 2-3)

- Task dependency DAG
- Inter-process messaging
- Failure classification
- Workspace quotas
- Audit log querying

---

## Part 6: Schema Updates Required

### New Types to Add

```typescript
// src/lib/daemon-schemas.ts (NEW)

export const DaemonNameSchema = z.enum([
  'gemini', 'claude-code', 'codex', 'copilot',
  'cursor-agent', 'ollama', 'message-monitor',
  'task-master', 'stability-monitor'
]);

export const DaemonStatusSchema = z.enum([
  'running', 'stopped', 'starting', 'stopping', 'failed'
]);

export const DaemonHealthSchema = z.object({
  daemon: DaemonNameSchema,
  status: DaemonStatusSchema,
  pid: z.number().nullable(),
  uptime: z.number(),
  memory: z.number(),
  cpu: z.number(),
  lastHeartbeat: z.number(),
  errorCount: z.number(),
  successCount: z.number()
});

export const DaemonControlRequestSchema = z.object({
  daemon: DaemonNameSchema,
  force: z.boolean().optional(),
  timeout: z.number().optional()
});
```

---

## Part 7: Configuration Integration

### Environment Variables to Add

```env
# Daemon management
DAEMON_MANAGER_SCRIPT=/path/to/lib/centralized-daemon-manager.sh
DAEMON_LOCK_DIR=/tmp/ipc-redis-daemon-locks
DAEMON_LOG_DIR=/tmp
DAEMON_STARTUP_TIMEOUT=30000  # ms
DAEMON_STATUS_CACHE_TTL=5000  # ms

# Health monitoring
HEALTH_CHECK_INTERVAL=10000   # ms
HEALTH_HISTORY_RETENTION=86400000  # 24h in ms
AUTO_RECOVERY_ENABLED=true
RECOVERY_RETRY_MAX=3

# Metrics storage (optional)
INFLUX_DB_URL=http://localhost:8086
INFLUX_DB_NAME=nco_metrics
```

---

## Part 8: Risk Assessment

### Integration Risks

| Risk | Severity | Mitigation |
|------|----------|-----------|
| Daemon manager script dependency | Medium | Vendor lib as part of NCO; version pin |
| Race conditions in daemon control | Medium | Use CDM global lock; atomic Redis ops |
| Health check overhead | Low | Implement caching; async monitoring |
| Auto-recovery loops | High | Add cooldown; max retry limits |
| Security of daemon control | High | Strict auth; audit all operations |

### Testing Requirements

1. **Unit Tests**: 50+ tests for new APIs
2. **Integration Tests**: 20+ tests with real daemon control
3. **E2E Tests**: Full workflow tests (create task → monitor → daemon status)
4. **Load Tests**: 100+ concurrent WebSocket health subscribers
5. **Chaos Tests**: Daemon crash/restart scenarios

---

## Part 9: Migration Path from ipc-redis

### For Existing ipc-redis Users

Current workflow (shell-based):
```bash
source lib/centralized-daemon-manager.sh
cdm_start_daemon "gemini"
```

New workflow (API-based):
```bash
curl -X POST http://localhost:6200/api/daemons/gemini/start \
  -H "Authorization: Bearer $TOKEN"
```

### Backward Compatibility

- Keep shell CLI as-is (no breaking changes)
- New HTTP API is additive; existing scripts continue to work
- Dashboard uses HTTP API; advanced users can still use shell

---

## Part 10: Success Criteria

### API Completeness
- [ ] All 8 daemon management endpoints working
- [ ] All 5 health monitoring endpoints working
- [ ] WebSocket health streaming working
- [ ] Rate limiting applied to daemon APIs
- [ ] Audit logging on all daemon operations

### Quality Metrics
- [ ] 95%+ test pass rate
- [ ] <100ms latency for daemon status API
- [ ] <10ms p99 for health metric queries
- [ ] Zero race conditions in daemon control
- [ ] All daemon lifecycle states properly tracked

### Security
- [ ] Auth required for all mutating daemon operations
- [ ] Comprehensive audit trail
- [ ] No command injection vulnerabilities
- [ ] Rate limiting on health query endpoints
- [ ] Daemon control logged with user/timestamp

### Documentation
- [ ] API reference documentation
- [ ] Migration guide for existing users
- [ ] Integration examples
- [ ] Troubleshooting guide

---

## Appendix A: File Locations Reference

### NCO Backend
```
/opt/neural-cli-orchestrator/
├── src/api/
│   ├── gateway.ts              [12 endpoints, main REST API]
│   ├── websocket-server.ts     [Real-time streaming]
│   └── middleware/
│       ├── auth.ts             [Authentication]
│       ├── audit.ts            [Audit logging]
│       └── validation.ts        [Input validation]
├── lib/
│   ├── queue-factory.ts        [BullMQ queue management]
│   ├── response-cache.ts       [Response caching]
│   ├── rate-limit-store.ts     [Rate limiting]
│   └── schemas.ts              [Zod schemas]
└── workers/                    [6 AI provider workers]
```

### ipc-redis Backend
```
/mnt/d/ipc-redis/
├── lib/
│   ├── centralized-daemon-manager.sh    [Core daemon control]
│   ├── daemon-health-monitor.sh         [Health monitoring]
│   ├── auto-recovery-monitor.sh         [Auto-recovery]
│   ├── ai-inter-communication.sh        [Inter-process comms]
│   └── [320+ other library files]
├── scripts/
│   └── ipc-redis-daemon-manager         [CLI wrapper]
└── .ipc-redis/
    ├── CRITICAL-RULE-CENTRALIZED-DAEMON-MANAGEMENT.md
    └── CRITICAL-RULE-COMMAND-USAGE.md
```

### NCO Dashboard
```
/mnt/d/NCO-Dashboard/
├── src/                        [React frontend]
├── .nco-workspace/
│   ├── plugins/                [Plugin system]
│   ├── tasks/                  [Task registry]
│   └── migration/
│       └── analysis/           [THIS REPORT]
└── CLAUDE.md                   [Project instructions]
```

---

## Appendix B: WebSocket Events for Health Monitoring

### Proposed Health Event Schema

```typescript
interface HealthEvent {
  type: 'health-update' | 'daemon-started' | 'daemon-stopped' | 'health-critical';
  daemon: string;
  timestamp: number;
  health: {
    status: 'healthy' | 'degraded' | 'critical' | 'offline';
    uptime: number;
    memory: number;
    cpu: number;
    tasksCompleted: number;
    tasksFailed: number;
  };
}
```

### Real-time WebSocket Subscriptions

```typescript
// Client subscribes to daemon health
ws.send(JSON.stringify({
  type: 'subscribe-health',
  daemon: 'gemini'
}));

// Server sends periodic updates
{
  type: 'health-update',
  daemon: 'gemini',
  timestamp: 1698124800000,
  health: {
    status: 'healthy',
    uptime: 3600000,
    memory: 256,
    cpu: 15.2,
    tasksCompleted: 450,
    tasksFailed: 2
  }
}
```

---

## Appendix C: SQL Query Examples for Audit Logs

```sql
-- Get all daemon operations in last hour
SELECT * FROM audit_logs 
WHERE event_type LIKE 'daemon_%' 
  AND timestamp > NOW() - INTERVAL 1 HOUR
ORDER BY timestamp DESC;

-- Get all operations by specific user
SELECT * FROM audit_logs 
WHERE user_id = 'user@example.com' 
  AND timestamp > NOW() - INTERVAL 24 HOUR
ORDER BY timestamp DESC;

-- Get all failed operations
SELECT * FROM audit_logs 
WHERE status = 'failed' 
  AND timestamp > NOW() - INTERVAL 7 DAY
ORDER BY timestamp DESC;

-- Get task failure causes
SELECT 
  task_id,
  failure_reason,
  failure_type,
  COUNT(*) as count 
FROM audit_logs 
WHERE event_type = 'task_failed' 
  AND timestamp > NOW() - INTERVAL 30 DAY
GROUP BY task_id, failure_reason, failure_type
ORDER BY count DESC
LIMIT 20;
```

---

## Document Metadata

- **Author**: Claude Code
- **Created**: 2025-11-27 16:52:00 UTC
- **Report Purpose**: API inventory and gap analysis for NCO-Dashboard
- **Target Audience**: Development team, Product management
- **Next Steps**: Review priorities, assign implementation tasks

---

## References

1. NCO Backend Source: `/opt/neural-cli-orchestrator/src/`
2. ipc-redis Library: `/mnt/d/ipc-redis/lib/centralized-daemon-manager.sh`
3. NCO Dashboard: `/mnt/d/NCO-Dashboard/`
4. Project Instructions: `/mnt/d/NCO-Dashboard/CLAUDE.md`
5. ipc-redis Rules: `/mnt/d/ipc-redis/.ipc-redis/CRITICAL-RULE-CENTRALIZED-DAEMON-MANAGEMENT.md`

