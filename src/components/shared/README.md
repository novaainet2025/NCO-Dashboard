# Shared Components Library

**Phase 3: Common Component Library**

This directory contains reusable, production-ready components for the NCO Dashboard. All components follow consistent design patterns, use Tailwind CSS for styling, and are fully typed with TypeScript.

## Component Inventory

### 1. StatusBadge

**File:** `StatusBadge.tsx` (70 lines)

Display status with color-coded styling for task statuses and connection states.

**Props:**
- `status`: TaskStatus | 'online' | 'offline' | 'error' | 'warning' (required)
- `label?`: Custom label text (defaults to status)
- `size?`: 'sm' | 'md' | 'lg' (default: 'md')
- `withDot?`: boolean - Show status indicator dot

**Usage:**
```tsx
import { StatusBadge } from '@/components/shared';

<StatusBadge status="running" size="md" withDot />
<StatusBadge status="online" label="Connected" />
```

**Supported Statuses:**
- Task: `pending`, `running`, `completed`, `failed`, `invalid`
- Connection: `online`, `offline`, `error`, `warning`

---

### 2. FilterBar

**File:** `FilterBar.tsx` (194 lines)

Reusable filter bar with search input and multi-select dropdown filters.

**Props:**
- `filters?`: FilterGroup[] - Array of filter groups
- `onFilterChange?`: (groupId, selectedValues) => void
- `searchPlaceholder?`: string
- `searchValue?`: string
- `onSearchChange?`: (value) => void
- `onReset?`: () => void
- `className?`: string

**Types:**
```tsx
interface FilterOption {
  id: string;
  label: string;
  value: string;
}

interface FilterGroup {
  id: string;
  label: string;
  options: FilterOption[];
  selected: string[];
}
```

**Usage:**
```tsx
import { FilterBar } from '@/components/shared';

<FilterBar
  filters={[
    {
      id: 'status',
      label: 'Status',
      options: [
        { id: '1', label: 'Pending', value: 'pending' },
        { id: '2', label: 'Running', value: 'running' }
      ],
      selected: ['pending']
    }
  ]}
  searchValue={search}
  onSearchChange={setSearch}
  onFilterChange={(groupId, values) => console.log(groupId, values)}
/>
```

**Features:**
- Search input with clear button
- Multi-select dropdown filters
- Active filter display with remove buttons
- Reset all filters button
- Auto-close dropdowns on outside click

---

### 3. DataTable

**File:** `DataTable.tsx` (267 lines)

Generic data table component with sorting, pagination, and custom rendering.

**Props:**
- `columns`: DataTableColumn<T>[] (required)
- `data`: T[] (required)
- `sortable?`: boolean (default: true)
- `pagination?`: boolean (default: true)
- `pageSize?`: number (default: 20)
- `pageSizeOptions?`: number[] (default: [10, 20, 50, 100])
- `onRowClick?`: (row, index) => void
- `rowClassName?`: (row, index) => string
- `emptyMessage?`: string
- `className?`: string

**Types:**
```tsx
interface DataTableColumn<T> {
  id: string;
  header: string;
  accessor: keyof T | ((row: T) => any);
  sortable?: boolean;
  render?: (value, row, index) => React.ReactNode;
  width?: string;
  align?: 'left' | 'center' | 'right';
}
```

**Usage:**
```tsx
import { DataTable } from '@/components/shared';

<DataTable
  columns={[
    { id: 'id', header: 'ID', accessor: 'id' },
    { id: 'name', header: 'Name', accessor: 'name', sortable: true },
    {
      id: 'status',
      header: 'Status',
      accessor: 'status',
      render: (status) => <StatusBadge status={status} />
    }
  ]}
  data={tasks}
  pageSize={20}
  onRowClick={(row) => console.log(row)}
/>
```

**Features:**
- Column-based sorting (asc/desc)
- Pagination with page size options
- Custom cell rendering
- Row click handlers
- Dynamic row styling
- Empty state message

---

### 4. StatsCard

**File:** `StatsCard.tsx` (116 lines)

Display statistics with icon, trend indicators, and optional action button.

**Props:**
- `title`: string (required)
- `value`: number | string (required)
- `icon?`: React.ReactNode
- `trend?`: { value: number, direction: 'up' | 'down', label?: string }
- `change?`: string
- `subtitle?`: string
- `color?`: 'blue' | 'green' | 'red' | 'yellow' | 'gray' | 'purple'
- `action?`: { label: string, onClick: () => void, disabled?: boolean, variant?: 'primary' | 'secondary' | 'danger' }
- `className?`: string

