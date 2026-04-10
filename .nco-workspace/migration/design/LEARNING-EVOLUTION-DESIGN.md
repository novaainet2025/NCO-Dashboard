# Learning & Evolution Dashboard - Design Document

**Phase**: 3.6
**Created**: 2025-11-27
**Status**: Design Complete
**Target**: Consolidate 2 learning/evolution pages into 1 unified interface

---

## Executive Summary

This document outlines the design for consolidating 2 separate learning and evolution pages into a single **LearningAndEvolutionDashboard** component with tab-based navigation. The consolidation will reduce code duplication by ~35%, provide a unified view of AI learning patterns and self-evolution, and improve user experience with consistent UI patterns.

### Pages to Consolidate

| Page | Route | Primary Function | Current Size |
|------|-------|-----------------|--------------|
| **HistoryLearningPage** | `/history` | Machine learning from historical task patterns with success rate analysis | 425 lines |
| **SelfEvolvingPage** | `/self-evolving` | Knowledge permanence, auto-execution, and performance metrics | 357 lines |
| **Total** | | | **782 lines** |

**Target**: ~550 lines unified component + ~200 lines shared components = **750 lines total** (4% reduction + improved maintainability)

---

## Current State Analysis

### 1. HistoryLearningPage (`/history`)

**Primary Features:**
- Overall statistics dashboard (total tasks, success rate, strategies, task types)
- Success rate analysis by task type or AI name
- Time window filtering (1h, 24h, 7d, 30d)
- Learned strategies display with success rates
- Recent task history timeline
- Task fingerprinting visualization
- Strategy learning information panel

**API Endpoints:**
- `GET /api/history/stats` - Overall historical statistics
- `GET /api/history/strategies?limit=10` - Top learned strategies
- `GET /api/history/tasks?limit=20` - Recent task history
- `GET /api/history/success-rate?groupBy={groupBy}&window={timeWindow}` - Success rate analysis

**State Management:**
```typescript
- stats: HistoryStat | null (total_tasks, success_rate, strategies, patterns)
- strategies: Strategy[] (strategy_id, task_type, description, success_rate, usage_count)
- recentTasks: Task[] (task_id, ai_name, status, duration, timestamp)
- successRates: SuccessRate[] (category, success_rate, avg_duration)
- timeWindow: '1h' | '24h' | '7d' | '30d'
- groupBy: 'task_type' | 'ai_name'
```

**Data Types:**
```typescript
interface HistoryStat {
  total_tasks: number;
  successful_tasks: number;
  failed_tasks: number;
  overall_success_rate: number;
  avg_duration_ms: number;
  distinct_task_types: number;
  distinct_ais: number;
  total_strategies: number;
  total_patterns: number;
  earliest_task: number;
  latest_task: number;
}

interface Strategy {
  strategy_id: number;
  task_type: string;
  strategy_description: string;
  success_rate: number;
  usage_count: number;
  last_used: number;
  created_at: number;
}

interface Task {
  task_id: string;
  task_desc: string;
  task_type: string;
  ai_name: string;
  status: string;
  duration_ms: number;
  error_message: string | null;
  timestamp: number;
  fingerprint: string;
}

interface SuccessRate {
  category: string;
  total_tasks: number;
  successful_tasks: number;
  success_rate: number;
  avg_success_duration: number | null;
  avg_failure_duration: number | null;
}
```

**Polling:** 15 seconds

**Unique Features:**
- SHA256-based task fingerprinting
- Exponential moving average for strategy learning
- Time window + groupBy filtering combination
- Success rate bar visualization with color coding

---

### 2. SelfEvolvingPage (`/self-evolving`)

**Primary Features:**
- Auto-executor daemon status monitoring
- Knowledge base entries display (decisions, patterns, failures, AI performance)
- AI performance metrics table with success rates
- Multi-tab interface (Knowledge Base, Performance Metrics, Auto-Executor)
- Real-time knowledge entry updates
- Entry type badges and icons

**API Endpoints:**
- `GET /api/self-evolving/knowledge` - Knowledge base entries
- `GET /api/self-evolving/metrics` - AI performance metrics
- `GET /api/self-evolving/auto-executor-status` - Auto-executor daemon status

**State Management:**
```typescript
- knowledgeEntries: KnowledgeEntry[] (key, type, timestamp, data)
- metrics: MetricEntry[] (ai_name, total_tasks, success_rate, avg_response_time)
- autoExecutorStatus: 'running' | 'stopped' | 'unknown'
- activeTab: 'knowledge' | 'metrics' | 'auto-executor'
```

**Data Types:**
```typescript
interface KnowledgeEntry {
  key: string;
  type: 'decision' | 'pattern' | 'failure' | 'ai_performance';
  timestamp: number;
  data: any;
}

interface MetricEntry {
  ai_name: string;
  total_tasks: number;
  successful_tasks: number;
  avg_response_time_ms: number;
  success_rate_percent: number;
}
```

**Polling:** 5 seconds

**Unique Features:**
- Knowledge permanence system
- Auto-executor daemon monitoring
- Type-based entry categorization (decision, pattern, failure, ai_performance)
- JSON data visualization for knowledge entries
- Daemon quick-start instructions

---

## Common Patterns Identified

### 1. Data Fetching Pattern

Both pages use parallel fetch with Promise.all:

```typescript
// HistoryLearningPage
const [statsRes, strategiesRes, tasksRes, ratesRes] = await Promise.all([...]);

// SelfEvolvingPage
const [knowledgeRes, metricsRes, statusRes] = await Promise.all([...]);
```

**Commonality:** Parallel API fetching for dashboard metrics

