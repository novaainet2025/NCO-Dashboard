# Shared Hooks Library

Phase 3: Common reusable React hooks for NCO Dashboard

## Location
```
/mnt/d/NCO-Dashboard/src/hooks/shared/
```

## Directory Structure
```
src/hooks/shared/
├── index.ts                  # Central export file
├── usePollingData.ts         # Generic polling hook
├── useSSEStream.ts           # SSE streaming hook
├── useFilteredData.ts        # Data filtering and search hook
├── useTaskStatus.ts          # NCO task status monitoring hook
└── useAIStatus.ts            # AI provider status hook
```

## Hooks Overview

### 1. usePollingData
Generic hook for polling data at regular intervals.

**Purpose:** Fetch data periodically with loading/error states and manual refetch.

**Signature:**
```typescript
function usePollingData<T>(
  fetchFn: () => Promise<T>,
  interval: number,
  options?: {
    enabled?: boolean;
    onError?: (error: Error) => void;
    onSuccess?: (data: any) => void;
  }
): {
  data: T | null;
  loading: boolean;
  error: Error | null;
  refetch: () => void;
}
```

**Usage Example:**
```typescript
import { usePollingData } from '@/hooks/shared';

function DaemonStatusPanel() {
  const { data, loading, error, refetch } = usePollingData(
    async () => fetch('/api/daemons/status').then(r => r.json()),
    5000, // Poll every 5 seconds
    {
      enabled: true,
      onError: (e) => console.error('Poll failed:', e)
    }
  );

  return (
    <div>
      {loading && <p>Loading...</p>}
      {error && <p>Error: {error.message}</p>}
      {data && <pre>{JSON.stringify(data, null, 2)}</pre>}
      <button onClick={refetch}>Refresh Now</button>
    </div>
  );
}
```

---

### 2. useSSEStream
Hook for Server-Sent Events (SSE) real-time streaming.

**Purpose:** Connect to SSE endpoint and receive real-time updates.

**Signature:**
```typescript
function useSSEStream(
  url: string,
  options?: {
    onMessage?: (data: any) => void;
    onError?: (event: Event) => void;
    onOpen?: () => void;
    reconnect?: boolean;
    eventType?: string;
  }
): {
  connected: boolean;
  lastMessage: any;
  error: Event | null;
  disconnect: () => void;
  reconnect: () => void;
}
```

**Usage Example:**
```typescript
import { useSSEStream } from '@/hooks/shared';

function TaskUpdatesPanel() {
  const { connected, lastMessage, disconnect } = useSSEStream(
    '/api/events',
    {
      eventType: 'task_updated',
      onMessage: (data) => {
        console.log('Task update:', data);
      },
      onError: (e) => console.error('SSE error:', e)
    }
  );

  return (
    <div>
      <p>Status: {connected ? 'Connected' : 'Disconnected'}</p>
      {lastMessage && (
        <div>
          <h3>Latest Update:</h3>
          <pre>{JSON.stringify(lastMessage, null, 2)}</pre>
        </div>
      )}
      <button onClick={disconnect}>Disconnect</button>
    </div>
  );
}
```

---

### 3. useFilteredData
Generic hook for filtering and searching array data.

**Purpose:** Apply multiple filters and text search to array data.

**Signature:**
```typescript
function useFilteredData<T>(
  data: T[],
  initialFilters?: FilterConfig<T>[],
  options?: {
    searchFields?: (keyof T)[];
    caseSensitive?: boolean;
  }
): {
  filteredData: T[];
  setFilter: (key: string, value: any) => void;
  removeFilter: (key: string) => void;
  resetFilters: () => void;
  setSearchTerm: (term: string) => void;
  searchTerm: string;
  activeFilters: Map<string, any>;
}
```

**Usage Example:**
```typescript
import { useFilteredData } from '@/hooks/shared';

interface Task {
  id: string;
  name: string;
  status: 'pending' | 'active' | 'completed';
  priority: number;
}

function TaskList({ tasks }: { tasks: Task[] }) {
  const {
    filteredData,
    setFilter,
    setSearchTerm,
    resetFilters
  } = useFilteredData(
    tasks,
    [{ key: 'status', value: 'active' }], // Initial filter
    { searchFields: ['name'] } // Search in name field
  );

  return (
    <div>
      <input
        type="text"
        placeholder="Search tasks..."
        onChange={(e) => setSearchTerm(e.target.value)}
      />

      <select onChange={(e) => setFilter('status', e.target.value)}>
        <option value="">All</option>
        <option value="active">Active</option>
        <option value="completed">Completed</option>
      </select>

      <button onClick={resetFilters}>Reset Filters</button>

      <ul>
        {filteredData.map(task => (
          <li key={task.id}>{task.name} - {task.status}</li>
        ))}
      </ul>
    </div>
  );
}
```

---

### 4. useTaskStatus
Hook for monitoring NCO task status and progress.

**Purpose:** Track task execution with real-time updates via WebSocket or polling.

**Signature:**
```typescript
function useTaskStatus(
  taskId: string,
  options: {
    ai: AIProvider;
    pollInterval?: number;
    enableWebSocket?: boolean;
    onStatusChange?: (status: TaskStatus) => void;
    onComplete?: (result: TaskResult) => void;
    onError?: (error: Error) => void;
  }
): {
  status: TaskStatus | null;
  progress: number;
  result: TaskResult | null;
  error: Error | null;
  loading: boolean;
  refetch: () => Promise<TaskResult | void>;
}
```