**Usage:**
```tsx
import { StatsCard } from '@/components/shared';
import { Activity } from 'lucide-react';

<StatsCard
  title="Total Tasks"
  value={1234}
  icon={<Activity className="h-5 w-5" />}
  color="blue"
  trend={{ value: 15, direction: 'up', label: 'vs last week' }}
  subtitle="All time total"
  action={{
    label: 'View All',
    onClick: () => navigate('/tasks'),
    variant: 'primary'
  }}
/>
```

**Features:**
- Icon with color-coded background
- Trend indicators (up/down with percentage)
- Optional action button
- Subtitle and change description
- Responsive layout

---

### 5. RefreshControl

**File:** `RefreshControl.tsx` (130 lines)

Manual and automatic refresh control with countdown timer and status display.

**Props:**
- `onRefresh`: () => void | Promise<void> (required)
- `autoRefresh?`: boolean (default: false)
- `interval?`: number - seconds (default: 30)
- `lastUpdated?`: Date | string
- `isLoading?`: boolean
- `className?`: string

**Usage:**
```tsx
import { RefreshControl } from '@/components/shared';

<RefreshControl
  onRefresh={async () => {
    await refetch();
  }}
  autoRefresh={true}
  interval={30}
  lastUpdated={data?.timestamp}
  isLoading={isLoading}
/>
```

**Features:**
- Manual refresh button with loading state
- Auto-refresh toggle with countdown
- "Last updated" timestamp display
- Connection status indicator
- Async refresh support

---

### 6. AIProviderSelector

**File:** `AIProviderSelector.tsx` (174 lines)

Select one or multiple AI providers with status indicators and capabilities display.

**Props:**
- `providers`: AIProvider[] (required)
- `selected`: string[] (required)
- `onSelect`: (selectedIds: string[]) => void (required)
- `multiSelect?`: boolean (default: false)
- `showStatus?`: boolean (default: true)
- `placeholder?`: string
- `className?`: string

**Types:**
```tsx
interface AIProvider {
  id: string;
  name: string;
  status?: 'online' | 'offline' | 'busy';
  description?: string;
  capabilities?: string[];
}
```

**Usage:**
```tsx
import { AIProviderSelector } from '@/components/shared';

<AIProviderSelector
  providers={[
    {
      id: 'gemini',
      name: 'Gemini',
      status: 'online',
      description: 'Google Gemini AI',
      capabilities: ['code', 'text', 'vision']
    }
  ]}
  selected={['gemini']}
  onSelect={(ids) => setSelectedAI(ids)}
  multiSelect={true}
/>
```

**Features:**
- Single or multi-select mode
- Status indicators (online/offline/busy)
- Provider descriptions and capabilities
- Dropdown with checkboxes
- Auto-close on outside click

---

### 7. RealTimeEventSubscriber

**File:** `RealTimeEventSubscriber.tsx` (171 lines)

WebSocket connection manager with auto-reconnect and event handling.

**Props:**
- `url?`: string (default: VITE_NCO_WS_URL)
- `onEvent?`: (event: RealTimeEvent) => void
- `onConnect?`: () => void
- `onDisconnect?`: () => void
- `onError?`: (error: Error) => void
- `reconnectInterval?`: number (default: 3000ms)
- `maxReconnectAttempts?`: number (default: 10)
- `showStatus?`: boolean (default: true)
- `children?`: render prop with connection state
- `className?`: string

**Types:**
```tsx
interface RealTimeEvent {
  type: string;
  data: any;
  timestamp: number;
}
```

**Usage:**
```tsx
import { RealTimeEventSubscriber } from '@/components/shared';

// Simple usage with status display
<RealTimeEventSubscriber
  onEvent={(event) => console.log(event)}
  showStatus={true}
/>

// Render prop pattern
<RealTimeEventSubscriber>
  {({ isConnected, lastEvent, error }) => (
    <div>
      {isConnected ? 'Connected' : 'Disconnected'}
      {lastEvent && <div>{lastEvent.type}</div>}
    </div>
  )}
</RealTimeEventSubscriber>
```

**Features:**
- Automatic WebSocket connection
- Auto-reconnect with exponential backoff
- Connection status indicator
- Event parsing and handling
- Render prop or default UI

