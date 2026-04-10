# NCO Backend API Gap Analysis - Executive Summary

**Date**: 2025-11-27
**Analysis Phase**: 1.2 Complete
**Status**: Ready for Implementation Planning

---

## Overview

Comprehensive analysis of NCO Backend API implementation status reveals significant gaps between current implementation and frontend requirements. Out of 50+ API endpoints required by the Dashboard frontend, only 9 are currently implemented.

**Full Report**: `/mnt/d/NCO-Dashboard/.nco-workspace/migration/analysis/BACKEND-API-GAP.md`

---

## Key Metrics

### Implementation Status

```
Total Required Endpoints:    50+
Currently Implemented:       9    (18%)
Missing Endpoints:           41+  (82%)
```

### Priority Breakdown

```
CRITICAL Priority:    15 endpoints (30%)
HIGH Priority:        12 endpoints (24%)
MEDIUM Priority:      14+ endpoints (28%)
IMPLEMENTED:          9 endpoints (18%)
```

### Category Breakdown

| Category | Required | Implemented | Gap | Priority |
|----------|----------|-------------|-----|----------|
| Task Management | 8 | 4 | 4 | HIGH |
| Queue Management | 4 | 4 | 0 | ✅ Complete |
| Daemon Control | 6 | 0 | 6 | CRITICAL |
| Chat System | 5 | 0 | 5 | CRITICAL |
| Statistics | 5 | 0 | 5 | CRITICAL |
| Rate Limiting | 2 | 2 | 0 | ✅ Complete |
| Cache Management | 2 | 2 | 0 | ✅ Complete |
| Health/Recovery | 4 | 1 | 3 | HIGH |
| File Operations | 7 | 0 | 7 | MEDIUM |
| Skills/Marketplace | 3 | 0 | 3 | MEDIUM |
| Other Features | 4+ | 0 | 4+ | MEDIUM |

---

## Current Backend Architecture

### Process Structure (PM2)

```
NCO Backend v2.0
├── nco-api-gateway           (port 3000) - REST API
├── nco-websocket             (port 3001) - WebSocket streaming
├── nco-gemini-worker         - Gemini AI task processor
├── nco-codex-worker          - Codex AI task processor
├── nco-ollama-worker         - Ollama AI task processor
├── nco-claude-code-worker    - Claude Code AI task processor
├── nco-copilot-worker        - Copilot AI task processor
└── nco-cursor-agent-worker   - Cursor Agent AI task processor
```

### API Gateway Structure

**File**: `/opt/neural-cli-orchestrator/src/api/gateway.ts` (525 lines)

- All routes defined in single file (monolithic)
- Express.js-based REST API
- Redis-backed queue management (BullMQ)
- Rate limiting via ioredis
- Authentication middleware (JWT)
- Audit logging middleware

**Problem**: No modular route/controller structure, hard to extend

---

## Critical Gaps (Blocking Frontend Features)

### 1. Daemon Management (6 endpoints) ⛔ CRITICAL

**Impact**: Cannot control NCO processes from Dashboard

**Missing**:
- `GET /api/daemons` - List all processes
- `GET /api/daemons/status` - Health check
- `POST /api/daemons/:name/start` - Start daemon
- `POST /api/daemons/:name/stop` - Stop daemon
- `POST /api/daemons/:name/restart` - Restart daemon
- `POST /api/daemons/restart-all` - Restart all

**Current State**: PM2 CLI only, no programmatic API

**Frontend Impact**:
- "Restart All" button non-functional (`DashboardPage.tsx:196`)
- Daemon status panel empty (`AITestPanel.tsx:44`)
- Debug monitor shows no data (`DaemonMonitor.tsx:28`)

**Solution**: Implement PM2 programmatic API wrapper

---

### 2. Chat System (5 endpoints) ⛔ CRITICAL

**Impact**: Chat history and workspace management broken

**Missing**:
- `POST /api/chat/messages` - Send message
- `GET /api/chat/messages` - Get chat history
- `DELETE /api/chat/messages` - Clear history
- `GET /api/chat/ais` - Available AIs with status
- `GET /api/chat/workspaces` - List workspaces

**Current State**: Tasks can be submitted via `/api/tasks`, but no chat context

**Frontend Impact**:
- Chat history not saved (`ChatSidebar.tsx:417`)
- AI status hardcoded in frontend (`ChatSidebar.tsx:185`)
- No workspace management (`ChatSidebar.tsx:254`)
- Collaboration features broken (`ChatSidebar.tsx:574`)

**Solution**: Implement chat storage (Redis + SQLite)

---