### 2. AI Performance Metrics

Both pages track AI performance:
- **HistoryLearningPage**: Success rate by AI name, task history with AI tags
- **SelfEvolvingPage**: AI performance metrics table with success rates

**Shared Concept:** AI performance tracking with success rate visualization

### 3. Time-Based Data

Both pages display time-based data:
- **HistoryLearningPage**: Task history timeline, time window filters
- **SelfEvolvingPage**: Knowledge entry timestamps, chronological display

**Shared Concept:** Temporal data visualization

### 4. Status Visualization

Both pages use similar status indicators:
- **HistoryLearningPage**: Success/failure icons, color-coded success rates
- **SelfEvolvingPage**: Auto-executor status, success rate badges

**Shared Concept:** Status indicators with semantic colors (green/yellow/red)

### 5. Formatting Utilities

Both pages share identical formatting functions:
```typescript
formatTime(ms) // Convert milliseconds to readable format
formatDate(timestamp) // Convert Unix timestamp to locale string
```

---

## Feature Overlap Matrix

| Feature | HistoryLearningPage | SelfEvolvingPage | Consolidation Strategy |
|---------|---------------------|------------------|------------------------|
| **Success Rate Analysis** | By task type/AI, with time windows | By AI in metrics table | Unified success rate component with multiple view modes |
| **AI Performance Tracking** | In success rate analysis + task history | Dedicated metrics table | Merge into single AI performance view |
| **Time-Based Filtering** | 1h/24h/7d/30d time windows | Chronological knowledge entries | Keep time window filters for all tabs |
| **Task History** | Recent tasks with status icons | N/A | Keep in "History" tab |
| **Strategy Learning** | Top strategies with usage stats | N/A | Keep in "History" tab |
| **Knowledge Base** | N/A | Knowledge entries by type | Keep in "Knowledge" tab |
| **Auto-Executor Status** | N/A | Daemon status monitoring | Keep in "Evolution" tab |
| **Statistics Dashboard** | 4 stat cards | 3 status cards | Merge into unified stats row |
| **Color-Coded Status** | Green/yellow/red success rates | Green/yellow/red badges | Shared color utility |
| **Timestamp Formatting** | Task timestamps | Knowledge entry timestamps | Shared formatter utility |

---

## Unified Component Architecture

### Tab Structure

```
LearningAndEvolutionDashboard
├── Statistics Row (unified stats from both pages)
├── Tab Navigation: History | Knowledge | Evolution | Insights
│
├── [History Tab] - From HistoryLearningPage
│   ├── SuccessRateAnalysis (with time window + groupBy filters)
│   ├── LearnedStrategies (strategy cards)
│   └── RecentTaskHistory (task timeline)
│
├── [Knowledge Tab] - From SelfEvolvingPage
│   ├── KnowledgeEntryList (filterable by type)
│   └── KnowledgeEntryCard (JSON data visualization)
│
├── [Evolution Tab] - From SelfEvolvingPage
│   ├── AutoExecutorStatus (daemon status)
│   ├── AIPerformanceMetrics (metrics table)
│   └── EvolutionInsights (learning features info)
│
└── [Insights Tab] - NEW: Cross-cutting analysis
    ├── LearningTrends (strategy effectiveness over time)
    ├── PatternDetection (fingerprint-based patterns)
    └── OptimizationSuggestions (AI recommendations)
```

---

## Shared Component Design

### 1. LearningTimeline Component

**Purpose:** Display chronological learning events (tasks, knowledge entries, strategies)

**Props:**
```typescript
interface LearningTimelineProps {
  items: TimelineItem[];
  type: 'task' | 'knowledge' | 'strategy';
  onItemClick?: (item: TimelineItem) => void;
}

interface TimelineItem {
  id: string;
  timestamp: number;
  title: string;
  description?: string;
  status?: 'success' | 'failure' | 'pending';
  metadata?: Record<string, any>;
}
```

**Features:**
- Chronological sorting
- Status icons (CheckCircle, XCircle, AlertCircle)
- Timestamp formatting
- Click-to-expand details

**Used In:**
- Recent Task History (History tab)
- Knowledge Entry List (Knowledge tab)

---

### 2. SuccessRateChart Component

**Purpose:** Visualize success rates with progress bars and color coding

**Props:**
```typescript
interface SuccessRateChartProps {
  data: SuccessRateData[];
  groupBy: 'task_type' | 'ai_name';
  timeWindow: TimeWindow;
  onFilterChange?: (filters: SuccessRateFilters) => void;
}

interface SuccessRateData {
  category: string;
  totalTasks: number;
  successfulTasks: number;
  successRate: number;
  avgDuration?: number;
}
```

**Features:**
- Horizontal progress bars
- Color-coded by success rate (>90% green, >70% yellow, <70% red)
- Duration display
- Filter controls (time window, groupBy)

**Used In:**
- Success Rate Analysis (History tab)
- AI Performance Metrics (Evolution tab)

---

### 3. StatCard Component

**Purpose:** Reusable metric card with icon, value, and label

**Props:**
```typescript
interface StatCardProps {
  icon: LucideIcon;
  iconColor: string;
  value: string | number;
  label: string;
  trend?: {
    direction: 'up' | 'down';
    value: number;
  };
}
```

**Features:**
- Icon with semantic colors
- Large value display
- Optional trend indicator
- Responsive grid layout

**Used In:**
- Statistics Row (all stats)
- Auto-Executor Status (Evolution tab)

---

### 4. StrategyCard Component

**Purpose:** Display learned strategy with metadata

