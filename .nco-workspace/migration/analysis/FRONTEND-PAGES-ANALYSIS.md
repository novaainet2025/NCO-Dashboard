# NCO Dashboard Frontend Pages Analysis Report
**Generated**: 2025-11-27  
**Pages Analyzed**: 23 (all pages in `/src/pages/`)  
**Status**: Complete

---

## Executive Summary

The NCO Dashboard frontend consists of 23 React TypeScript pages providing comprehensive UI for the Neural CLI Orchestrator (NCO) multi-AI orchestration engine. The frontend is:

- **Pure REST-based** (no GraphQL)
- **Real-time enabled** via EventSource and WebSocket
- **Multi-provider aware** (supports 6 AI providers)
- **IPC-Redis integrated** for task synchronization
- **Marketplace-connected** (claudemarketplaces.com, claudecodemarketplace.com, GitHub)

---

## API Architecture

### Core REST Endpoints (40+ unique paths)

#### Task Management Layer
```
GET/POST   /api/task-master/stats          - Fetch task statistics
GET        /api/task-master/workspaces     - List available workspaces
GET        /api/task-master/search?q=...   - Search tasks
POST       /api/task-master/tasks/{id}/delegate     - Delegate to AI
PUT        /api/task-master/tasks/{id}/status       - Update status
POST       /api/task-master/tasks/{id}/send-to-ai   - Route task
GET        /api/task-master/tasks/{id}/ipc-status   - Check IPC status
POST       /api/task-master/tasks/{id}/copy-ipc-result - Retrieve result

GET        /api/workspace/tasks            - List workspace tasks
POST       /api/workspace/tasks            - Create task
PUT        /api/workspace/tasks/{id}       - Update task
DELETE     /api/workspace/tasks/{id}       - Delete task
POST       /api/workspace/tasks/sync-ai-tasks - Sync with NCO engine

GET        /api/tasks/routes               - Get API route registry
GET        /api/tasks/queue/summary        - Queue health snapshot
POST       /api/tasks/cleanup-pending      - Maintenance
```

#### Monitoring & Recovery Layer
```
GET        /api/monitoring/auto-recovery-status     - Recovery daemon status
GET        /api/monitoring/last-heartbeat           - Last heartbeat timestamp
GET        /api/monitoring/events?filters           - Event log with filtering
GET        /api/monitor/stream                      - EventSource real-time stream
GET        /api/monitor/activities?limit=100        - Activity log
GET        /api/monitor/queues                      - Queue state

GET        /api/recovery/stats?window={1h|24h|7d|30d}     - Recovery statistics
GET        /api/recovery/timeline                   - Recovery timeline
GET        /api/recovery/reliability?window=...     - Reliability metrics
GET        /api/recovery/health                     - Circuit breaker status

GET        /api/health/status              - Health snapshot
GET        /api/health/alerts?limit=20     - Alert log
POST       /api/health/restart             - Force restart
POST/DELETE /api/health/throttle/{ai}      - Rate limiting control
```

#### Skills & Marketplace Layer
```
GET        /api/skills/search/realtime?q=...&sources=...&limit=50   - Search
GET        /api/skills/download-stats                     - Stats API
POST       /api/skills/marketplace/install               - Install skill
POST       /api/skills/marketplace/download              - Download
POST       /api/skills/marketplace/sync-github           - Sync GitHub
GET        /api/skills/marketplace/stream                - EventSource
GET        /api/skills/{name}/content                    - Preview
```

#### Tools & Integrations Layer
```
GET        /api/tools/usage                - Tool usage statistics
GET        /api/tools/leaderboard          - AI leaderboard
GET        /api/tools/history/{type}/{name}?limit=20  - Tool history
```

#### Personnel & Personas Layer
```
GET        /api/personas                   - List personas
POST       /api/personas                   - Create
PUT        /api/personas/{name}            - Update
DELETE     /api/personas/{name}            - Delete
GET        /api/personas/ai-metadata       - AI metadata
POST/PUT/DELETE /api/personas/ai-metadata/{ai}  - AI metadata CRUD
```