### 3. Statistics & Monitoring (5 endpoints) ⛔ CRITICAL

**Impact**: Dashboard stats show no data

**Missing**:
- `GET /api/stats` - Dashboard statistics
- `GET /api/monitoring/auto-recovery-status` - Recovery status
- `GET /api/tasks/queue/summary` - Queue summary
- `GET /api/monitoring/last-heartbeat` - Heartbeat
- `GET /api/monitoring/events` - Event log

**Current State**: `/api/queues` provides raw queue metrics only

**Frontend Impact**:
- Dashboard stats cards empty (`DashboardPage.tsx:101`)
- Stats cards non-functional (`StatsCards.tsx:93`)
- Monitor pages show no data (`EventMonitoringPage.tsx`)

**Solution**: Implement stats aggregation service

---

## High Priority Gaps (Degraded UX)

### 4. Task Management Extended (4 endpoints) 🔴 HIGH

**Missing**:
- `GET /api/tasks` - List all tasks with filters
- `POST /api/tasks/cleanup-pending` - Cleanup stuck tasks
- `POST /api/tasks/delete-multiple` - Bulk delete
- `GET /api/tasks/:id/status` - Detailed status

**Impact**: Inefficient task management, no bulk operations

### 5. Task Master System (4 endpoints) 🔴 HIGH

**Missing**:
- `GET /api/task-master/stats` - Task Master stats
- `GET /api/task-master/workspaces` - List workspaces
- `GET /api/task-master/search` - Search tasks
- `POST /api/task-master/tasks/:id/delegate` - Delegate task

**Impact**: Task Master features completely non-functional

### 6. Health & Recovery (3 endpoints) 🔴 HIGH

**Missing**:
- `GET /api/health/alerts` - Active alerts
- `GET /api/recovery/stats` - Recovery statistics
- `GET /api/recovery/timeline` - Recovery events

**Impact**: Health monitoring limited, no recovery tracking

---

## Medium Priority Gaps (Can Be Deferred)

### 7. File Operations (7 endpoints) 🟡 MEDIUM

File browser, diff viewer, inline editing - non-functional
**Workaround**: Use VSCode directly

### 8. Skills & Marketplace (3 endpoints) 🟡 MEDIUM

Skill discovery and installation - non-functional
**Workaround**: Manual plugin installation

### 9. Advanced Features (4+ endpoints) 🟡 MEDIUM

Personas, collaboration, debug tools, self-evolving - disabled
**Workaround**: Use core features only

---

## Implementation Roadmap

### Phase 1: Core API (Weeks 1-2) - 15 endpoints

**Goal**: Restore basic Dashboard functionality

```
Week 1:
  ✓ Daemon Management API (5 endpoints) - 2-3 days
  ✓ Statistics & Monitoring API (5 endpoints) - 2-3 days

Week 2:
  ✓ Chat System API (5 endpoints) - 3-4 days
  ✓ Integration testing - 1-2 days
```

**Deliverables**:
- Dashboard stats functional
- Daemon control working
- Chat history working
- 15/50 endpoints implemented (30%)

### Phase 2: Task Management (Week 3) - 8 endpoints

**Goal**: Efficient task operations

```
Week 3:
  ✓ Task Extended API (4 endpoints) - 2 days
  ✓ Task Master System (4 endpoints) - 3 days
```

**Deliverables**:
- Bulk task operations
- Task Master orchestration
- 23/50 endpoints implemented (46%)

### Phase 3: Advanced Features (Weeks 4+) - 18+ endpoints

**Goal**: Enable specialized features

```
Week 4:
  ✓ Health & Recovery (3 endpoints) - 2 days
  ✓ File Operations (7 endpoints) - 4 days

Week 5:
  ✓ Skills & Marketplace (3 endpoints) - 2 days
  ✓ Advanced Features (5+ endpoints) - 3 days
```

**Deliverables**:
- All Dashboard features functional
- 50/50 endpoints implemented (100%)

---

## Technical Requirements

### Backend Dependencies (Add to package.json)

```json
{
  "pm2": "^5.3.0",              // Programmatic PM2 API
  "better-sqlite3": "^9.2.2",   // Task history storage
  "joi": "^17.11.0"             // Advanced validation
}
```

### Database Setup

**Add SQLite for persistent storage**:
- Task history
- Chat messages
- Statistics snapshots

**Location**: `/opt/neural-cli-orchestrator/data/tasks.db`

### Architecture Refactor

**Current** (Monolithic):
```
src/api/
└── gateway.ts  (525 lines, all routes)
```