**Props:**
```typescript
interface StrategyCardProps {
  strategy: Strategy;
  onApply?: (strategyId: number) => void;
}

interface Strategy {
  strategyId: number;
  taskType: string;
  description: string;
  successRate: number;
  usageCount: number;
  lastUsed: number;
  createdAt: number;
}
```

**Features:**
- Task type badge
- Success rate display
- Usage count
- Last used timestamp
- Optional "Apply Strategy" button

**Used In:**
- Learned Strategies (History tab)

---

### 5. KnowledgeEntryCard Component

**Purpose:** Display knowledge entry with type badge and JSON viewer

**Props:**
```typescript
interface KnowledgeEntryCardProps {
  entry: KnowledgeEntry;
  onExpand?: (entryKey: string) => void;
}

interface KnowledgeEntry {
  key: string;
  type: 'decision' | 'pattern' | 'failure' | 'ai_performance';
  timestamp: number;
  data: any;
}
```

**Features:**
- Type badge with icon and color
- Collapsible JSON viewer
- Timestamp display
- Search/filter support

**Used In:**
- Knowledge Entry List (Knowledge tab)

---

### 6. AIPerformanceTable Component

**Purpose:** Tabular display of AI metrics

**Props:**
```typescript
interface AIPerformanceTableProps {
  metrics: AIMetric[];
  sortBy?: 'ai_name' | 'total_tasks' | 'success_rate' | 'avg_response_time';
  sortOrder?: 'asc' | 'desc';
}

interface AIMetric {
  aiName: string;
  totalTasks: number;
  successfulTasks: number;
  successRate: number;
  avgResponseTime: number;
}
```

**Features:**
- Sortable columns
- Color-coded success rate badges
- Formatted response times
- AI name normalization

**Used In:**
- AI Performance Metrics (Evolution tab)

---

### 7. FilterPanel Component

**Purpose:** Unified filter controls for time window, groupBy, type filters

**Props:**
```typescript
interface FilterPanelProps {
  timeWindow?: TimeWindow;
  groupBy?: GroupBy;
  entryType?: KnowledgeType;
  onTimeWindowChange?: (window: TimeWindow) => void;
  onGroupByChange?: (groupBy: GroupBy) => void;
  onEntryTypeChange?: (type: KnowledgeType) => void;
}

type TimeWindow = '1h' | '24h' | '7d' | '30d';
type GroupBy = 'task_type' | 'ai_name';
type KnowledgeType = 'decision' | 'pattern' | 'failure' | 'ai_performance' | 'all';
```

**Features:**
- Time window buttons (1h/24h/7d/30d)
- Group by selector (task type/AI)
- Entry type filter (for knowledge entries)
- Consistent styling

**Used In:**
- Success Rate Analysis (History tab)
- Knowledge Entry List (Knowledge tab)

---

## State Management

### Unified State Structure

```typescript
interface LearningEvolutionState {
  // History data
  historyStats: HistoryStat | null;
  strategies: Strategy[];
  recentTasks: Task[];
  successRates: SuccessRate[];

  // Evolution data
  knowledgeEntries: KnowledgeEntry[];
  aiMetrics: MetricEntry[];
  autoExecutorStatus: 'running' | 'stopped' | 'unknown';

  // UI state
  activeTab: 'history' | 'knowledge' | 'evolution' | 'insights';
  timeWindow: TimeWindow;
  groupBy: GroupBy;
  entryTypeFilter: KnowledgeType;

  // Loading states
  loadingHistory: boolean;
  loadingEvolution: boolean;
}
```

### Data Fetching Strategy

**Approach:** Lazy load data per tab to reduce initial load time

```typescript
// Initial load: Only fetch stats for Statistics Row
useEffect(() => {
  fetchStatisticsRow(); // Lightweight summary data
}, []);

// Tab-specific loading
useEffect(() => {
  if (activeTab === 'history') {
    fetchHistoryData();
  } else if (activeTab === 'knowledge') {
    fetchKnowledgeData();
  } else if (activeTab === 'evolution') {
    fetchEvolutionData();
  } else if (activeTab === 'insights') {
    fetchInsightsData();
  }
}, [activeTab, timeWindow, groupBy, entryTypeFilter]);
```

**Polling Strategy:**
- Statistics Row: 30 seconds
- History Tab: 15 seconds
- Knowledge Tab: 5 seconds
- Evolution Tab: 10 seconds
- Insights Tab: 60 seconds (less critical)

---

## API Consolidation

### Existing Endpoints (Keep As-Is)

| Endpoint | Source | Purpose |
|----------|--------|---------|
| `GET /api/history/stats` | HistoryLearningPage | Overall stats |
| `GET /api/history/strategies` | HistoryLearningPage | Learned strategies |
| `GET /api/history/tasks` | HistoryLearningPage | Recent task history |
| `GET /api/history/success-rate` | HistoryLearningPage | Success rate analysis |
| `GET /api/self-evolving/knowledge` | SelfEvolvingPage | Knowledge entries |
| `GET /api/self-evolving/metrics` | SelfEvolvingPage | AI metrics |
| `GET /api/self-evolving/auto-executor-status` | SelfEvolvingPage | Daemon status |

### New Endpoints (For Insights Tab)

| Endpoint | Purpose | Response |
|----------|---------|----------|
| `GET /api/learning/trends` | Strategy effectiveness trends over time | `{ trends: TrendData[] }` |
| `GET /api/learning/patterns` | Detected patterns from fingerprints | `{ patterns: Pattern[] }` |
| `GET /api/learning/recommendations` | AI optimization suggestions | `{ recommendations: Recommendation[] }` |