---

### 8. TaskProgressTracker

**File:** `TaskProgressTracker.tsx` (204 lines)

Display task progress with visual indicators, status, and detailed information.

**Props:**
- `task`: Task (required)
- `showDetails?`: boolean (default: false)
- `showTimestamps?`: boolean (default: false)
- `onTaskClick?`: () => void
- `className?`: string

**Usage:**
```tsx
import { TaskProgressTracker } from '@/components/shared';

<TaskProgressTracker
  task={task}
  showDetails={true}
  showTimestamps={true}
  onTaskClick={() => navigate(`/tasks/${task.id}`)}
/>
```

**Features:**
- Status icon (loading, success, error, etc.)
- Progress bar with percentage
- Task details (AI, duration, workspace)
- Error and result display
- Timestamps (created, updated)
- Clickable card support

---

## Design System

### Color Scheme

All components use the Tailwind CSS color system with dark mode support:

```tsx
// Status Colors
pending: 'yellow-500'
running: 'blue-500'
completed: 'green-500'
failed: 'red-500'
invalid: 'gray-500'

// Connection Colors
online: 'green-500'
offline: 'gray-500'
busy: 'yellow-500'
error: 'red-500'
```

### Typography

- **Titles:** `text-sm font-medium text-muted-foreground`
- **Values:** `text-3xl font-bold text-foreground`
- **Subtitles:** `text-xs text-muted-foreground`
- **Buttons:** `text-sm font-medium`

### Spacing

- **Card padding:** `p-4` to `p-6`
- **Gap between elements:** `gap-2` to `gap-4`
- **Border radius:** `rounded-lg` (8px)

### Transitions

All components use smooth transitions:
```css
transition-colors duration-200
transition-shadow duration-200
transition-all duration-300
```

---

## Usage Patterns

### Basic Import

```tsx
// Import individual components
import { StatusBadge, StatsCard, DataTable } from '@/components/shared';

// Import types
import type { FilterGroup, AIProvider, RealTimeEvent } from '@/components/shared';
```

### Composition Example

```tsx
import {
  RefreshControl,
  FilterBar,
  DataTable,
  StatusBadge,
  StatsCard
} from '@/components/shared';

function Dashboard() {
  return (
    <div>
      {/* Stats Overview */}
      <div className="grid grid-cols-3 gap-4">
        <StatsCard title="Total" value={100} color="blue" />
        <StatsCard title="Active" value={25} color="green" />
        <StatsCard title="Failed" value={5} color="red" />
      </div>

      {/* Filters and Refresh */}
      <div className="flex justify-between">
        <FilterBar filters={filters} />
        <RefreshControl onRefresh={refetch} />
      </div>

      {/* Data Table */}
      <DataTable
        columns={columns}
        data={data}
        onRowClick={handleRowClick}
      />
    </div>
  );
}
```

---

## Testing

All components are:
- **Memoized** with `React.memo` for performance
- **Type-safe** with full TypeScript support
- **Accessible** with proper ARIA attributes (where applicable)
- **Responsive** with mobile-first design
- **Dark mode compatible** using Tailwind dark mode classes

---

## File Statistics

- **Total Files:** 9 (8 components + 1 index)
- **Total Lines:** ~1,345 lines
- **TypeScript:** 100% type coverage
- **Dependencies:** React, Lucide Icons, date-fns
- **Styling:** Tailwind CSS

---

## Contributing

When adding new shared components:

1. Follow the existing patterns (React.memo, TypeScript, Tailwind)
2. Add comprehensive JSDoc comments
3. Export from `index.ts`
4. Update this README with component documentation
5. Keep components generic and reusable

---

## Component Matrix

| Component | Lines | Props | Features |
|-----------|-------|-------|----------|
| StatusBadge | 70 | 4 | Status display with colors |
| FilterBar | 194 | 7 | Search + multi-select filters |
| DataTable | 267 | 10 | Sorting, pagination, custom render |
| StatsCard | 116 | 8 | Icon, trend, action button |
| RefreshControl | 130 | 6 | Manual + auto refresh |
| AIProviderSelector | 174 | 7 | Multi-select with status |
| RealTimeEventSubscriber | 171 | 9 | WebSocket manager |
| TaskProgressTracker | 204 | 5 | Progress display with details |

**Last Updated:** 2025-11-27
**Phase:** 3 - Common Component Library
**Status:** Complete ✓
