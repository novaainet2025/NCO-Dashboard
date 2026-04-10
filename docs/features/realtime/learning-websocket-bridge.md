# Learning WebSocket Bridge

## Overview

The Learning WebSocket Bridge (`useLearningWebSocket`) connects real-time WebSocket events with TanStack Query cache invalidation. This ensures the Learning Dashboard automatically refreshes when learning-related events occur.

## Architecture

```
┌─────────────────┐      ┌──────────────────┐      ┌──────────────────┐
│ NCO Backend     │      │ WebSocket Bridge │      │ TanStack Query   │
│ (Task Events)   │─────▶│ Hook             │─────▶│ Cache            │
└─────────────────┘      └──────────────────┘      └──────────────────┘
                                  │
                                  │ Debounce
                                  │ (500ms default)
                                  │
                                  ▼
                         ┌──────────────────┐
                         │ React Component  │
                         │ Re-render        │
                         └──────────────────┘
```

## Features

### 1. Automatic Cache Invalidation

The hook listens to WebSocket events and automatically invalidates relevant TanStack Query caches:

| Event | Invalidated Caches |
|-------|-------------------|
| `task_complete` | overview, provider-stats, trend |
| `task_failed` | overview, provider-stats, trend |
| `task_start` | (optional) overview |
| `pattern_detected` | patterns, overview |

### 2. Debouncing

Prevents rapid refetches by debouncing invalidation requests (default: 500ms).

### 3. Custom Event Handlers

Allows custom logic to run when events occur.

### 4. Manual Invalidation

Provides functions to manually trigger cache invalidation.

## Usage

### Basic Usage (Auto-refresh)

```tsx
import { useAutoLearningRefresh } from '@/hooks';

function LearningDashboard() {
  // Automatically refreshes on WebSocket events
  useAutoLearningRefresh();

  return (
    <div>
      <LearningOverview />
      <PatternsList />
      <ProviderStats />
    </div>
  );
}
```

### Advanced Usage with Custom Handlers

```tsx
import { useLearningWebSocket } from '@/hooks';
import { toast } from 'sonner';

function LearningDashboard() {
  const { invalidateAll } = useLearningWebSocket({
    enabled: true,
    debounceMs: 500,
    debug: false,
    onTaskComplete: (event) => {
      console.log('Task completed:', event.taskId);
      toast.success(`Task ${event.taskId} completed`);
    },
    onPatternDetected: (event) => {
      console.log('Pattern detected at:', event.timestamp);
      toast.info('New error pattern detected');
    },
    onTaskFailed: (event) => {
      console.error('Task failed:', event.error);
    },
  });

  return (
    <div>
      <button onClick={invalidateAll}>
        Refresh All Data
      </button>
      <LearningOverview />
    </div>
  );
}
```

### Manual Invalidation

```tsx
import { useLearningWebSocket } from '@/hooks';

function LearningDashboard() {
  const {
    invalidateAll,
    invalidateOverview,
    invalidatePatterns,
    invalidateProviderStats,
    invalidateTrend,
    invalidateRules,
  } = useLearningWebSocket();

  return (
    <div>
      <button onClick={invalidateOverview}>Refresh Overview</button>
      <button onClick={invalidatePatterns}>Refresh Patterns</button>
      <button onClick={invalidateProviderStats}>Refresh Stats</button>
      <button onClick={invalidateAll}>Refresh All</button>
    </div>
  );
}
```

### Disable Auto-refresh

```tsx
import { useLearningWebSocket } from '@/hooks';

function LearningDashboard() {
  const { invalidateAll } = useLearningWebSocket({
    enabled: false, // Disable automatic invalidation
  });

  return (
    <div>
      {/* Manual refresh only */}
      <button onClick={invalidateAll}>Refresh</button>
    </div>
  );
}
```

## Options

### `UseLearningWebSocketOptions`

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `enabled` | `boolean` | `true` | Enable automatic cache invalidation |
| `debounceMs` | `number` | `500` | Debounce time for cache invalidation (ms) |
| `debug` | `boolean` | `false` | Enable verbose logging for debugging |
| `onTaskComplete` | `(event: WebSocketEvent) => void` | `undefined` | Custom handler for task_complete |
| `onPatternDetected` | `(event: WebSocketEvent) => void` | `undefined` | Custom handler for pattern_detected |
| `onTaskFailed` | `(event: WebSocketEvent) => void` | `undefined` | Custom handler for task_failed |

## Return Value

### `UseLearningWebSocketReturn`

| Function | Description |
|----------|-------------|
| `invalidateAll()` | Invalidate all learning-related caches |
| `invalidateOverview()` | Invalidate overview cache only |
| `invalidatePatterns()` | Invalidate patterns cache only |
| `invalidateProviderStats()` | Invalidate provider stats cache only |
| `invalidateTrend()` | Invalidate trend cache only |
| `invalidateRules()` | Invalidate rules cache only |