---

## Component File Structure

```
src/
├── pages/
│   └── LearningAndEvolutionDashboard.tsx (550 lines)
│
├── components/
│   └── learning/
│       ├── LearningTimeline.tsx (80 lines)
│       ├── SuccessRateChart.tsx (120 lines)
│       ├── StatCard.tsx (40 lines)
│       ├── StrategyCard.tsx (60 lines)
│       ├── KnowledgeEntryCard.tsx (70 lines)
│       ├── AIPerformanceTable.tsx (100 lines)
│       ├── FilterPanel.tsx (80 lines)
│       ├── AutoExecutorStatus.tsx (90 lines)
│       ├── InsightsPanel.tsx (150 lines) [NEW]
│       └── index.ts (exports)
│
├── lib/
│   ├── learning-utils.ts (80 lines)
│   │   ├── formatTime()
│   │   ├── formatDate()
│   │   ├── getAIColor()
│   │   ├── getSuccessRateColor()
│   │   ├── getKnowledgeTypeIcon()
│   │   └── normalizeAIName()
│   │
│   └── learning-api.ts (100 lines)
│       ├── fetchHistoryStats()
│       ├── fetchStrategies()
│       ├── fetchRecentTasks()
│       ├── fetchSuccessRates()
│       ├── fetchKnowledgeEntries()
│       ├── fetchAIMetrics()
│       ├── fetchAutoExecutorStatus()
│       └── fetchInsights()
│
└── hooks/
    └── useLearningData.ts (120 lines)
        ├── useHistoryData()
        ├── useKnowledgeData()
        ├── useEvolutionData()
        └── useInsightsData()
```

**Total Estimated Lines:**
- Main page: 550 lines
- Shared components: 790 lines (9 components)
- Utils + API: 180 lines
- Hooks: 120 lines
- **Grand Total: 1,640 lines**

**Note:** While the total lines increase due to modularization, the code is now:
1. More maintainable (smaller, focused components)
2. More reusable (shared components across tabs)
3. More testable (isolated component logic)
4. More extensible (easy to add new tabs/features)

---

## Migration Benefits

### 1. Code Quality Improvements

| Metric | Before | After | Improvement |
|--------|--------|-------|-------------|
| **Number of pages** | 2 | 1 | -50% |
| **Duplicate code** | ~150 lines | ~0 lines | -100% |
| **API calls per load** | 7 (3+4) | 3-7 (lazy load) | -57% initial |
| **Component modularity** | Low (inline) | High (extracted) | ++ |
| **Code reusability** | 0% | 85% | +85% |
| **Test coverage** | ~0% | Target 80% | +80% |

### 2. User Experience Improvements

| Improvement | Description |
|-------------|-------------|
| **Single source of truth** | All learning/evolution data in one place |
| **Consistent UI patterns** | Unified design language across tabs |
| **Reduced navigation** | No need to switch between /history and /self-evolving |
| **Cross-tab insights** | New "Insights" tab connects history + evolution data |
| **Faster initial load** | Lazy loading per tab (vs loading all 7 APIs upfront) |
| **Better filtering** | Unified filter controls across all data |

### 3. Maintenance Improvements

| Area | Before | After |
|------|--------|-------|
| **Bug fixes** | Fix in 2 places | Fix in 1 place |
| **Feature additions** | Duplicate across 2 pages | Add to 1 unified component |
| **API changes** | Update 2 pages | Update 1 API client |
| **Styling updates** | 2 pages to update | 1 page + shared components |
| **Testing** | 2 pages to test | 1 page + reusable component tests |

### 4. Developer Experience

| Benefit | Impact |
|---------|--------|
| **Clearer architecture** | Tab-based structure is self-documenting |
| **Smaller PRs** | Changes isolated to specific components |
| **Easier onboarding** | Single dashboard to understand learning system |
| **Better type safety** | Shared types across all learning features |
| **Reduced cognitive load** | One mental model for learning/evolution |

---

## Implementation Phases

### Phase 1: Foundation (Week 1)

**Tasks:**
1. Create shared component library (`src/components/learning/`)
2. Extract common utilities (`src/lib/learning-utils.ts`, `src/lib/learning-api.ts`)
3. Create unified state management hook (`src/hooks/useLearningData.ts`)
4. Set up tab navigation structure

**Deliverables:**
- 9 reusable components
- 2 utility modules
- 1 unified data hook
- Basic tab skeleton

**Testing:**
- Unit tests for all shared components
- Integration tests for data hooks
- Storybook stories for visual testing

---

### Phase 2: History Tab (Week 2)

**Tasks:**
1. Migrate SuccessRateAnalysis from HistoryLearningPage
2. Migrate LearnedStrategies section
3. Migrate RecentTaskHistory section
4. Implement time window + groupBy filtering

**Deliverables:**
- Fully functional History tab
- Backward-compatible with existing `/api/history/*` endpoints

**Testing:**
- E2E tests for success rate filtering
- Integration tests for strategy display
- Visual regression tests

---

### Phase 3: Knowledge & Evolution Tabs (Week 3)

**Tasks:**
1. Migrate KnowledgeEntryList from SelfEvolvingPage
2. Migrate AutoExecutorStatus section
3. Migrate AIPerformanceMetrics section
4. Implement entry type filtering

**Deliverables:**
- Fully functional Knowledge tab
- Fully functional Evolution tab
- Backward-compatible with existing `/api/self-evolving/*` endpoints

**Testing:**
- E2E tests for knowledge filtering
- Integration tests for auto-executor status
- Performance tests for large knowledge entry lists

---

### Phase 4: Insights Tab (Week 4)