**Proposed** (Modular):
```
src/api/
├── gateway.ts          # Server setup
├── routes/
│   ├── tasks.ts        # Task routes
│   ├── daemons.ts      # Daemon routes
│   ├── chat.ts         # Chat routes
│   └── stats.ts        # Stats routes
├── controllers/
│   ├── TaskController.ts
│   ├── DaemonController.ts
│   └── ChatController.ts
└── services/
    ├── TaskService.ts
    ├── DaemonService.ts
    └── ChatService.ts
```

---

## Risk Assessment

### Critical Risks

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| No task persistence | High | Critical | Add SQLite (2-3 days) |
| PM2 API unstable | Medium | High | Wrap with error handling, CLI fallback |
| Breaking changes | Medium | High | Version API (`/api/v2/*`), maintain compatibility |

### Medium Risks

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| WebSocket auth complex | Medium | Medium | Use existing JWT, document implementation |
| Response format mismatches | High | Medium | Create adapter layer, comprehensive testing |
| Database performance | Low | Medium | Add indexes, implement pagination |

---

## Success Criteria

### Phase 1 Success Metrics

**Coverage**:
- ✅ 15/50 endpoints implemented (30% target)
- ✅ Dashboard stats functional
- ✅ Daemon control working
- ✅ Chat history working

**Performance**:
- ✅ API response time < 100ms (p95)
- ✅ Dashboard load < 2s
- ✅ No blocking errors in console

**Testing**:
- ✅ 70% test coverage for new code
- ✅ All critical endpoints tested
- ✅ E2E flow working (submit task, view status, restart daemon)

### Phase 2 Success Metrics

**Coverage**:
- ✅ 23/50 endpoints implemented (46% target)
- ✅ Bulk task operations working
- ✅ Task Master features functional

### Phase 3 Success Metrics

**Coverage**:
- ✅ 50/50 endpoints implemented (100% target)
- ✅ All Dashboard pages functional
- ✅ 95%+ feature parity with original design

---

## Next Steps

### Immediate Actions (This Week)

1. **Review & Approve Gap Analysis**
   - Stakeholder review of this document
   - Prioritization confirmation
   - Budget/timeline approval

2. **Setup Development Environment**
   - Add `pm2` and `better-sqlite3` dependencies
   - Create database schema
   - Setup testing framework

3. **Begin Phase 1 Implementation**
   - Start with Daemon Management API (highest impact)
   - Implement modular route structure
   - Write integration tests

### Communication Plan

**Daily Standups**:
- Progress on current endpoint implementation
- Blockers and risks
- Testing status

**Weekly Review**:
- Endpoints completed this week
- Test coverage report
- Adjust timeline if needed

**Phase Completion Review**:
- Demo new functionality
- Test results
- Go/no-go decision for next phase

---

## Resources

### Documentation

- **Full Gap Analysis**: `.nco-workspace/migration/analysis/BACKEND-API-GAP.md`
- **Project Overview**: `/mnt/d/NCO-Dashboard/CLAUDE.md`
- **Backend README**: `/opt/neural-cli-orchestrator/README.md`

### Code References

- **Backend Gateway**: `/opt/neural-cli-orchestrator/src/api/gateway.ts`
- **Frontend Client**: `/mnt/d/NCO-Dashboard/src/lib/nco-client.ts`
- **Frontend API Usage**: Search for `fetch('/api/` in `/mnt/d/NCO-Dashboard/src`

### Implementation Examples

See Appendix C in full gap analysis for:
- Daemon Management endpoint example
- Task History database example
- PM2 API integration example

---

## Appendix: Quick Reference

### Implemented Endpoints (9)

✅ Core Task Management (4): POST/GET/DELETE `/api/tasks/*`
✅ Queue Management (4): GET/POST `/api/queues/*`
✅ Rate Limiting (2): GET/DELETE `/api/rate-limits/*`
✅ Cache (2): GET/POST `/api/cache/*`

### Missing - Critical (15)

⛔ Daemon Management (6): `/api/daemons/*`
⛔ Chat System (5): `/api/chat/*`
⛔ Statistics (5): `/api/stats`, `/api/monitoring/*`

### Missing - High (12)

🔴 Task Extended (4): GET `/api/tasks`, bulk operations
🔴 Task Master (4): `/api/task-master/*`
🔴 Health & Recovery (4): `/api/health/*`, `/api/recovery/*`

### Missing - Medium (14+)

🟡 File Operations (7): `/api/file-tree/*`
🟡 Skills (3): `/api/skills/*`
🟡 Advanced (4+): Personas, collaboration, debug

---

**Document Version**: 1.0
**Last Updated**: 2025-11-27
**Next Review**: After Phase 1 implementation