**Usage Example:**
```typescript
import { useTaskStatus } from '@/hooks/shared';

function TaskMonitor({ taskId }: { taskId: string }) {
  const { status, progress, result, error, loading } = useTaskStatus(
    taskId,
    {
      ai: 'gemini',
      enableWebSocket: true,
      onComplete: (result) => {
        console.log('Task completed:', result);
      }
    }
  );

  return (
    <div>
      {loading && <p>Initializing...</p>}
      {status && <p>Status: {status}</p>}
      <progress value={progress} max={100}>{progress}%</progress>
      {error && <p>Error: {error.message}</p>}
      {result?.response && (
        <div>
          <h3>Result:</h3>
          <pre>{result.response}</pre>
        </div>
      )}
    </div>
  );
}
```

---

### 5. useAIStatus
Hook for monitoring AI provider availability.

**Purpose:** Check health status of all AI providers.

**Signature:**
```typescript
function useAIStatus(
  options?: {
    pollInterval?: number;
    enabled?: boolean;
    onStatusChange?: (providers: AIProviderStatus[]) => void;
  }
): {
  providers: AIProviderStatus[];
  getStatus: (name: AIProvider) => AIStatus;
  isAvailable: (name: AIProvider) => boolean;
  healthStatus: 'healthy' | 'degraded' | 'unhealthy' | null;
  loading: boolean;
  error: Error | null;
  refetch: () => Promise<void>;
}
```

**Usage Example:**
```typescript
import { useAIStatus } from '@/hooks/shared';

function AIProviderStatus() {
  const { providers, isAvailable, getStatus, healthStatus } = useAIStatus({
    pollInterval: 10000, // Poll every 10 seconds
    onStatusChange: (providers) => {
      console.log('Provider status updated:', providers);
    }
  });

  return (
    <div>
      <h2>System Health: {healthStatus}</h2>
      <ul>
        {providers.map(provider => (
          <li key={provider.name}>
            {provider.name}: {provider.status}
            {provider.queueSize !== undefined && ` (Queue: ${provider.queueSize})`}
          </li>
        ))}
      </ul>

      {isAvailable('gemini') && (
        <button>Send Task to Gemini</button>
      )}
    </div>
  );
}
```

---

## Import Patterns

### Named Imports
```typescript
import { usePollingData, useFilteredData } from '@/hooks/shared';
```

### Direct Import
```typescript
import { useTaskStatus } from '@/hooks/shared/useTaskStatus';
```

### Type Imports
```typescript
import type { UsePollingDataReturn, AIStatus } from '@/hooks/shared';
```

---

## Best Practices

1. **Always clean up:** Hooks automatically handle cleanup, but ensure components using them are properly unmounted.

2. **Use appropriate polling intervals:**
   - Real-time data: 1-5 seconds
   - Regular updates: 5-10 seconds
   - Slow-changing data: 30+ seconds

3. **Prefer WebSocket over polling:** Use `useSSEStream` or WebSocket-enabled hooks for real-time updates when available.

4. **Handle errors gracefully:** Always provide `onError` callbacks for user feedback.

5. **Optimize filters:** For large datasets, consider debouncing search input:
   ```typescript
   const debouncedSearch = useMemo(
     () => debounce((term: string) => setSearchTerm(term), 300),
     []
   );
   ```

---

## Testing

All hooks support standard React Testing Library patterns:

```typescript
import { renderHook, waitFor } from '@testing-library/react';
import { usePollingData } from '@/hooks/shared';

test('usePollingData fetches data', async () => {
  const mockFetch = jest.fn().mockResolvedValue({ data: 'test' });

  const { result } = renderHook(() =>
    usePollingData(mockFetch, 1000, { enabled: true })
  );

  await waitFor(() => {
    expect(result.current.data).toEqual({ data: 'test' });
  });
});
```

---

## Dependencies

These hooks rely on:
- `@/lib/nco-client` - NCO API client
- `@/lib/nco-websocket` - WebSocket client
- `@/types/sse` - SSE type definitions
- React 18+ hooks (useState, useEffect, useCallback, useMemo)

---

## Migration Guide

If you have existing polling or filtering logic:

### Before (Custom Implementation)
```typescript
const [data, setData] = useState(null);
const [loading, setLoading] = useState(true);

useEffect(() => {
  const fetchData = async () => {
    const result = await api.get('/data');
    setData(result);
    setLoading(false);
  };

  fetchData();
  const interval = setInterval(fetchData, 5000);
  return () => clearInterval(interval);
}, []);
```

### After (Using Hook)
```typescript
const { data, loading } = usePollingData(
  () => api.get('/data'),
  5000
);
```

---

## Contributing

When adding new shared hooks:

1. Create file in `/src/hooks/shared/[hookName].ts`
2. Add comprehensive JSDoc comments
3. Export from `index.ts`
4. Add usage examples to this README
5. Ensure TypeScript types are properly exported
6. Follow existing naming conventions

---

## Version History

- **Phase 3 (2025-11-27):** Initial implementation
  - usePollingData
  - useSSEStream
  - useFilteredData
  - useTaskStatus
  - useAIStatus