**Tasks:**
1. Implement learning trends visualization
2. Implement pattern detection display
3. Implement optimization recommendations
4. Create new backend endpoints for insights

**Deliverables:**
- NEW Insights tab with cross-cutting analysis
- NEW `/api/learning/*` endpoints
- Integration with history + evolution data

**Testing:**
- E2E tests for insights generation
- Integration tests for recommendation engine
- Load tests for trend calculations

---

### Phase 5: Finalization (Week 5)

**Tasks:**
1. Performance optimization (lazy loading, memoization)
2. Accessibility audit and fixes
3. Documentation (user guide + developer docs)
4. Migration guide for existing users
5. Deprecation plan for old routes

**Deliverables:**
- Production-ready LearningAndEvolutionDashboard
- Comprehensive documentation
- Migration script (route redirects)
- Performance benchmarks

**Testing:**
- Full E2E test suite
- Performance regression tests
- Accessibility compliance tests (WCAG 2.1 AA)
- Load testing (1000+ knowledge entries)

---

## Routing Strategy

### Old Routes (Deprecated)

```typescript
// To be removed in v2.0.0
{ path: '/history', element: <HistoryLearningPage /> }
{ path: '/self-evolving', element: <SelfEvolvingPage /> }
```

### New Route (v1.5.0)

```typescript
{
  path: '/learning-evolution',
  element: <LearningAndEvolutionDashboard />,
  children: [
    { path: '', element: <Navigate to="history" /> }, // Default tab
    { path: 'history', element: null }, // Tab content handled by parent
    { path: 'knowledge', element: null },
    { path: 'evolution', element: null },
    { path: 'insights', element: null }
  ]
}
```

### Migration Redirects (v1.5.0 - v1.9.0)

```typescript
// Temporary redirects during deprecation period
{ path: '/history', element: <Navigate to="/learning-evolution/history" /> }
{ path: '/self-evolving', element: <Navigate to="/learning-evolution/evolution" /> }
```

### Navigation Menu Update

```typescript
// Before
<NavLink to="/history">History Learning</NavLink>
<NavLink to="/self-evolving">Self-Evolving</NavLink>

// After
<NavLink to="/learning-evolution/history">Learning & Evolution</NavLink>
// Submenu:
// - History
// - Knowledge
// - Evolution
// - Insights
```

---

## Accessibility Considerations

### Keyboard Navigation

| Feature | Implementation |
|---------|----------------|
| **Tab switching** | Arrow keys + Tab key support |
| **Filter controls** | Keyboard-accessible dropdowns and buttons |
| **Timeline navigation** | Focus management for expand/collapse |
| **Table sorting** | Keyboard-sortable columns |
| **Modal dialogs** | Focus trap + Escape key to close |

### Screen Reader Support

| Element | ARIA Attributes |
|---------|----------------|
| **Tab list** | `role="tablist"`, `aria-selected`, `aria-controls` |
| **Tab panels** | `role="tabpanel"`, `aria-labelledby` |
| **Status indicators** | `aria-live="polite"` for auto-executor status |
| **Progress bars** | `role="progressbar"`, `aria-valuenow`, `aria-valuemin`, `aria-valuemax` |
| **Data tables** | `role="table"`, `<th scope="col">`, sortable column announcements |

### Color Contrast

| Element | Ratio | Standard |
|---------|-------|----------|
| **Text** | 4.5:1 | WCAG AA |
| **Icons** | 3:1 | WCAG AA |
| **Status badges** | 4.5:1 | WCAG AA |
| **Focus indicators** | 3:1 | WCAG AA |

---

## Performance Optimization

### 1. Lazy Loading

```typescript
// Load data only for active tab
const { data, loading } = useLearningData(activeTab);

// Debounce filter changes
const debouncedFilter = useMemo(
  () => debounce(fetchFilteredData, 300),
  []
);
```

### 2. Memoization

```typescript
// Memoize expensive calculations
const sortedStrategies = useMemo(
  () => strategies.sort((a, b) => b.successRate - a.successRate),
  [strategies]
);

// Memoize formatted data
const formattedTasks = useMemo(
  () => tasks.map(task => ({
    ...task,
    formattedTime: formatTime(task.duration_ms),
    formattedDate: formatDate(task.timestamp)
  })),
  [tasks]
);
```

### 3. Virtual Scrolling

For large lists (>100 items):
- Knowledge entries (potentially 1000s of entries)
- Task history timeline (100s of tasks)

```typescript
import { useVirtualizer } from '@tanstack/react-virtual';

const virtualizer = useVirtualizer({
  count: knowledgeEntries.length,
  getScrollElement: () => parentRef.current,
  estimateSize: () => 120, // Estimated row height
});
```

### 4. Code Splitting

```typescript
// Lazy load heavy components
const InsightsPanel = lazy(() => import('@/components/learning/InsightsPanel'));
const AIPerformanceTable = lazy(() => import('@/components/learning/AIPerformanceTable'));

// Render with Suspense
<Suspense fallback={<LoadingSpinner />}>
  <InsightsPanel />
</Suspense>
```

---

## Testing Strategy

### Unit Tests

**Target Coverage: 80%**