#### System & File Management Layer
```
GET        /api/stats                      - Dashboard statistics
POST       /api/daemons/restart-all        - Restart all daemons
GET        /api/issue-log                  - Issue tracking
GET        /api/issue-log/{filename}       - Issue content
GET        /api/file-tree/workspaces       - File workspaces
GET        /api/file-tree/file             - Read file
POST       /api/file-tree/new-file         - Create file
POST       /api/file-tree/new-folder       - Create folder
POST       /api/file-tree/rename           - Rename
POST       /api/chat/send                  - Chat API

GET        /api/mcps                       - List MCPs
POST       /api/mcps                       - Install MCP
```

#### Learning & History Layer
```
GET        /api/history/stats              - Task history statistics
GET        /api/history/strategies?limit=10          - Learning strategies
GET        /api/history/tasks?limit=20               - Recent tasks
GET        /api/history/success-rate?groupBy=...&window=...   - Success rates

GET        /api/self-evolving/knowledge    - Knowledge base
GET        /api/self-evolving/metrics      - Evolution metrics
GET        /api/self-evolving/auto-executor-status  - Executor health
```

### Real-time Communication

#### Server-Sent Events (EventSource)
```javascript
// MessageMonitorPage
const eventSource = new EventSource('/api/monitor/stream');
// Listens for activity updates with auto-reconnect

// StreamingMarketplacePage
const eventSource = new EventSource('/api/skills/marketplace/stream');
// Events: 'start', 'fetched', 'total', 'progress', 'filtered', 'skill', 'complete', 'done', 'error'
```

#### WebSocket
```javascript
// FileTreePage
const ws = new WebSocket(`ws://${window.location.host}`);
// Terminal emulation support, direct from browser to NCO backend
```

---

## AI Provider Integration (6 Providers)

All pages reference these providers:

| Provider | ID | Notes |
|----------|----|----|
| **Google Gemini** | `gemini` | Primary cloud provider |
| **OpenAI Codex** | `codex` | Code generation specialist |
| **Ollama** | `ollama` | Local LLM support |
| **Anthropic Claude Code** | `claude-code` | Newest addition, integrated throughout |
| **Cursor Agent** | `cursor-agent` | Editor-based AI |
| **GitHub Copilot** | `copilot` | Additional provider |

### Pages with Provider Selection
- **HealthMonitoringPage**: Health status per provider
- **HistoryLearningPage**: Success rates by provider
- **PersonaManagementPage**: Custom prompts per provider
- **FileTreePage**: AI selector for chat operations
- **MatrixViewPage**: Task matrix columns (one per provider)
- **RecoveryDashboard**: Recovery metrics per provider
- **WorkspaceTest**: Task assignee dropdown
- **EventMonitoringPage**: Event filtering by daemon/provider
- **DashboardPage**: Daemon status cards for all 6

---

## IPC-Redis Integration

### Direct References
```typescript
// TaskMasterPage.tsx
const ipcStatus = await fetch(`/api/task-master/tasks/${taskId}/ipc-status`);
const result = await fetch(`/api/task-master/tasks/${taskId}/copy-ipc-result`, {
  method: 'POST'
});

// WorkspaceTest.tsx
const syncResp = await fetch('/api/workspace/tasks/sync-ai-tasks?workspace_id=nco', {
  method: 'POST'
});
```

### Functionality
1. **Task Status Polling**: Check if task completed in NCO queue
2. **Result Retrieval**: Copy results from IPC queue to workspace
3. **AI Task Sync**: Synchronize between NCO engine and dashboard
4. **Queue Monitoring**: `/api/tasks/queue/summary` provides queue health

### Data Flow
```
Frontend Task → TaskMaster → IPC Queue (NCO) → AI Provider
                                ↓
                          Result Storage
                                ↓
Frontend ← copy-ipc-result ← Retrieval
```

---

## Chat & Collaboration Features

### Pages with Chat/Messaging

#### 1. CollaborationPage.tsx (Primary)
**Multi-tab interface** with 5 collaboration modes:

| Tab | Component | Features |
|-----|-----------|----------|
| Realtime Status | RealtimeStatusOverview | Live AI activity dashboard |
| Sessions | CollaborationSessionList | List sessions, drill-down timeline |
| AI Messages | AIMessagePanel | Inter-AI messaging (hardcoded `claude-code`) |
| Task Delegation | TaskDelegationPanel | Delegate work across AI team |
| Unsolved Tasks | UnsolvedTasksPanel | Track unresolved issues |

**Architecture**:
```typescript
const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
const [activeTab, setActiveTab] = useState<TabType>('sessions');

