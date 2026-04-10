# Unified Monitoring Dashboard - Design Document

**Phase**: 3.1
**Created**: 2025-11-27
**Status**: Design Complete
**Target**: Consolidate 4 monitoring pages into 1 unified interface

---

## Executive Summary

This document outlines the design for consolidating 4 separate monitoring pages into a single **UnifiedMonitoringDashboard** component with tab-based navigation. The consolidation will reduce code duplication by ~60%, improve user experience with consistent UI patterns, and simplify maintenance.

### Pages to Consolidate

| Page | Route | Primary Function | Current Size |
|------|-------|-----------------|--------------|
| **EventMonitoringPage** | `/event-monitoring` | Event-driven monitoring with auto-recovery tracking | 459 lines |
| **MessageMonitorPage** | `/monitor` | Real-time AI message activity tracking with SSE | 460 lines |
| **HealthMonitoringPage** | `/healthMonitoring` | AI health status with failure prediction | 526 lines |
| **IssueLogPage** | `/issue-log` | Issue tracking with Redis/file-based storage | 476 lines |
| **Total** | | | **1,921 lines** |

**Target**: ~800 lines unified component + ~400 lines shared components = **1,200 lines total** (37% reduction)

---

## Current State Analysis

### 1. EventMonitoringPage (`/event-monitoring`)

**Primary Features:**
- Auto-recovery monitor status display
- Queue status summary (5 AI queues)
- Event timeline with filtering (type, daemon, time range)
- Event statistics dashboard
- Event detail modal

**API Endpoints:**
- `GET /api/monitoring/auto-recovery-status` - Check monitor running state
- `GET /api/monitoring/last-heartbeat` - Last heartbeat timestamp
- `GET /api/tasks/queue/summary` - Queue health summary
- `GET /api/monitoring/events` - Filtered event list

**State Management:**
```typescript
- monitoringStatus: { autoRecoveryRunning, lastHeartbeat, queueSummary }
- events: EventDetail[]
- eventTypeFilter, daemonFilter, timeRangeFilter
- selectedEvent: EventDetail | null
```

**Unique Components:**
- EventDetailModal (imported from `@/components/monitoring/EventDetailModal`)

**Polling:** 30 seconds

---

### 2. MessageMonitorPage (`/monitor`)

**Primary Features:**
- Real-time message activity tracking (SSE-based)
- AI queue status display (8 AI queues)
- Task-grouped activity timeline
- Message filtering (AI, status, search)
- Task detail modal
- Workflow analytics overview

**API Endpoints:**
- `GET /api/monitor/activities` - Message activity history
- `GET /api/monitor/queues` - Queue status
- `EventSource /api/monitor/stream` - Real-time SSE stream

**State Management:**
```typescript
- activities: Map<string, MessageActivity[]> (grouped by task_id)
- queues: Record<string, QueueStatus>
- searchTerm, filterAI, filterStatus
- selectedTaskId: string | null
```

**Unique Components:**
- WorkflowOverview (imported from `@/components/monitor/WorkflowOverview`)
- TaskDetailModal (imported from `@/components/monitor/TaskDetailModal`)
- TaskGroup (inline component)
- TimelineItem (inline component)

**Real-time:** SSE stream + 10s queue polling

---

### 3. HealthMonitoringPage (`/healthMonitoring`)

**Primary Features:**
- AI health status cards with failure probability gauges
- Daemon heartbeat status banner
- Alert timeline with severity indicators
- Manual control actions (restart, throttle, unthrottle)
- Predictive failure detection

**API Endpoints:**
- `GET /api/health/status` - AI health metrics
- `GET /api/health/alerts` - Recent alerts
- `POST /api/health/restart` - Manual restart
- `POST /api/health/throttle/{ai}` - Throttle AI
- `DELETE /api/health/throttle/{ai}` - Remove throttle

**State Management:**
```typescript
- healthStatus: { timestamp, daemon_heartbeat, ais: Record<string, AIHealthStatus> }
- alerts: Alert[]
- actionInProgress: Record<string, boolean>
```

**Polling:** 5 seconds

---

### 4. IssueLogPage (`/issue-log`)

**Primary Features:**
- Issue list with multi-criteria filtering
- Issue content viewer (Redis + file-based)
- Statistics dashboard (P0/P1/P2 counts)
- Search and filter UI (category, severity, status, reporter)
- Auto-refresh capability

**API Endpoints:**
- `GET /api/issue-log` - Fetch all issues
- `GET /api/issue-log/{filename}` - Fetch specific issue content

**State Management:**
```typescript
- issueLogs: IssueLog[]
- selectedLog: IssueLog | null
- logContent: { content, html } | null
- filterStates: { searchText, category, severity, status, reporter }
- autoRefresh: boolean
```

**Polling:** 10 seconds (optional)

---

## Common Patterns Identified

### 1. Data Fetching Pattern

All pages use similar polling + fetch patterns:

```typescript
// Pattern: useCallback fetch + useEffect polling
const fetchData = useCallback(async () => {
  try {
    const res = await fetch('/api/...');
    const data = await res.json();
    setData(data);
  } catch (err) {
    setError(err);
  }
}, [deps]);

useEffect(() => {
  fetchData();
  const interval = setInterval(fetchData, INTERVAL_MS);
  return () => clearInterval(interval);
}, [fetchData]);
```

**Unification Opportunity:** Create `usePollingData` custom hook

### 2. Filter Pattern

All pages implement similar filter UIs:

