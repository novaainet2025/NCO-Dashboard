# Shared Components - Quick Reference

## Import Pattern

```tsx
import { ComponentName } from '@/components/shared';
import type { TypeName } from '@/components/shared';
```

---

## Component Cheat Sheet

### StatusBadge
```tsx
<StatusBadge status="running" size="md" withDot />
```
**Statuses:** pending | running | completed | failed | invalid | online | offline | error | warning

---

### FilterBar
```tsx
<FilterBar
  filters={[{ id: '1', label: 'Status', options: [...], selected: [] }]}
  searchValue={search}
  onSearchChange={setSearch}
  onFilterChange={(groupId, values) => {}}
/>
```

---

### DataTable
```tsx
<DataTable
  columns={[
    { id: 'id', header: 'ID', accessor: 'id' },
    { id: 'name', header: 'Name', accessor: 'name', sortable: true,
      render: (val) => <span>{val}</span> }
  ]}
  data={items}
  pageSize={20}
  onRowClick={(row) => {}}
/>
```

---

### StatsCard
```tsx
<StatsCard
  title="Total"
  value={100}
  icon={<Activity />}
  color="blue"
  trend={{ value: 15, direction: 'up' }}
  action={{ label: 'View', onClick: () => {} }}
/>
```
**Colors:** blue | green | red | yellow | gray | purple

---

### RefreshControl
```tsx
<RefreshControl
  onRefresh={async () => await refetch()}
  autoRefresh={true}
  interval={30}
  lastUpdated={data?.timestamp}
/>
```

---

### AIProviderSelector
```tsx
<AIProviderSelector
  providers={[
    { id: 'gemini', name: 'Gemini', status: 'online' }
  ]}
  selected={['gemini']}
  onSelect={(ids) => setSelected(ids)}
  multiSelect={true}
/>
```

---

### RealTimeEventSubscriber
```tsx
// Simple
<RealTimeEventSubscriber
  onEvent={(event) => console.log(event)}
  showStatus={true}
/>

// Render prop
<RealTimeEventSubscriber>
  {({ isConnected, lastEvent }) => (
    <div>{isConnected ? 'Connected' : 'Disconnected'}</div>
  )}
</RealTimeEventSubscriber>
```

---

### TaskProgressTracker
```tsx
<TaskProgressTracker
  task={task}
  showDetails={true}
  showTimestamps={true}
  onTaskClick={() => navigate(`/tasks/${task.id}`)}
/>
```

---

## Common Patterns

### Dashboard Grid
```tsx
<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
  <StatsCard title="A" value={1} color="blue" />
  <StatsCard title="B" value={2} color="green" />
  <StatsCard title="C" value={3} color="red" />
  <StatsCard title="D" value={4} color="yellow" />
</div>
```

### Filter + Table
```tsx
<div className="space-y-4">
  <FilterBar filters={filters} />
  <DataTable columns={columns} data={data} />
</div>
```

### Real-time Task List
```tsx
<RealTimeEventSubscriber onEvent={refetch}>
  {({ isConnected }) => (
    <div>
      <StatusBadge status={isConnected ? 'online' : 'offline'} />
      <DataTable columns={columns} data={tasks} />
    </div>
  )}
</RealTimeEventSubscriber>
```

---

## Type Definitions

```tsx
// FilterBar
type FilterGroup = {
  id: string;
  label: string;
  options: FilterOption[];
  selected: string[];
}

// DataTable
type DataTableColumn<T> = {
  id: string;
  header: string;
  accessor: keyof T | ((row: T) => any);
  render?: (value: any, row: T, index: number) => React.ReactNode;
}

// AIProviderSelector
type AIProvider = {
  id: string;
  name: string;
  status?: 'online' | 'offline' | 'busy';
  description?: string;
  capabilities?: string[];
}

// RealTimeEventSubscriber
type RealTimeEvent = {
  type: string;
  data: any;
  timestamp: number;
}
```

---

## Styling

All components support `className` prop for custom styling:

```tsx
<StatusBadge status="online" className="ml-2" />
<DataTable columns={columns} data={data} className="shadow-lg" />
```

---

## Performance

All components are optimized with:
- `React.memo` - Prevents unnecessary re-renders
- `useCallback` - Memoizes callbacks
- `useMemo` - Memoizes computed values

---

## Dark Mode

All components automatically support dark mode via Tailwind's `dark:` variants.

---

## Complete API

See `/mnt/d/NCO-Dashboard/src/components/shared/README.md` for full documentation.