// Deep drilling: Session → Timeline detail view
if (selectedSessionId) return <CollaborationTimeline sessionId={...} />;
```

#### 2. FileTreePage.tsx (Secondary)
**Chat embedded in file tree**:
- AI selector dropdown (all 6 providers)
- Chat input at bottom: `/api/chat/send`
- Terminal emulation with chat overlay

#### 3. TaskMasterPage.tsx (Task-focused)
**Task delegation without chat**:
- Delegate to specific AI: `/api/task-master/tasks/{id}/send-to-ai`
- IPC result tracking
- No direct chat UI, but delegation is async communication

### Communication Methods

| Method | Pages | Features |
|--------|-------|----------|
| **REST Polling** | 20+ pages | 5-10s intervals, `setInterval(fetch, 5000)` |
| **EventSource** | MessageMonitorPage, StreamingMarketplacePage | Push updates, auto-reconnect |
| **WebSocket** | FileTreePage | Terminal I/O, bi-directional |
| **Simple Fetch** | All pages | One-off data requests |

### Real-time Updates Pattern
```typescript
// MessageMonitorPage example
const eventSourceRef = useRef<EventSource | null>(null);

useEffect(() => {
  const eventSource = new EventSource('/api/monitor/stream');
  
  eventSource.addEventListener('activity', (event) => {
    const activity = JSON.parse(event.data);
    setActivities(prev => [activity, ...prev]);
  });
  
  return () => eventSource.close();
}, []);
```

---

## Page-by-Page Breakdown (23 Pages)

### Group 1: Dashboard & Overview (3 pages)

#### 1. **DashboardPage.tsx** (Landing page)
- **Endpoints**: `/api/stats`, `/api/monitoring/auto-recovery-status`, `/api/tasks/queue/summary`, `/api/monitoring/last-heartbeat`, `/api/daemons/restart-all`
- **Providers**: All 6 (daemon cards with color coding)
- **Features**: 
  - Overall system health widget
  - Daemon status (running/stopped/rate-limited)
  - Queue health snapshot
  - Auto-recovery toggle
  - Rate limiting indicators (gemini blue, codex green, ollama teal, cursor purple, claude orange, copilot indigo)
  - Manual cleanup button

#### 2. **MatrixViewPage.tsx** (Task matrix)
- **Endpoints**: `/api/task-master/v2/matrix`, `/api/task-master/v2/workspaces`
- **Providers**: All 6 (columns)
- **Features**: Matrix view (AI × Workspace), task counts per cell

#### 3. **SmartRouterPage.tsx** (AI routing logic)
- **Endpoints**: `/api/tasks/routes`
- **Components**: SmartTaskRouter, RoutingStats
- **Features**: 
  - Tabs: "AI Routing" vs "API Routes"
  - API route registry (all backend routes)
  - Smart routing algorithm visualization
  - Route category grouping (Task Management, Monitoring, etc.)

---

### Group 2: Task Management (4 pages)

#### 4. **TaskMasterPage.tsx** (Primary task interface)
- **Endpoints**: `/api/task-master/stats`, `/api/task-master/workspaces`, `/api/task-master/search`, `/api/task-master/tasks/{id}/delegate`, `/api/task-master/tasks/{id}/status`, `/api/task-master/tasks/{id}/send-to-ai`, `/api/task-master/tasks/{id}/ipc-status`, `/api/task-master/tasks/{id}/copy-ipc-result`
- **Providers**: All 6
- **Features**:
  - Task search with keyword filtering
  - Workspace selector
  - Task delegation (→ IPC queue)
  - Status update (todo/in_progress/completed/blocked)
  - Send to AI (async routing)
  - IPC status polling
  - Result retrieval from NCO queue

#### 5. **DaemonTasksPage.tsx** (Daemon-specific)
- **Endpoints**: `/api/task-master/daemon-stats`
- **Features**: Daemon task statistics breakdown

#### 6. **WorkspaceTest.tsx** (Workspace tasks + AI sync)
- **Endpoints**: `/api/workspace/tasks`, `/api/workspace/tasks/sync-ai-tasks`
- **Providers**: All 6 (assignee dropdown)
- **Features**:
  - CRUD operations on workspace tasks
  - AI task syncing (pulls from NCO engine)
  - Pagination (10/20/50/100 items)
  - Sorting (created_at, updated_at, priority, progress)
  - Status buttons (todo/in_progress/completed/blocked)
  - Progress bar slider
  - Tags, due dates, assignee tracking

#### 7. **TaskManagerPage.tsx** (Listed but minimal analysis)
- Status: Listed in routing but code not fully analyzed

---

### Group 3: Monitoring & Health (6 pages)

#### 8. **EventMonitoringPage.tsx** (Event log with filters)
- **Endpoints**: `/api/monitoring/auto-recovery-status`, `/api/tasks/queue/summary`, `/api/monitoring/last-heartbeat`, `/api/monitoring/events`
- **Providers**: All 6 (event filtering by daemon)
- **Features**:
  - Event type filter (all/error/warning/info)
  - Daemon filter (Phase 2)
  - Time range filter (Phase 2)
  - Event statistics (count by type)
  - Auto-recovery status indicator
  - Queue health snapshot

#### 9. **MessageMonitorPage.tsx** (Real-time activity)
- **Real-time**: `EventSource('/api/monitor/stream')`
- **Endpoints**: `/api/monitor/activities`, `/api/monitor/queues`
- **Providers**: All 6 (activity AI filter)
- **Features**:
  - Real-time message streaming (SSE)
  - Activity log with auto-scroll
  - Queue state viewer
  - AI filter dropdown
  - Manual refresh button

#### 10. **RecoveryDashboard.tsx** (Failure recovery)
- **Endpoints**: `/api/recovery/stats`, `/api/recovery/timeline`, `/api/recovery/reliability`, `/api/recovery/health`
- **Providers**: All 6 (recovery stats per AI)
- **Features**:
  - Recovery statistics (failures, successful recoveries, success %, avg recovery time)
  - Timeline of recovery events (timestamp, AI, error type, result, recovery time)
  - Reliability metrics by window (1h/24h/7d/30d)
  - Circuit breaker status per AI
  - Global circuit breaker status
  - Health percentage gauge

#### 11. **HealthMonitoringPage.tsx** (AI health tracking)
- **Endpoints**: `/api/health/status`, `/api/health/alerts`, `/api/health/restart`, `/api/health/throttle/{ai}`
- **Providers**: All 6 (health status per AI)
- **Features**:
  - Health alerts modal (with auto-refresh)
  - Daemon restart button
  - Throttle enable/disable per AI
  - Health status badges (Running/Stopped/Rate-limited)
  - Rate limit countdown timer
  - Task count per AI

#### 12. **IssueLogPage.tsx** (Issue tracking)
- **Endpoints**: `/api/issue-log`, `/api/issue-log/{filename}`
- **Features**:
  - Split-pane view (list left, detail right)
  - Search by title/description/filename
  - Filters: category, severity (P0-P3), status, reporter
  - Auto-refresh every 10s (toggle)
  - Stats cards (total, P0, P1, P2 issues)
  - Severity color coding (red/orange/yellow/blue)

---

### Group 4: Learning & History (2 pages)

#### 13. **HistoryLearningPage.tsx** (Pattern learning)
- **Endpoints**: `/api/history/stats`, `/api/history/strategies`, `/api/history/tasks`, `/api/history/success-rate`
- **Providers**: All 6 (success rate by AI)
- **Features**:
  - Overall statistics (total tasks, success %, task types, strategies learned)
  - Learning strategies display (strategy ID, task type, success rate, usage count)
  - Recent tasks log (task_id, description, AI, status, duration)
  - Success rate charts (by task_type or ai_name)
  - Time window selection (1h/24h/7d/30d)
  - GroupBy toggle (task_type vs ai_name)

#### 14. **SelfEvolvingPage.tsx** (Self-improvement)
- **Endpoints**: `/api/self-evolving/knowledge`, `/api/self-evolving/metrics`, `/api/self-evolving/auto-executor-status`
- **Features**:
  - Knowledge base viewer
  - Evolution metrics (improvement trends)
  - Auto-executor health
  - Self-improvement indicators

---

### Group 5: Collaboration (3 pages)

#### 15. **CollaborationPage.tsx** (Multi-AI teamwork)
- **Components**: CollaborationSessionList, CollaborationTimeline, AIMessagePanel, TaskDelegationPanel, UnsolvedTasksPanel, RealtimeStatusOverview
- **Features**:
  - 5-tab interface:
    1. Realtime Status: AI activity dashboard
    2. Sessions: List with drill-down
    3. AI Messages: Inter-AI chat (claude-code hardcoded)
    4. Task Delegation: Distribute work
    5. Unsolved Tasks: Track issues
  - Deep session drilling (Session → Timeline detail)

#### 16. **FileTreePage.tsx** (File + chat integration)
- **Endpoints**: `/api/file-tree/*`, `/api/chat/send`
- **Providers**: All 6 (AI selector dropdown)
- **Real-time**: `WebSocket` for terminal
- **Features**:
  - File tree navigator
  - Terminal emulation (xterm.js)
  - Chat input with AI selection
  - Create/rename/delete operations
  - Read/write file content

#### 17. **AIPersonasDashboard.tsx** (AI personality profiles)
- **Endpoints**: `/api/personas/ai-metadata` (CRUD)
- **Features**:
  - Card grid view of AI personas
  - Metadata: name, role, icon, colors, characteristics (primary, secondary, speed, strength, personality)
  - Priorities (1-3 ranking)
  - Tag filtering
  - Sort by name or role
  - Edit/delete with modal form

---

### Group 6: Marketplace & Integration (6 pages)

#### 18. **SkillsManagement.tsx** (Skill management)
- **Endpoints**: `/api/skills/search/realtime`, `/api/skills/marketplace/install`
- **Sources**: claudemarketplaces.com, claudecodemarketplace.com, GitHub
- **Features**:
  - Local skill search mode
  - Real-time search mode with source selection
  - Source toggles (with checkmarks)
  - Installation status tracking
  - Skill cards (name, description, source, category, download count)
  - GitHub/view links per skill

#### 19. **SkillsMarketplace.tsx** (Skills discovery)
- **Endpoints**: `/api/skills/search/realtime`, `/api/skills/marketplace/sync-github`, `/api/skills/marketplace/install`, `/api/skills/download-stats`, `/api/skills/{name}/content`
- **Features**:
  - GitHub sync button
  - Pagination (12 per page)
  - Category filter (development, productivity, automation, data, design, cloud)
  - Source filter (official, community, anthropic, user)
  - Sort options (source, stars, downloads, name)
  - Download statistics widget
  - Top 10 downloaded skills section
  - Skill preview modal

#### 20. **StreamingMarketplacePage.tsx** (Real-time skill search)
- **Real-time**: `EventSource('/api/skills/marketplace/stream')`
- **Endpoints**: `/api/skills/marketplace/download`
- **Events**: start, fetched, total, progress, filtered, skill, complete, done, error
- **Features**:
  - Search input with Stop button
  - Progress bar with percentage
  - Real-time skill streaming
  - Stats cards (claudemarketplaces count, claudecode count, unique count, accessible count)
  - Repository accessibility filtering
  - Installation with status tracking

#### 21. **MCPManagement.tsx** (MCP server management)
- **Endpoints**: `/api/mcps` (CRUD)
- **Components**: MCPList, MCPForm, MCPServerBrowser, useMCPs hook
- **Features**:
  - MCP list with search
  - Add MCP form
  - Server browser modal
  - Npm auto-install support
  - Enable/disable toggle per MCP
  - Stats (total, enabled, disabled)

#### 22. **ToolUsagePage.tsx** (Tool analytics)
- **Endpoints**: `/api/tools/usage`, `/api/tools/leaderboard`, `/api/tools/history/[type]/[name]`
- **Providers**: All 6 (AI leaderboard)
- **Features**:
  - Overview cards (total MCPs, total skills, total uses, most active AI)
  - AI leaderboard (rank, name, total uses, MCP uses, skill uses, favorite tool)
  - Tool usage table (name, type, uses, workspaces, top user, AI usage breakdown)
  - Filter by tool type (all/mcp/skill)
  - Search bar
  - History modal (per tool, shows recent uses by AI)

#### 23. **PersonaManagementPage.tsx** (Persona CRUD)
- **Endpoints**: `/api/personas` (CRUD)
- **Providers**: All 6 (AI model dropdown)
- **Features**:
  - Create/edit personas with form
  - Fields: name, AI model, custom prompt, inheritance, tags
  - Persona grid display (name, AI, prompt preview, actions)
  - Edit/delete buttons per persona
  - Tags support

---

## Communication Patterns Summary

### Polling (Most Common)
```typescript
// 5-10 second intervals
useEffect(() => {
  const interval = setInterval(async () => {
    const res = await fetch('/api/endpoint');
    setData(await res.json());
  }, 5000);
  return () => clearInterval(interval);
}, []);
```

### Real-time Streaming (EventSource)
```typescript
// Auto-reconnecting, server-push
const eventSource = new EventSource('/api/stream');
eventSource.addEventListener('event-type', (e) => {
  const data = JSON.parse(e.data);
  // handle update
});
```

### WebSocket (Terminal)
```typescript
// Bi-directional, full-duplex
const ws = new WebSocket(`ws://host`);
ws.onmessage = (event) => { /* terminal output */ };
ws.send(JSON.stringify({ /* terminal input */ }));
```

---

## Summary Statistics

| Metric | Count |
|--------|-------|
| **Total Pages** | 23 |
| **API Endpoints** | 40+ unique paths |
| **AI Providers** | 6 |
| **Real-time Channels** | 3 (EventSource×2, WebSocket×1) |
| **Pages with Chat** | 3 (CollaborationPage primary) |
| **Pages with Marketplace** | 6 (skills, MCPs, marketplace) |
| **Pages with Filtering** | 12+ |
| **Pages with Charts/Stats** | 10+ |
| **Pages with Modals** | 15+ |
| **Pages with Pagination** | 5+ |

---

## Architecture Insights

### Stateless Frontend
- No persistent state beyond session
- Each page fetches own data on mount
- No Redux/Recoil (only React Context + hooks)
- Relies on backend for source of truth

### Backend Coupling
- 40+ API endpoints tightly coupled
- No API versioning observed (only `/api/task-master/v2/*` for new features)
- Error handling minimal (basic try-catch)
- No request/response validation on client

### Scaling Concerns
- Polling every 5s across 20 pages = 4 req/sec baseline
- EventSource connections persistent (low overhead)
- No caching layer (each refresh = fresh fetch)
- Large datasets (100 items) not paginated server-side everywhere

### Security Considerations
- CORS likely needed (same-origin Vite proxy recommended)
- No auth tokens visible in frontend
- All sensitive operations on backend
- WebSocket not secured explicitly (assumes HTTPS)

---

## Dependencies

### External NPM Packages Used in Pages
- `react`, `react-dom` (core)
- `lucide-react` (icon library, ~200+ instances)
- `axios` (HTTP client, used in IssueLogPage only)
- `xterm`, `xterm-addon-fit` (terminal emulation in FileTreePage)
- `@tanstack/react-query` (TanStack Query hooks, referenced but not shown)

### Custom Hooks
- `useMCPs` (MCPManagement.tsx)
- `useSkills` (SkillsManagement.tsx)
- Custom fetch patterns throughout

### Component Library
- Custom `LoadingSpinner`, `Pagination`, `SkeletonCard` components
- Tailwind CSS for styling (ubiquitous)
- Dark mode support (dark: prefixes throughout)

---

## Recommendations

1. **API Versioning**: Adopt `/api/v1/` prefix for future stability
2. **Error Boundaries**: Add React Error Boundary at page level
3. **Caching**: Implement React Query for deduplication + caching
4. **Rate Limiting**: Implement exponential backoff for retries
5. **Monitoring**: Add analytics tracking (page views, API call times)
6. **Testing**: Add E2E tests for critical flows (task creation, skill installation)
7. **Documentation**: API documentation auto-generated from backend (OpenAPI/Swagger)
8. **Accessibility**: Audit pages for WCAG 2.1 AA compliance

---

**End of Report**
