# Shared Hooks Quick Reference

Fast lookup guide for Phase 3 shared hooks.

---

## Import

```typescript
import { usePollingData, useSSEStream, useFilteredData, useTaskStatus, useAIStatus } from '@/hooks/shared';
```

---

## usePollingData

**Signature:**
```typescript
usePollingData<T>(fetchFn: () => Promise<T>, interval: number, options?: {...})
  → { data, loading, error, refetch }
```

**Quick Start:**
```typescript
const { data, loading, error } = usePollingData(
  () => fetch('/api/status').then(r => r.json()),
  5000
);
```

---

## useSSEStream

**Signature:**
```typescript
useSSEStream(url: string, options?: {...})
  → { connected, lastMessage, error, disconnect, reconnect }
```

**Quick Start:**
```typescript
const { connected, lastMessage } = useSSEStream('/api/events', {
  eventType: 'task_updated',
  onMessage: (data) => console.log(data)
});
```

---

## useFilteredData

**Signature:**
```typescript
useFilteredData<T>(data: T[], initialFilters?: [...], options?: {...})
  → { filteredData, setFilter, removeFilter, resetFilters, setSearchTerm, ... }
```

**Quick Start:**
```typescript
const { filteredData, setFilter, setSearchTerm } = useFilteredData(
  tasks,
  [{ key: 'status', value: 'active' }],
  { searchFields: ['name'] }
);
```

---

## useTaskStatus

**Signature:**
```typescript
useTaskStatus(taskId: string, options: { ai, ... })
  → { status, progress, result, error, loading, refetch }
```

**Quick Start:**
```typescript
const { status, progress, result } = useTaskStatus('task-123', {
  ai: 'gemini',
  enableWebSocket: true
});
```

---

## useAIStatus

**Signature:**
```typescript
useAIStatus(options?: {...})
  → { providers, getStatus, isAvailable, healthStatus, loading, error, refetch }
```

**Quick Start:**
```typescript
const { isAvailable, providers } = useAIStatus({ pollInterval: 10000 });

if (isAvailable('gemini')) {
  // Submit task
}
```

---

## Common Patterns

### Polling with Enable Toggle
```typescript
const [enabled, setEnabled] = useState(true);
const { data } = usePollingData(fetchFn, 5000, { enabled });
```

### SSE with Message Handler
```typescript
const { lastMessage } = useSSEStream('/api/events', {
  onMessage: (data) => setMessages(prev => [...prev, data])
});
```

### Filtering with Multiple Predicates
```typescript
const { filteredData, setFilter } = useFilteredData(items, [
  { key: 'status', value: 'active' },
  { key: 'priority', value: 3, predicate: (item, val) => item.priority >= val }
]);
```

### Task Monitoring with Callbacks
```typescript
const { status, progress } = useTaskStatus(taskId, {
  ai: 'gemini',
  onComplete: (result) => toast.success('Done!'),
  onError: (error) => toast.error(error.message)
});
```

### Provider Availability Check
```typescript
const { isAvailable } = useAIStatus();

const handleSubmit = () => {
  if (!isAvailable('gemini')) {
    toast.error('Gemini is offline');
    return;
  }
  submitTask();
};
```

---

## Common Options

### usePollingData Options
- `enabled?: boolean` - Enable/disable polling
- `onError?: (error) => void` - Error callback
- `onSuccess?: (data) => void` - Success callback

### useSSEStream Options
- `onMessage?: (data) => void` - Message callback
- `onError?: (event) => void` - Error callback
- `onOpen?: () => void` - Connection opened
- `reconnect?: boolean` - Auto-reconnect (default: true)
- `eventType?: string` - Filter specific event type

### useFilteredData Options
- `searchFields?: (keyof T)[]` - Fields to search in
- `caseSensitive?: boolean` - Case-sensitive search

### useTaskStatus Options
- `ai: AIProvider` - Required AI provider
- `pollInterval?: number` - Polling interval (default: 1000)
- `enableWebSocket?: boolean` - Use WebSocket (default: true)
- `onStatusChange?: (status) => void` - Status callback
- `onComplete?: (result) => void` - Completion callback
- `onError?: (error) => void` - Error callback