```typescript
// Pattern: Select dropdowns + search input
<select value={filter} onChange={(e) => setFilter(e.target.value)}>
  <option value="all">All</option>
  {/* ... */}
</select>
```

**Unification Opportunity:** Create `FilterBar` component

### 3. Status Visualization

All pages use similar status color coding:

```typescript
// Pattern: Status to color mapping
const getStatusColor = (status: string) => {
  switch (status) {
    case 'healthy': return 'text-green-600 dark:text-green-400';
    case 'warning': return 'text-yellow-600 dark:text-yellow-400';
    // ...
  }
};
```

**Unification Opportunity:** Create `StatusBadge` component + utility functions

### 4. Table/List Display

All pages display data in table or list format with similar structure:

**Unification Opportunity:** Create `DataTable` or `DataList` component

### 5. Real-time Updates

- EventMonitoringPage: 30s polling
- MessageMonitorPage: SSE + 10s polling
- HealthMonitoringPage: 5s polling
- IssueLogPage: 10s polling (optional)

**Unification Opportunity:** Create `useRealTimeData` hook with pluggable update strategies

---

## Proposed Architecture

### Component Hierarchy

```
UnifiedMonitoringDashboard
├── MonitoringTabs (Tab Navigation)
│   ├── Events Tab
│   ├── Messages Tab
│   ├── Health Tab
│   └── Issues Tab
├── Shared Components
│   ├── FilterBar
│   ├── StatusBadge
│   ├── DataTable
│   ├── StatsCard
│   └── RefreshControl
├── Tab Content Components
│   ├── EventsContent
│   │   ├── AutoRecoveryStatus
│   │   ├── QueueStatusSummary
│   │   ├── EventStatistics
│   │   └── EventTimeline
│   ├── MessagesContent
│   │   ├── QueueStatusGrid
│   │   ├── WorkflowOverview
│   │   └── MessageTimeline (TaskGroup + TimelineItem)
│   ├── HealthContent
│   │   ├── DaemonHeartbeatBanner
│   │   ├── AIHealthCards
│   │   └── AlertTimeline
│   └── IssuesContent
│       ├── IssueStatsDashboard
│       ├── IssueList
│       └── IssueViewer
└── Modals
    ├── EventDetailModal (existing)
    ├── TaskDetailModal (existing)
    └── IssueDetailModal (new, extracted from IssueViewer)
```

---

## Shared Components Design

### 1. FilterBar Component

**Purpose:** Reusable filter UI with search + dropdown filters

```typescript
interface FilterBarProps {
  searchPlaceholder: string;
  searchValue: string;
  onSearchChange: (value: string) => void;
  filters: Array<{
    label: string;
    value: string;
    options: Array<{ label: string; value: string }>;
    onChange: (value: string) => void;
  }>;
  onClearFilters?: () => void;
  resultCount?: number;
  totalCount?: number;
}

export function FilterBar(props: FilterBarProps) {
  return (
    <div className="bg-card border rounded-lg p-4 dark:border-border">
      <div className="flex flex-wrap gap-4">
        {/* Search Input */}
        <div className="flex-1 min-w-[200px]">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              placeholder={props.searchPlaceholder}
              value={props.searchValue}
              onChange={(e) => props.onSearchChange(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-md border bg-background"
            />
          </div>
        </div>

        {/* Filter Dropdowns */}
        {props.filters.map(filter => (
          <select
            key={filter.label}
            value={filter.value}
            onChange={(e) => filter.onChange(e.target.value)}
            className="px-3 py-2 rounded-md border bg-background"
          >
            {filter.options.map(opt => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        ))}
      </div>

      {/* Result Count & Clear Button */}
      {(props.resultCount !== undefined || props.onClearFilters) && (
        <div className="flex justify-between items-center mt-4 pt-4 border-t">
          {props.resultCount !== undefined && (
            <div className="text-sm text-muted-foreground">
              Showing {props.resultCount} of {props.totalCount} items
            </div>
          )}
          {props.onClearFilters && (
            <button onClick={props.onClearFilters} className="px-4 py-2 bg-secondary rounded">
              Clear Filters
            </button>
          )}
        </div>
      )}
    </div>
  );
}
```

**Usage in Tabs:**
- Events: Filter by type, daemon, time range
- Messages: Filter by AI, status
- Issues: Filter by category, severity, status, reporter

---

### 2. StatusBadge Component

**Purpose:** Consistent status display with color coding

```typescript
type StatusType = 'healthy' | 'warning' | 'critical' | 'error' | 'success' | 'pending' | 'failed';

interface StatusBadgeProps {
  status: StatusType | string;
  label?: string;
  size?: 'sm' | 'md' | 'lg';
  showIcon?: boolean;
}

export function StatusBadge({ status, label, size = 'md', showIcon = true }: StatusBadgeProps) {
  const { color, icon } = getStatusConfig(status);

  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-1 rounded ${getStatusClasses(status, size)}`}>
      {showIcon && icon}
      {label || status}
    </span>
  );
}