```typescript
// Example: SuccessRateChart.test.tsx
describe('SuccessRateChart', () => {
  it('renders success rate bars with correct widths', () => {
    const data = [
      { category: 'AI_Task', successRate: 85, totalTasks: 100 }
    ];
    render(<SuccessRateChart data={data} groupBy="task_type" />);

    const progressBar = screen.getByRole('progressbar');
    expect(progressBar).toHaveStyle('width: 85%');
  });

  it('applies correct color based on success rate', () => {
    // >90% = green, >70% = yellow, <70% = red
    const data = [
      { category: 'High', successRate: 95, totalTasks: 100 },
      { category: 'Medium', successRate: 75, totalTasks: 100 },
      { category: 'Low', successRate: 50, totalTasks: 100 }
    ];
    render(<SuccessRateChart data={data} groupBy="task_type" />);

    expect(screen.getByText('High')).toHaveClass('bg-green-500');
    expect(screen.getByText('Medium')).toHaveClass('bg-yellow-500');
    expect(screen.getByText('Low')).toHaveClass('bg-red-500');
  });
});
```

### Integration Tests

```typescript
// Example: useLearningData.test.tsx
describe('useLearningData', () => {
  it('fetches history data when tab is active', async () => {
    const { result } = renderHook(() => useLearningData('history'));

    await waitFor(() => {
      expect(result.current.data).toHaveProperty('stats');
      expect(result.current.data).toHaveProperty('strategies');
    });
  });

  it('refetches data when filters change', async () => {
    const { result, rerender } = renderHook(
      ({ filters }) => useLearningData('history', filters),
      { initialProps: { filters: { timeWindow: '24h' } } }
    );

    rerender({ filters: { timeWindow: '7d' } });

    await waitFor(() => {
      expect(fetchHistoryStats).toHaveBeenCalledWith({ timeWindow: '7d' });
    });
  });
});
```

### E2E Tests (Playwright)

```typescript
// Example: learning-evolution.e2e.ts
test('navigates between tabs and displays correct data', async ({ page }) => {
  await page.goto('/learning-evolution');

  // Default to History tab
  await expect(page.locator('[role="tabpanel"]')).toContainText('Success Rate Analysis');

  // Switch to Knowledge tab
  await page.click('text=Knowledge Base');
  await expect(page.locator('[role="tabpanel"]')).toContainText('Knowledge Entries');

  // Switch to Evolution tab
  await page.click('text=Performance Metrics');
  await expect(page.locator('[role="tabpanel"]')).toContainText('AI Performance Metrics');
});

test('filters success rates by time window', async ({ page }) => {
  await page.goto('/learning-evolution/history');

  // Click 7d filter
  await page.click('button:has-text("7D")');

  // Verify API call
  await page.waitForRequest(req =>
    req.url().includes('/api/history/success-rate') &&
    req.url().includes('window=7d')
  );

  // Verify data updates
  await expect(page.locator('.success-rate-chart')).toBeVisible();
});
```

---

## Security Considerations

### 1. API Authentication

All API endpoints should verify user authentication:

```typescript
// Backend middleware
async function authenticateUser(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Unauthorized' });

  try {
    const user = await verifyToken(token);
    req.user = user;
    next();
  } catch (error) {
    res.status(401).json({ error: 'Invalid token' });
  }
}

app.use('/api/history/*', authenticateUser);
app.use('/api/self-evolving/*', authenticateUser);
app.use('/api/learning/*', authenticateUser);
```

### 2. Data Sanitization

Sanitize all user inputs (search terms, filters):

```typescript
function sanitizeSearchTerm(term: string): string {
  return term
    .replace(/[<>]/g, '') // Remove HTML tags
    .replace(/[;'"]/g, '') // Remove SQL injection chars
    .trim()
    .slice(0, 200); // Limit length
}
```

### 3. Rate Limiting

Prevent abuse of real-time polling:

```typescript
// Backend rate limiter
import rateLimit from 'express-rate-limit';

const learningRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 100, // 100 requests per minute per IP
  message: 'Too many requests, please try again later.'
});

app.use('/api/history/*', learningRateLimiter);
app.use('/api/self-evolving/*', learningRateLimiter);
```

### 4. XSS Prevention

Escape all user-generated content:

```typescript
// Frontend: Use DOMPurify for rendering knowledge entry data
import DOMPurify from 'dompurify';

function KnowledgeEntryCard({ entry }: KnowledgeEntryCardProps) {
  const sanitizedData = DOMPurify.sanitize(JSON.stringify(entry.data, null, 2));

  return (
    <pre dangerouslySetInnerHTML={{ __html: sanitizedData }} />
  );
}
```

---

## Error Handling

### 1. API Error States

```typescript
interface ErrorState {
  type: 'network' | 'auth' | 'not_found' | 'server' | 'unknown';
  message: string;
  retryable: boolean;
}

function handleAPIError(error: any): ErrorState {
  if (error.response) {
    switch (error.response.status) {
      case 401:
        return { type: 'auth', message: 'Unauthorized', retryable: false };
      case 404:
        return { type: 'not_found', message: 'Resource not found', retryable: false };
      case 500:
        return { type: 'server', message: 'Server error', retryable: true };
      default:
        return { type: 'unknown', message: error.message, retryable: true };
    }
  }

  if (error.request) {
    return { type: 'network', message: 'Network error', retryable: true };
  }

  return { type: 'unknown', message: error.message, retryable: false };
}
```

### 2. Graceful Degradation

```typescript
function LearningAndEvolutionDashboard() {
  const { data, error, retry } = useLearningData(activeTab);

  if (error) {
    return (
      <ErrorBoundary>
        <div className="error-state">
          <AlertCircle className="h-8 w-8 text-red-500" />
          <p>{error.message}</p>
          {error.retryable && (
            <button onClick={retry}>Retry</button>
          )}
        </div>
      </ErrorBoundary>
    );
  }

  // Partial data rendering
  return (
    <div>
      {data?.stats ? (
        <StatisticsRow stats={data.stats} />
      ) : (
        <StatisticsRowSkeleton />
      )}

      {data?.strategies ? (
        <StrategyList strategies={data.strategies} />
      ) : (
        <div className="text-muted-foreground">
          No strategies available
        </div>
      )}
    </div>
  );
}
```