### useAIStatus Options
- `pollInterval?: number` - Polling interval (default: 10000)
- `enabled?: boolean` - Enable polling (default: true)
- `onStatusChange?: (providers) => void` - Status callback

---

## Return Values

### usePollingData
- `data: T | null` - Fetched data
- `loading: boolean` - Loading state
- `error: Error | null` - Error state
- `refetch: () => void` - Manual refetch

### useSSEStream
- `connected: boolean` - Connection state
- `lastMessage: any` - Last received message
- `error: Event | null` - Error event
- `disconnect: () => void` - Close connection
- `reconnect: () => void` - Reconnect

### useFilteredData
- `filteredData: T[]` - Filtered array
- `setFilter: (key, value) => void` - Set filter
- `removeFilter: (key) => void` - Remove filter
- `resetFilters: () => void` - Clear all filters
- `setSearchTerm: (term) => void` - Set search
- `searchTerm: string` - Current search term
- `activeFilters: Map<string, any>` - Active filters

### useTaskStatus
- `status: TaskStatus | null` - Task status
- `progress: number` - Progress (0-100)
- `result: TaskResult | null` - Task result
- `error: Error | null` - Error
- `loading: boolean` - Loading state
- `refetch: () => Promise<void>` - Refetch status

### useAIStatus
- `providers: AIProviderStatus[]` - All providers
- `getStatus: (name) => AIStatus` - Get provider status
- `isAvailable: (name) => boolean` - Check availability
- `healthStatus: string | null` - Overall health
- `loading: boolean` - Loading state
- `error: Error | null` - Error
- `refetch: () => Promise<void>` - Refetch status

---

## Types

### AIProvider
```typescript
type AIProvider = 'gemini' | 'codex' | 'ollama' | 'claude-code' | 'copilot' | 'cursor-agent';
```

### TaskStatus
```typescript
type TaskStatus = 'queued' | 'active' | 'completed' | 'failed' | 'delayed' | 'paused';
```

### AIStatus
```typescript
type AIStatus = 'online' | 'offline' | 'degraded' | 'unknown';
```

### FilterConfig
```typescript
interface FilterConfig<T = any> {
  key: string;
  value: any;
  predicate?: (item: T, value: any) => boolean;
}
```

---

## File Locations

```
/mnt/d/NCO-Dashboard/src/hooks/shared/
├── index.ts                    # Exports
├── usePollingData.ts          # Polling hook
├── useSSEStream.ts            # SSE hook
├── useFilteredData.ts         # Filter hook
├── useTaskStatus.ts           # Task hook
├── useAIStatus.ts             # AI status hook
├── README.md                  # Full docs
├── QUICK-REFERENCE.md         # This file
└── example-usage.tsx          # Examples
```

---

## Performance Tips

1. **Polling Intervals:**
   - Real-time: 1-5s
   - Regular: 5-10s
   - Slow: 30s+

2. **WebSocket First:**
   ```typescript
   useTaskStatus(id, { enableWebSocket: true, pollInterval: 1000 });
   ```

3. **Conditional Polling:**
   ```typescript
   usePollingData(fn, 5000, { enabled: isVisible });
   ```

4. **Memoize Callbacks:**
   ```typescript
   const onMessage = useCallback((data) => { ... }, [deps]);
   useSSEStream(url, { onMessage });
   ```

---

## Debugging

### Check Connection
```typescript
const { connected } = useSSEStream(...);
console.log('SSE connected:', connected);
```

### Monitor Polling
```typescript
const { data, loading } = usePollingData(..., {
  onSuccess: (data) => console.log('Polled:', data),
  onError: (err) => console.error('Poll failed:', err)
});
```

### Validate Filters
```typescript
const { activeFilters } = useFilteredData(...);
console.log('Active filters:', Array.from(activeFilters.entries()));
```

### Track Task Progress
```typescript
const { status, progress } = useTaskStatus(..., {
  onStatusChange: (s) => console.log('Status:', s)
});
```

---

**Last Updated:** 2025-11-27
**Phase:** 3 - Shared Hooks Library