## Implementation Details

### Event Handlers

The hook registers WebSocket event listeners on mount and cleans them up on unmount:

```typescript
useEffect(() => {
  const unsubscribe1 = ncoWebSocket.on('task_complete', handler1);
  const unsubscribe2 = ncoWebSocket.on('task_failed', handler2);

  return () => {
    unsubscribe1();
    unsubscribe2();
  };
}, [dependencies]);
```

### Debouncing Strategy

Uses a Map to track debounce timers per cache key:

```typescript
const debounceTimers = useRef<Map<string, NodeJS.Timeout>>(new Map());

const debouncedInvalidate = (key: string, fn: () => void) => {
  const existingTimer = debounceTimers.current.get(key);
  if (existingTimer) clearTimeout(existingTimer);

  const timer = setTimeout(fn, debounceMs);
  debounceTimers.current.set(key, timer);
};
```

### Cascade Invalidation

When a task completes, multiple caches are invalidated in sequence:

1. Overview (total tasks, success rate)
2. Provider Stats (per-provider metrics)
3. Trend (time-series data)

This ensures all affected UI components refresh with the latest data.

## Performance Considerations

### Debouncing

The default 500ms debounce prevents excessive refetches when multiple events occur in quick succession. Adjust `debounceMs` based on your needs:

- **High-frequency updates**: 200-300ms
- **Normal usage**: 500ms (default)
- **Low-frequency updates**: 1000ms+

### Selective Invalidation

The hook invalidates only affected caches, not all queries. This minimizes unnecessary network requests.

### Memory Management

All debounce timers are cleared on unmount to prevent memory leaks.

## Debugging

Enable debug mode to see detailed logs:

```tsx
useLearningWebSocket({
  debug: true, // Logs all events and invalidations
});
```

Console output:

```
[Learning WebSocket] Setting up event listeners
[Learning WebSocket] task_complete: { taskId: '123', ai: 'gemini', timestamp: 1640000000000 }
[Learning WebSocket] Invalidating overview
[Learning WebSocket] Invalidating provider stats
[Learning WebSocket] Invalidating trend
```

## Testing

### Unit Tests

Mock the WebSocket client and query client:

```tsx
import { renderHook } from '@testing-library/react';
import { useLearningWebSocket } from '@/hooks';
import { ncoWebSocket } from '@/lib/nco-websocket';
import { useQueryClient } from '@tanstack/react-query';

jest.mock('@/lib/nco-websocket');
jest.mock('@tanstack/react-query');

test('invalidates caches on task_complete', () => {
  const mockInvalidate = jest.fn();
  useQueryClient.mockReturnValue({ invalidateQueries: mockInvalidate });

  const { result } = renderHook(() => useLearningWebSocket());

  // Simulate task_complete event
  const handler = ncoWebSocket.on.mock.calls[0][1];
  handler({ type: 'task_complete', taskId: '123', timestamp: Date.now() });

  expect(mockInvalidate).toHaveBeenCalledWith({ queryKey: ['learning', 'overview'] });
});
```

### Integration Tests

Test with a real WebSocket connection:

```tsx
test('refreshes dashboard on task completion', async () => {
  render(<LearningDashboard />);

  // Wait for initial load
  await screen.findByText('Overview');

  // Trigger task completion via WebSocket
  ncoWebSocket.emit({
    type: 'task_complete',
    taskId: '123',
    timestamp: Date.now(),
  });

  // Verify UI updates
  await waitFor(() => {
    expect(screen.getByText('Updated')).toBeInTheDocument();
  });
});
```

## Future Enhancements

1. **Optimistic Updates**: Update UI immediately before cache invalidation
2. **Smart Debouncing**: Adjust debounce time based on event frequency
3. **Event Batching**: Batch multiple events into a single invalidation
4. **Selective Refetch**: Only refetch visible queries
5. **Pattern Detection Events**: Add support for pattern_detected WebSocket event

## Related Files

- **Hook Implementation**: `/mnt/d/NCO-Dashboard/src/hooks/useLearningWebSocket.ts`
- **WebSocket Client**: `/mnt/d/NCO-Dashboard/src/lib/nco-websocket.ts`
- **Learning Data Hook**: `/mnt/d/NCO-Dashboard/src/hooks/useLearningData.ts`
- **Query Keys**: Defined in `useLearningData.ts` hooks

## References

- [TanStack Query - Query Invalidation](https://tanstack.com/query/latest/docs/react/guides/query-invalidation)
- [WebSocket API](https://developer.mozilla.org/en-US/docs/Web/API/WebSocket)
- [React Hooks - useEffect](https://react.dev/reference/react/useEffect)