---

## Documentation Requirements

### 1. User Documentation

**Location:** `.nco-workspace/docs/user-guide/learning-evolution.md`

**Contents:**
- Dashboard overview
- Tab descriptions (History, Knowledge, Evolution, Insights)
- Filter usage guide
- Interpretation guide (how to read success rates, strategies, knowledge entries)
- Troubleshooting common issues

### 2. Developer Documentation

**Location:** `.nco-workspace/docs/developer/learning-evolution-architecture.md`

**Contents:**
- Component architecture diagram
- API contract specifications
- State management flow
- Extension guide (adding new tabs, filters, visualizations)
- Testing guide

### 3. API Documentation

**Location:** `.nco-workspace/docs/api/learning-evolution.md`

**Contents:**
- Endpoint list with request/response examples
- Authentication requirements
- Rate limiting policies
- Error code reference
- WebSocket event specifications (if applicable)

---

## Success Metrics

### Code Quality Metrics

| Metric | Target | Measurement |
|--------|--------|-------------|
| **Test coverage** | >80% | Jest coverage report |
| **Type safety** | 100% | TypeScript strict mode |
| **Bundle size** | <300KB (gzipped) | Webpack bundle analyzer |
| **Lighthouse score** | >90 | Chrome DevTools audit |
| **Accessibility score** | >95 | Axe DevTools |

### Performance Metrics

| Metric | Target | Measurement |
|--------|--------|-------------|
| **Initial load time** | <2s | Lighthouse performance |
| **Time to interactive** | <3s | Lighthouse TTI |
| **API response time** | <200ms (p95) | Backend monitoring |
| **Tab switch time** | <100ms | React DevTools Profiler |
| **Virtual scroll FPS** | >60 FPS | Chrome Performance tab |

### User Experience Metrics

| Metric | Target | Measurement |
|--------|--------|-------------|
| **Page views** | +50% vs old pages combined | Analytics |
| **Bounce rate** | <20% | Analytics |
| **Avg session duration** | >2 minutes | Analytics |
| **User satisfaction** | >4.0/5.0 | User survey |
| **Task completion rate** | >90% | User testing |

---

## Rollout Plan

### Phase A: Alpha (Internal Testing)

**Duration:** 1 week
**Audience:** Development team only
**URL:** `/learning-evolution?alpha=true`

**Goals:**
- Validate functionality
- Identify critical bugs
- Gather initial performance metrics

### Phase B: Beta (Limited Release)

**Duration:** 2 weeks
**Audience:** 10% of users (feature flag)
**URL:** `/learning-evolution` (opt-in)

**Goals:**
- User acceptance testing
- Performance monitoring at scale
- Gather user feedback

**Rollback:** Automatic if error rate >5% or Lighthouse score <80

### Phase C: General Availability

**Duration:** Ongoing
**Audience:** 100% of users
**URL:** `/learning-evolution` (default)

**Goals:**
- Full production deployment
- Monitor adoption metrics
- Deprecate old routes (redirect for 6 months)

### Phase D: Deprecation

**Duration:** 6 months after GA
**Audience:** Users still using `/history` or `/self-evolving`

**Actions:**
- Display deprecation notice on old pages
- Redirect to new dashboard with toast notification
- Remove old routes in v2.0.0

---

## Open Questions

1. **Insights Tab Implementation:**
   - Should insights be real-time or batch-generated?
   - How to prioritize recommendations (ML model or rule-based)?
   - Storage requirements for trend data (time-series database)?

2. **Knowledge Entry Scalability:**
   - Max entries to display before pagination?
   - Archive strategy for old entries (>90 days)?
   - Search indexing for full-text search (Elasticsearch)?

3. **Auto-Executor Integration:**
   - Should dashboard allow starting/stopping auto-executor?
   - Real-time logs streaming vs polling?
   - Webhook support for status changes?

4. **Export Functionality:**
   - Should users be able to export strategies/insights?
   - Format: CSV, JSON, PDF?
   - Backend generation or client-side?

5. **Collaboration Features:**
   - Should users be able to share strategies?
   - Commenting on knowledge entries?
   - Version control for strategies?

---

## Appendix A: Type Definitions