// Utility function for color classes
function getStatusClasses(status: string, size: string): string {
  const baseClasses = 'font-medium border';
  const sizeClasses = {
    sm: 'text-xs',
    md: 'text-sm',
    lg: 'text-base'
  };

  const colorClasses = {
    healthy: 'bg-green-50 dark:bg-green-900/30 text-green-800 dark:text-green-200 border-green-200',
    warning: 'bg-yellow-50 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-200 border-yellow-200',
    critical: 'bg-red-50 dark:bg-red-900/30 text-red-800 dark:text-red-200 border-red-200',
    // ... more statuses
  };

  return `${baseClasses} ${sizeClasses[size]} ${colorClasses[status] || colorClasses.default}`;
}
```

**Usage:**
- Event status badges
- AI health status
- Alert severity
- Issue severity/status

---

### 3. DataTable Component

**Purpose:** Generic table with sorting, pagination, and row actions

```typescript
interface Column<T> {
  key: string;
  label: string;
  render?: (item: T) => React.ReactNode;
  sortable?: boolean;
}

interface DataTableProps<T> {
  data: T[];
  columns: Column<T>[];
  keyExtractor: (item: T) => string;
  onRowClick?: (item: T) => void;
  emptyMessage?: string;
  loading?: boolean;
}

export function DataTable<T>(props: DataTableProps<T>) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="border-b dark:border-border">
            {props.columns.map(col => (
              <th key={col.key} className="text-left py-3 px-4 text-sm font-semibold text-muted-foreground">
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {props.data.map(item => (
            <tr
              key={props.keyExtractor(item)}
              onClick={() => props.onRowClick?.(item)}
              className="border-b hover:bg-muted/50 transition-colors cursor-pointer"
            >
              {props.columns.map(col => (
                <td key={col.key} className="py-3 px-4 text-sm">
                  {col.render ? col.render(item) : (item as any)[col.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      {props.data.length === 0 && !props.loading && (
        <div className="text-center py-8 text-muted-foreground">
          {props.emptyMessage || 'No data available'}
        </div>
      )}
    </div>
  );
}
```

**Usage:**
- Event timeline table
- Alert timeline table
- Issue list table

---

### 4. StatsCard Component

**Purpose:** Reusable card for displaying metrics

```typescript
interface StatsCardProps {
  label: string;
  value: number | string;
  icon?: React.ReactNode;
  color?: string;
  trend?: { value: number; direction: 'up' | 'down' };
}

export function StatsCard({ label, value, icon, color, trend }: StatsCardProps) {
  return (
    <div className={`border rounded-lg p-4 ${color || 'bg-card'}`}>
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-medium">{label}</span>
        {icon}
      </div>
      <div className="text-2xl font-bold">{value}</div>
      {trend && (
        <div className={`text-xs mt-1 ${trend.direction === 'up' ? 'text-green-600' : 'text-red-600'}`}>
          {trend.direction === 'up' ? '↑' : '↓'} {trend.value}%
        </div>
      )}
    </div>
  );
}
```

**Usage:**
- Event statistics
- Queue status cards
- Issue stats (P0/P1/P2 counts)
- AI health metrics

---

### 5. RefreshControl Component

**Purpose:** Consistent refresh button + auto-refresh toggle

```typescript
interface RefreshControlProps {
  onRefresh: () => void;
  autoRefresh: boolean;
  onAutoRefreshChange: (enabled: boolean) => void;
  interval?: number; // in seconds
  loading?: boolean;
}

export function RefreshControl(props: RefreshControlProps) {
  return (
    <div className="flex items-center gap-4">
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={props.autoRefresh}
          onChange={(e) => props.onAutoRefreshChange(e.target.checked)}
          className="rounded"
        />
        <span className="text-sm text-muted-foreground">
          Auto-refresh ({props.interval || 10}s)
        </span>
      </label>
      <button
        onClick={props.onRefresh}
        disabled={props.loading}
        className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90"
      >
        <RefreshCw className={`h-4 w-4 ${props.loading ? 'animate-spin' : ''}`} />
        Refresh
      </button>
    </div>
  );
}
```

**Usage:** Header of all tabs

---

## Custom Hooks Design

### 1. usePollingData Hook

**Purpose:** Unified data fetching with polling

```typescript
interface UsePollingDataOptions<T> {
  fetchFn: () => Promise<T>;
  interval?: number; // milliseconds
  enabled?: boolean;
  onError?: (error: Error) => void;
  onSuccess?: (data: T) => void;
  deps?: any[];
}

export function usePollingData<T>(options: UsePollingDataOptions<T>) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchData = useCallback(async () => {
    if (!options.enabled) return;

    try {
      const result = await options.fetchFn();
      setData(result);
      setError(null);
      options.onSuccess?.(result);
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Unknown error');
      setError(error);
      options.onError?.(error);
    } finally {
      setLoading(false);
    }
  }, [options.enabled, ...(options.deps || [])]);

  useEffect(() => {
    fetchData();

    if (options.interval && options.enabled) {
      const interval = setInterval(fetchData, options.interval);
      return () => clearInterval(interval);
    }
  }, [fetchData, options.interval, options.enabled]);

  return { data, loading, error, refetch: fetchData };
}
```

**Usage:**
```typescript
// Events tab
const { data: events, loading, refetch } = usePollingData({
  fetchFn: async () => {
    const res = await fetch('/api/monitoring/events');
    return res.json();
  },
  interval: 30000,
  enabled: true
});
```

---

### 2. useSSEStream Hook

**Purpose:** Real-time SSE connection management

```typescript
interface UseSSEStreamOptions<T> {
  url: string;
  onMessage: (data: T) => void;
  onError?: (error: Event) => void;
  enabled?: boolean;
}

export function useSSEStream<T>(options: UseSSEStreamOptions<T>) {
  const eventSourceRef = useRef<EventSource | null>(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    if (!options.enabled) return;

    const eventSource = new EventSource(options.url);
    eventSourceRef.current = eventSource;

    eventSource.onopen = () => setIsConnected(true);

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data) as T;
        options.onMessage(data);
      } catch (err) {
        console.error('Error parsing SSE message:', err);
      }
    };

    eventSource.onerror = (err) => {
      console.error('SSE error:', err);
      setIsConnected(false);
      options.onError?.(err);
      eventSource.close();
    };

    return () => {
      eventSource.close();
      setIsConnected(false);
    };
  }, [options.url, options.enabled]);

  return { isConnected };
}
```

**Usage:**
```typescript
// Messages tab
useSSEStream({
  url: '/api/monitor/stream',
  onMessage: (data) => {
    if (data.type === 'activity') {
      updateActivities(data.data);
    }
  },
  enabled: true
});
```

---

### 3. useFilteredData Hook

**Purpose:** Client-side filtering logic

```typescript
interface FilterConfig<T> {
  data: T[];
  filters: Record<string, any>;
  searchKeys?: (keyof T)[];
  filterFn?: (item: T, filters: Record<string, any>) => boolean;
}

export function useFilteredData<T>(config: FilterConfig<T>) {
  return useMemo(() => {
    return config.data.filter(item => {
      // Custom filter function if provided
      if (config.filterFn) {
        return config.filterFn(item, config.filters);
      }

      // Default filtering logic
      for (const [key, value] of Object.entries(config.filters)) {
        if (value === 'all' || !value) continue;

        if (key === 'search' && config.searchKeys) {
          const searchLower = value.toLowerCase();
          const matches = config.searchKeys.some(searchKey => {
            const itemValue = item[searchKey];
            return typeof itemValue === 'string' && itemValue.toLowerCase().includes(searchLower);
          });
          if (!matches) return false;
        } else if ((item as any)[key] !== value) {
          return false;
        }
      }

      return true;
    });
  }, [config.data, config.filters, config.searchKeys]);
}
```

**Usage:**
```typescript
const filteredEvents = useFilteredData({
  data: events,
  filters: {
    search: searchTerm,
    type: eventTypeFilter,
    daemon: daemonFilter
  },
  searchKeys: ['message', 'daemon']
});
```

---

## Tab Content Components

### Tab 1: Events Content

**Features:**
1. Auto-Recovery Status Banner
2. Queue Status Summary (5 AI queues)
3. Event Statistics Grid
4. Event Timeline Table
5. Event Detail Modal

**Components:**
- `AutoRecoveryStatus` - Green/red banner with heartbeat
- `QueueStatusSummary` - 5 cards with queue lengths
- `EventStatistics` - Grid of event type counts
- `EventTimeline` - DataTable with event list

**State:**
```typescript
interface EventsTabState {
  monitoringStatus: MonitoringStatus;
  events: EventDetail[];
  filters: { type: string; daemon: string; timeRange: string };
  selectedEvent: EventDetail | null;
}
```

---

### Tab 2: Messages Content

**Features:**
1. AI Queue Status Grid (8 queues)
2. Workflow Analytics Overview
3. Task-Grouped Message Timeline
4. Real-time SSE Updates
5. Task Detail Modal

**Components:**
- `QueueStatusGrid` - 8 cards with queue health
- `WorkflowOverview` - Existing component
- `MessageTimeline` - Collapsible task groups with timeline items

**State:**
```typescript
interface MessagesTabState {
  activities: Map<string, MessageActivity[]>;
  queues: Record<string, QueueStatus>;
  filters: { ai: string; status: string; search: string };
  selectedTaskId: string | null;
}
```

**Real-time Strategy:** SSE stream for activities + 10s polling for queues

---

### Tab 3: Health Content

**Features:**
1. Daemon Heartbeat Banner
2. AI Health Cards Grid (5-7 cards)
3. Alert Timeline
4. Manual Control Actions (restart, throttle)

**Components:**
- `DaemonHeartbeatBanner` - Status banner with age indicator
- `AIHealthCards` - Grid of cards with gauges and action buttons
- `AlertTimeline` - List of recent alerts with severity badges

**State:**
```typescript
interface HealthTabState {
  healthStatus: HealthStatusResponse;
  alerts: Alert[];
  actionInProgress: Record<string, boolean>;
}
```

**Polling:** 5 seconds

---

### Tab 4: Issues Content

**Features:**
1. Issue Stats Dashboard (P0/P1/P2/Total)
2. Issue List (left panel)
3. Issue Content Viewer (right panel)
4. Multi-criteria Filtering

**Components:**
- `IssueStatsDashboard` - 4 stat cards
- `IssueList` - Vertical list with metadata badges
- `IssueViewer` - Markdown content renderer

**State:**
```typescript
interface IssuesTabState {
  issues: IssueLog[];
  selectedIssue: IssueLog | null;
  issueContent: IssueLogContent | null;
  filters: { search: string; category: string; severity: string; status: string; reporter: string };
  autoRefresh: boolean;
}
```

**Polling:** 10 seconds (optional)

---

## Data Flow Diagram

```
┌─────────────────────────────────────────────────────────────┐
│              UnifiedMonitoringDashboard                     │
│                                                              │
│  State: currentTab, globalRefreshTrigger                   │
└────────────────────────┬────────────────────────────────────┘
                         │
        ┌────────────────┼────────────────┬──────────────────┐
        │                │                │                  │
        ▼                ▼                ▼                  ▼
  ┌─────────┐     ┌─────────┐     ┌─────────┐      ┌─────────┐
  │ Events  │     │Messages │     │ Health  │      │ Issues  │
  │  Tab    │     │  Tab    │     │  Tab    │      │  Tab    │
  └────┬────┘     └────┬────┘     └────┬────┘      └────┬────┘
       │               │               │                 │
       │ usePollingData│ useSSEStream  │ usePollingData  │ usePollingData
       │               │ usePollingData│                 │
       ▼               ▼               ▼                 ▼
  ┌─────────────────────────────────────────────────────────┐
  │                     Backend APIs                         │
  │                                                          │
  │  /api/monitoring/*    /api/monitor/*    /api/health/*   │
  │  /api/issue-log                                          │
  └─────────────────────────────────────────────────────────┘
```

---

## Implementation Plan

### Phase 3.1.1: Shared Components (Week 1)

**Tasks:**
1. Create `/src/components/monitoring/shared/` directory
2. Implement `FilterBar.tsx`
3. Implement `StatusBadge.tsx`
4. Implement `DataTable.tsx`
5. Implement `StatsCard.tsx`
6. Implement `RefreshControl.tsx`
7. Write unit tests for each component

**Deliverables:**
- 5 shared components
- Storybook stories for each
- 100% test coverage

---

### Phase 3.1.2: Custom Hooks (Week 1)

**Tasks:**
1. Create `/src/hooks/monitoring/` directory
2. Implement `usePollingData.ts`
3. Implement `useSSEStream.ts`
4. Implement `useFilteredData.ts`
5. Write unit tests for each hook

**Deliverables:**
- 3 custom hooks
- Unit tests with mocked fetch/EventSource
- TypeScript type definitions

---

### Phase 3.1.3: Tab Content Components (Week 2)

**Tasks:**
1. Create `/src/components/monitoring/tabs/` directory
2. Implement `EventsContent.tsx` (migrate from EventMonitoringPage)
3. Implement `MessagesContent.tsx` (migrate from MessageMonitorPage)
4. Implement `HealthContent.tsx` (migrate from HealthMonitoringPage)
5. Implement `IssuesContent.tsx` (migrate from IssueLogPage)
6. Migrate existing sub-components (EventDetailModal, TaskDetailModal, etc.)

**Deliverables:**
- 4 tab content components
- Migrated existing components to shared location
- Integration tests for each tab

---

### Phase 3.1.4: UnifiedMonitoringDashboard (Week 2)

**Tasks:**
1. Create `/src/pages/UnifiedMonitoringDashboard.tsx`
2. Implement tab navigation (Tabs component from shadcn/ui)
3. Wire up all tab content components
4. Implement global state management (React Context or Zustand)
5. Add keyboard shortcuts (Cmd+1/2/3/4 for tab switching)
6. Update routing in `App.tsx`

**Deliverables:**
- Unified dashboard page
- Tab navigation with routing support
- Keyboard shortcuts
- Global refresh button

---

### Phase 3.1.5: Migration & Testing (Week 3)

**Tasks:**
1. Update routing: `/unified-monitoring` as new route
2. Add redirects from old routes to new route with tab parameter
   - `/event-monitoring` → `/unified-monitoring?tab=events`
   - `/monitor` → `/unified-monitoring?tab=messages`
   - `/healthMonitoring` → `/unified-monitoring?tab=health`
   - `/issue-log` → `/unified-monitoring?tab=issues`
3. Update all navigation links across the app
4. Add deprecation notices to old pages
5. Run full integration tests
6. Performance testing (compare bundle size, render time)
7. Update documentation

**Deliverables:**
- Redirects configured
- Deprecation notices added
- Full test suite passing
- Performance benchmarks
- Updated user documentation

---

### Phase 3.1.6: Cleanup & Optimization (Week 3)

**Tasks:**
1. Remove old page files after 1 week of monitoring
2. Clean up unused imports
3. Optimize bundle size (lazy load tabs)
4. Add analytics tracking for tab usage
5. Gather user feedback

**Deliverables:**
- Old files removed
- Bundle size reduced by 37%
- Analytics dashboard
- User feedback report

---

## Routing Strategy

### URL Structure

```
/unified-monitoring                 # Default to Events tab
/unified-monitoring?tab=events      # Events tab
/unified-monitoring?tab=messages    # Messages tab
/unified-monitoring?tab=health      # Health tab
/unified-monitoring?tab=issues      # Issues tab
```

### Tab State Management

```typescript
const UnifiedMonitoringDashboard: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const currentTab = searchParams.get('tab') || 'events';

  const handleTabChange = (tab: string) => {
    setSearchParams({ tab });
  };

  return (
    <Tabs value={currentTab} onValueChange={handleTabChange}>
      <TabsList>
        <TabsTrigger value="events">Events</TabsTrigger>
        <TabsTrigger value="messages">Messages</TabsTrigger>
        <TabsTrigger value="health">Health</TabsTrigger>
        <TabsTrigger value="issues">Issues</TabsTrigger>
      </TabsList>

      <TabsContent value="events">
        <EventsContent />
      </TabsContent>
      {/* ... other tabs */}
    </Tabs>
  );
};
```

### Backward Compatibility

Add redirects in `App.tsx`:

```typescript
// Handle legacy routes
useEffect(() => {
  const path = window.location.pathname;
  const redirectMap: Record<string, string> = {
    '/event-monitoring': '/unified-monitoring?tab=events',
    '/monitor': '/unified-monitoring?tab=messages',
    '/healthMonitoring': '/unified-monitoring?tab=health',
    '/issue-log': '/unified-monitoring?tab=issues',
  };

  if (redirectMap[path]) {
    window.history.replaceState({}, '', redirectMap[path]);
    setCurrentPage('unified-monitoring');
  }
}, []);
```

---

## Performance Considerations

### 1. Lazy Loading Tabs

```typescript
// Lazy load tab content components
const EventsContent = lazy(() => import('./tabs/EventsContent'));
const MessagesContent = lazy(() => import('./tabs/MessagesContent'));
const HealthContent = lazy(() => import('./tabs/HealthContent'));
const IssuesContent = lazy(() => import('./tabs/IssuesContent'));

// Render with Suspense
<Suspense fallback={<TabLoader />}>
  <TabsContent value="events">
    <EventsContent />
  </TabsContent>
</Suspense>
```

### 2. Polling Optimization

- **Strategy**: Only poll active tab's data
- **Implementation**: Pass `enabled` prop to `usePollingData` based on tab visibility

```typescript
const { data: events } = usePollingData({
  fetchFn: fetchEvents,
  interval: 30000,
  enabled: currentTab === 'events' // Only poll when tab is active
});
```

### 3. Memoization

- Memoize filtered data with `useMemo`
- Memoize callback functions with `useCallback`
- Use `React.memo` for expensive child components

### 4. Virtual Scrolling

- Use `react-window` or `react-virtual` for long lists (events, messages, issues)
- Render only visible items (+ buffer)

### 5. Bundle Size Target

| Metric | Current | Target | Strategy |
|--------|---------|--------|----------|
| Total JS | ~1,921 lines | ~1,200 lines | Code consolidation |
| Bundle Size | TBD | < 200KB (gzipped) | Lazy loading, tree shaking |
| Initial Load | TBD | < 2s | Code splitting by tab |

---

## API Consolidation

### Proposed Unified Endpoints

Instead of multiple endpoints, consider consolidating:

```typescript
// Before (4 endpoints)
GET /api/monitoring/events
GET /api/monitor/activities
GET /api/health/status
GET /api/issue-log

// After (1 unified endpoint with type parameter)
GET /api/monitoring/data?type=events
GET /api/monitoring/data?type=messages
GET /api/monitoring/data?type=health
GET /api/monitoring/data?type=issues
```

**Benefits:**
- Consistent response format
- Easier caching strategy
- Simplified error handling

**Trade-offs:**
- Backend refactoring required
- May increase response payload size

**Recommendation:** Keep separate endpoints for now, revisit in Phase 4 (Backend Optimization)

---

## Wireframe

```
┌──────────────────────────────────────────────────────────────────────┐
│  Unified Monitoring Dashboard                     [Auto-refresh] [🔄] │
├──────────────────────────────────────────────────────────────────────┤
│                                                                       │
│  ┌─────────┬─────────┬─────────┬─────────┐                          │
│  │ Events  │Messages │ Health  │ Issues  │                          │
│  └─────────┴─────────┴─────────┴─────────┘                          │
│                                                                       │
│  ┌──────────────────────────────────────────────────────────────┐   │
│  │ Filters:  [Search...]  [Type ▼] [AI ▼] [Status ▼]  [Clear] │   │
│  └──────────────────────────────────────────────────────────────┘   │
│                                                                       │
│  ┌──────────────────────────────────────────────────────────────┐   │
│  │ ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐             │   │
│  │ │ Total   │ │  P0     │ │  P1     │ │  P2     │             │   │
│  │ │  150    │ │   5     │ │  12     │ │  23     │             │   │
│  │ └─────────┘ └─────────┘ └─────────┘ └─────────┘             │   │
│  └──────────────────────────────────────────────────────────────┘   │
│                                                                       │
│  ┌──────────────────────────────────────────────────────────────┐   │
│  │                                                               │   │
│  │  ┌──────────────────────────────────────────────────────┐   │   │
│  │  │ Time       Type         Daemon    Details      Action│   │   │
│  │  ├──────────────────────────────────────────────────────┤   │   │
│  │  │ 10:30 AM   daemon_death  gemini   Exit code 1  [👁] │   │   │
│  │  │ 10:29 AM   task_failed   codex    Timeout      [👁] │   │   │
│  │  │ 10:28 AM   health_ok     ollama   All good     [👁] │   │   │
│  │  │ ...                                                   │   │   │
│  │  └──────────────────────────────────────────────────────┘   │   │
│  │                                                               │   │
│  └──────────────────────────────────────────────────────────────┘   │
│                                                                       │
└──────────────────────────────────────────────────────────────────────┘
```

---

## Code Reduction Analysis

### Current State (4 Pages)

| Page | Lines | Unique Logic | Duplicated Logic |
|------|-------|--------------|------------------|
| EventMonitoringPage | 459 | ~250 | ~209 (45%) |
| MessageMonitorPage | 460 | ~270 | ~190 (41%) |
| HealthMonitoringPage | 526 | ~320 | ~206 (39%) |
| IssueLogPage | 476 | ~280 | ~196 (41%) |
| **Total** | **1,921** | **~1,120** | **~801 (42%)** |

### Target State (Unified)

| Component | Lines | Description |
|-----------|-------|-------------|
| UnifiedMonitoringDashboard | ~150 | Main page with tab navigation |
| Shared Components (5) | ~400 | FilterBar, StatusBadge, DataTable, StatsCard, RefreshControl |
| Custom Hooks (3) | ~150 | usePollingData, useSSEStream, useFilteredData |
| Tab Content (4) | ~500 | EventsContent, MessagesContent, HealthContent, IssuesContent |
| **Total** | **~1,200** | **37% reduction** |

### Lines of Code Saved

```
Before: 1,921 lines
After:  1,200 lines
Saved:    721 lines (37%)
```

### Maintenance Burden Reduction

| Metric | Before | After | Improvement |
|--------|--------|-------|-------------|
| Files | 4 pages + 4 modals | 1 page + 8 shared + 4 tabs | Better organization |
| Duplicated logic | ~801 lines | ~0 lines | 100% reduction |
| Filter implementations | 4 separate | 1 shared | 75% reduction |
| Polling logic | 4 separate | 1 hook | 75% reduction |
| Status color mappings | 4 separate | 1 utility | 75% reduction |

---

## Testing Strategy

### Unit Tests

**Target Coverage: 90%+**

1. **Shared Components:**
   - FilterBar: Filter application, clear filters, search
   - StatusBadge: Color mapping, icon display
   - DataTable: Sorting, pagination, row clicks
   - StatsCard: Trend calculation, formatting
   - RefreshControl: Auto-refresh toggle, manual refresh

2. **Custom Hooks:**
   - usePollingData: Fetch on mount, interval polling, error handling
   - useSSEStream: Connection management, message parsing, reconnection
   - useFilteredData: Multiple filter criteria, search logic

3. **Tab Content Components:**
   - EventsContent: Event filtering, modal opening
   - MessagesContent: SSE updates, task grouping
   - HealthContent: Control actions, alert display
   - IssuesContent: Issue selection, content loading

### Integration Tests

**Tool: Playwright**

1. **Tab Navigation:**
   - Switch between tabs
   - URL updates correctly
   - Tab content loads

2. **Filtering:**
   - Apply filters in each tab
   - Clear filters
   - Search functionality

3. **Real-time Updates:**
   - SSE stream in Messages tab
   - Polling in other tabs
   - Auto-refresh toggle

4. **Modals:**
   - Open event detail modal
   - Open task detail modal
   - Close modals

5. **Control Actions:**
   - Restart AI (mocked API)
   - Throttle AI (mocked API)
   - View issue content

### Performance Tests

**Tool: Lighthouse, React DevTools Profiler**

1. **Metrics:**
   - First Contentful Paint (FCP) < 1.5s
   - Time to Interactive (TTI) < 3s
   - Largest Contentful Paint (LCP) < 2.5s

2. **Bundle Size:**
   - Main bundle < 200KB (gzipped)
   - Tab chunks < 50KB each (gzipped)

3. **Memory Usage:**
   - Idle memory < 50MB
   - Peak memory < 150MB

4. **Render Performance:**
   - Tab switch < 100ms
   - Filter application < 50ms

---

## Rollout Plan

### Week 1-2: Development
- Build shared components and hooks
- Implement tab content components
- Create unified dashboard page

### Week 3: Testing & Staging
- Deploy to staging environment
- Run full test suite
- Performance benchmarking
- Internal team testing

### Week 4: Gradual Rollout
- **Day 1-2:** Enable for 10% of users (A/B test)
- **Day 3-4:** Monitor metrics, fix critical bugs
- **Day 5-6:** Roll out to 50% of users
- **Day 7:** Full rollout to 100% of users

### Week 5: Deprecation
- Add deprecation banners to old pages
- Update all documentation
- Monitor error rates

### Week 6: Cleanup
- Remove old page files
- Archive old code for reference
- Final performance report

---

## Success Metrics

### Primary KPIs

| Metric | Baseline | Target | Measurement |
|--------|----------|--------|-------------|
| Code size | 1,921 lines | 1,200 lines | -37% |
| Bundle size | TBD | < 200KB gzipped | Webpack analyzer |
| Page load time | TBD | < 2s | Lighthouse |
| Error rate | TBD | < 1% | Sentry |
| User satisfaction | TBD | > 4.5/5 | Survey |

### Secondary KPIs

| Metric | Target | Measurement |
|--------|--------|-------------|
| Test coverage | > 90% | Jest coverage report |
| Performance score | > 90 | Lighthouse |
| Accessibility score | > 95 | Lighthouse |
| Memory usage | < 150MB peak | Chrome DevTools |

---

## Risk Mitigation

### Risk 1: Breaking Changes
**Probability:** Medium
**Impact:** High
**Mitigation:**
- Keep old pages for 2 weeks
- Add feature flag to toggle between old/new
- Comprehensive integration tests

### Risk 2: Performance Regression
**Probability:** Low
**Impact:** Medium
**Mitigation:**
- Lazy load tab content
- Monitor bundle size in CI
- Performance budgets

### Risk 3: User Confusion
**Probability:** Medium
**Impact:** Low
**Mitigation:**
- In-app tour for new UI
- Documentation updates
- Gradual rollout with monitoring

### Risk 4: API Changes Required
**Probability:** Low
**Impact:** Medium
**Mitigation:**
- Design to work with existing APIs
- Identify API changes early
- Coordinate with backend team

---

## Future Enhancements (Post-Phase 3.1)

### Phase 3.2: Advanced Filtering
- Save filter presets
- Share filter URLs
- Filter history

### Phase 3.3: Custom Dashboards
- Drag-and-drop widgets
- Customizable layouts
- User preferences

### Phase 3.4: Alerting
- Custom alert rules
- Email/Slack notifications
- Alert acknowledgement

### Phase 3.5: Data Export
- Export to CSV/JSON
- Scheduled reports
- API access

---

## Appendix

### A. API Endpoint Reference

#### Events APIs
```
GET /api/monitoring/auto-recovery-status
GET /api/monitoring/last-heartbeat
GET /api/tasks/queue/summary
GET /api/monitoring/events?type={type}&daemon={daemon}&timeRange={range}&limit={limit}
```

#### Messages APIs
```
GET /api/monitor/activities?limit={limit}
GET /api/monitor/queues
EventSource /api/monitor/stream
GET /api/monitor/workflow-analytics
GET /api/monitor/task/{taskId}/details
```

#### Health APIs
```
GET /api/health/status
GET /api/health/alerts?limit={limit}
POST /api/health/restart { ai: string }
POST /api/health/throttle/{ai} { duration: number }
DELETE /api/health/throttle/{ai}
```

#### Issues APIs
```
GET /api/issue-log
GET /api/issue-log/{filename}
```

### B. Type Definitions

```typescript
// Events
interface EventDetail {
  id: string;
  type: 'daemon_starting' | 'daemon_ready' | 'daemon_death' | 'daemon_recovered' | 'daemon_health_degraded' | 'task_failed';
  daemon?: string;
  ai?: string;
  timestamp: string;
  exitReason?: string;
  error?: string;
  issue?: string;
}

interface MonitoringStatus {
  autoRecoveryRunning: boolean;
  lastHeartbeat?: string;
  queueSummary: QueueSummary | null;
}

interface QueueSummary {
  total_queued: number;
  queues: Record<string, { length: number; status: 'idle' | 'active' | 'busy' | 'overloaded' }>;
  health: 'healthy' | 'moderate' | 'warning' | 'critical';
  timestamp: string;
}

// Messages
interface MessageActivity {
  id: string;
  action: string;
  from_ai?: string;
  to_ai?: string;
  message?: string;
  task_id?: string;
  status: 'sent' | 'delivered' | 'completed' | 'pending' | 'queued' | 'failed' | 'error';
  timestamp: string;
  error?: string;
  response?: string;
  duration_ms?: number;
}

interface QueueStatus {
  name: string;
  queue: string;
  length: number;
  threshold: number;
  status: 'normal' | 'warning';
}

// Health
interface AIHealthStatus {
  failure_probability: number;
  suggested_action: 'none' | 'throttle' | 'restart' | 'delegate';
  status: 'healthy' | 'warning' | 'critical' | 'error';
  is_throttled: boolean;
  is_avoided: boolean;
  last_restart: string | null;
  error?: string;
}

interface DaemonHeartbeat {
  last_beat?: string;
  age_seconds?: number;
  status: 'healthy' | 'stale' | 'not_running' | 'error' | 'unknown';
  message?: string;
}

interface Alert {
  timestamp: string;
  severity: 'info' | 'warning' | 'critical';
  ai: string;
  message: string;
  daemon?: string;
  source?: string;
}

// Issues
interface IssueLog {
  id?: string;
  category?: string;
  severity?: 'P0' | 'P1' | 'P2' | 'P3' | 'Critical' | 'High' | 'Medium' | 'Low';
  title?: string;
  description?: string;
  reporter?: string;
  status?: 'Open' | 'In Progress' | 'Investigating' | 'Resolved' | 'Fixed';
  timestamp?: string;
  created_at?: string;
  filename?: string;
  path?: string;
  size?: number;
  modified?: string;
}

interface IssueLogContent {
  content: string;
  html: string;
}
```

### C. Component File Structure

```
src/
├── pages/
│   └── UnifiedMonitoringDashboard.tsx
├── components/
│   └── monitoring/
│       ├── shared/
│       │   ├── FilterBar.tsx
│       │   ├── StatusBadge.tsx
│       │   ├── DataTable.tsx
│       │   ├── StatsCard.tsx
│       │   └── RefreshControl.tsx
│       ├── tabs/
│       │   ├── EventsContent.tsx
│       │   ├── MessagesContent.tsx
│       │   ├── HealthContent.tsx
│       │   └── IssuesContent.tsx
│       └── modals/
│           ├── EventDetailModal.tsx (existing)
│           ├── TaskDetailModal.tsx (existing)
│           └── IssueDetailModal.tsx (new)
├── hooks/
│   └── monitoring/
│       ├── usePollingData.ts
│       ├── useSSEStream.ts
│       └── useFilteredData.ts
└── lib/
    └── monitoring/
        └── utils.ts (status colors, formatters, etc.)
```

---

## Conclusion

The Unified Monitoring Dashboard consolidates 4 separate monitoring pages into a single, cohesive interface. This design achieves:

✅ **37% code reduction** (1,921 → 1,200 lines)
✅ **100% elimination of duplicated logic** (~801 lines)
✅ **Improved user experience** with consistent UI patterns
✅ **Better maintainability** with shared components and hooks
✅ **Enhanced performance** with lazy loading and optimized polling
✅ **Backward compatibility** with redirects from old routes

**Next Steps:**
1. Review and approve this design document
2. Begin Phase 3.1.1 (Shared Components)
3. Weekly progress reviews
4. Target completion: 3 weeks

---

**Document Version:** 1.0
**Last Updated:** 2025-11-27
**Authors:** NCO Development Team
**Status:** Ready for Implementation