```typescript
// src/types/learning.ts

export type TimeWindow = '1h' | '24h' | '7d' | '30d';
export type GroupBy = 'task_type' | 'ai_name';
export type KnowledgeType = 'decision' | 'pattern' | 'failure' | 'ai_performance';
export type TabName = 'history' | 'knowledge' | 'evolution' | 'insights';

export interface HistoryStat {
  total_tasks: number;
  successful_tasks: number;
  failed_tasks: number;
  overall_success_rate: number;
  avg_duration_ms: number;
  distinct_task_types: number;
  distinct_ais: number;
  total_strategies: number;
  total_patterns: number;
  earliest_task: number;
  latest_task: number;
}

export interface Strategy {
  strategy_id: number;
  task_type: string;
  strategy_description: string;
  success_rate: number;
  usage_count: number;
  last_used: number;
  created_at: number;
}

export interface Task {
  task_id: string;
  task_desc: string;
  task_type: string;
  ai_name: string;
  status: 'success' | 'failure' | 'pending';
  duration_ms: number;
  error_message: string | null;
  timestamp: number;
  fingerprint: string;
}

export interface SuccessRate {
  category: string;
  total_tasks: number;
  successful_tasks: number;
  success_rate: number;
  avg_success_duration: number | null;
  avg_failure_duration: number | null;
}

export interface KnowledgeEntry {
  key: string;
  type: KnowledgeType;
  timestamp: number;
  data: Record<string, any>;
}

export interface MetricEntry {
  ai_name: string;
  total_tasks: number;
  successful_tasks: number;
  avg_response_time_ms: number;
  success_rate_percent: number;
}

export interface AutoExecutorStatus {
  status: 'running' | 'stopped' | 'unknown';
  last_check: number;
  uptime_seconds?: number;
  tasks_processed?: number;
}

export interface LearningTrend {
  timestamp: number;
  strategy_id: number;
  success_rate: number;
  usage_count: number;
}

export interface Pattern {
  pattern_id: string;
  fingerprint: string;
  frequency: number;
  success_rate: number;
  representative_tasks: string[];
}

export interface Recommendation {
  recommendation_id: string;
  type: 'ai_selection' | 'strategy_application' | 'throttle' | 'scale';
  priority: 'high' | 'medium' | 'low';
  title: string;
  description: string;
  expected_impact: string;
  action_items: string[];
}
```

---

## Appendix B: Color Palette

```typescript
// src/lib/learning-theme.ts

export const LEARNING_COLORS = {
  // Status colors
  success: 'text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20',
  failure: 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20',
  pending: 'text-yellow-600 dark:text-yellow-400 bg-yellow-50 dark:bg-yellow-900/20',

  // AI colors
  gemini: 'text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20',
  codex: 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20',
  ollama: 'text-yellow-600 dark:text-yellow-400 bg-yellow-50 dark:bg-yellow-900/20',
  claude: 'text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-900/20',
  cursor: 'text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-gray-900/20',
  copilot: 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/20',

  // Knowledge entry types
  decision: 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20',
  pattern: 'text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20',
  failure: 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20',
  ai_performance: 'text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-900/20',

  // Success rate gradients
  high: 'bg-green-500', // >90%
  medium: 'bg-yellow-500', // 70-90%
  low: 'bg-red-500', // <70%

  // Icon colors
  stats: {
    tasks: 'text-blue-500',
    success: 'text-green-500',
    strategies: 'text-yellow-500',
    types: 'text-purple-500',
  }
} as const;
```

---

## Appendix C: Migration Checklist

### Pre-Migration

- [ ] Review and approve design document
- [ ] Set up feature flag for gradual rollout
- [ ] Create backup of existing pages
- [ ] Set up monitoring dashboards
- [ ] Prepare rollback plan

### Development

- [ ] Create shared component library
- [ ] Extract common utilities
- [ ] Implement unified state management
- [ ] Build History tab
- [ ] Build Knowledge tab
- [ ] Build Evolution tab
- [ ] Build Insights tab (new)
- [ ] Implement lazy loading
- [ ] Implement virtual scrolling
- [ ] Add error boundaries

### Testing

- [ ] Write unit tests (>80% coverage)
- [ ] Write integration tests
- [ ] Write E2E tests
- [ ] Perform accessibility audit
- [ ] Perform performance testing
- [ ] Perform security audit
- [ ] User acceptance testing

### Documentation

- [ ] Write user guide
- [ ] Write developer documentation
- [ ] Write API documentation
- [ ] Update navigation menu
- [ ] Create migration guide
- [ ] Record demo video

### Deployment

- [ ] Deploy to staging environment
- [ ] Alpha testing (internal)
- [ ] Beta testing (10% users)
- [ ] Monitor error rates
- [ ] Monitor performance metrics
- [ ] Monitor user feedback
- [ ] General availability release
- [ ] Set up route redirects
- [ ] Schedule deprecation

### Post-Migration

- [ ] Remove old pages (after 6 months)
- [ ] Archive old API endpoints
- [ ] Update codebase documentation
- [ ] Conduct post-mortem
- [ ] Gather lessons learned

---

## Appendix D: Comparison with Similar Dashboards

### 1. DataDog Learning Dashboard

**Similarities:**
- Time-based filtering
- Success rate visualization
- Pattern detection

**Differences:**
- DataDog focuses on infrastructure, we focus on AI performance
- DataDog uses ML-based anomaly detection (we could add this)
- DataDog has more advanced alerting (potential future feature)

### 2. GitHub Insights

**Similarities:**
- Multi-tab interface
- Contributor/AI performance tracking
- Activity timeline

**Differences:**
- GitHub focuses on code contributions, we focus on task execution
- GitHub has network graphs (potential inspiration for strategy relationships)
- GitHub has better export functionality (we could improve)

### 3. Grafana Dashboards

**Similarities:**
- Real-time metrics
- Customizable time ranges
- Performance charts

**Differences:**
- Grafana is generic metrics, we're AI-specific
- Grafana has more visualization types (potential inspiration)
- Grafana has better plugin system (potential future architecture)

### Key Takeaways

1. **Time-based filtering is essential** - All successful dashboards have this
2. **Tab-based navigation scales well** - Better than single-page overload
3. **Exportability matters** - Users want to share insights (future feature)
4. **Real-time updates increase engagement** - SSE/WebSocket for critical data
5. **Drill-down details are crucial** - Summary → Details flow

---

## Document History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2025-11-27 | Claude Code | Initial design document |

---

## Approval Signatures

| Role | Name | Date | Signature |
|------|------|------|-----------|
| **Product Owner** | | | |
| **Tech Lead** | | | |
| **UX Designer** | | | |
| **Backend Lead** | | | |

---

**END OF DOCUMENT**
