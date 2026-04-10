# Quick Start: WebSocket Bridge for Learning Dashboard

## What is it?

A React hook that automatically refreshes Learning Dashboard data when NCO tasks complete or fail.

## One-Line Integration

Add this single line to your component:

```tsx
import { useAutoLearningRefresh } from '@/hooks';

export function LearningDashboard() {
  useAutoLearningRefresh(); // ← Add this line

  // Your existing code
  const { overview, patterns } = useLearningDashboard();
  return <div>...</div>;
}
```

That's it! Your dashboard now auto-refreshes on WebSocket events.

## What happens automatically?

| WebSocket Event | What gets refreshed |
|----------------|-------------------|
| `task_complete` | Overview stats, provider stats, trends |
| `task_failed` | Overview stats, provider stats, trends |
| `task_start` | (optional) Real-time task count |

## Advanced Usage

### Show notifications on events

```tsx
import { useLearningWebSocket } from '@/hooks';
import { toast } from 'sonner';

export function LearningDashboard() {
  useLearningWebSocket({
    onTaskComplete: (event) => {
      toast.success(`Task ${event.taskId} completed`);
    },
    onTaskFailed: (event) => {
      toast.error(`Task failed: ${event.error}`);
    },
  });

  return <div>...</div>;
}
```

### Manual refresh button

```tsx
import { useLearningWebSocket } from '@/hooks';

export function LearningDashboard() {
  const { invalidateAll } = useLearningWebSocket();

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

### Disable auto-refresh

```tsx
import { useLearningWebSocket } from '@/hooks';

export function LearningDashboard() {
  const { invalidateAll } = useLearningWebSocket({
    enabled: false, // Disable auto-refresh
  });

  return (
    <button onClick={invalidateAll}>
      Manual Refresh Only
    </button>
  );
}
```

## Configuration Options

```tsx
useLearningWebSocket({
  enabled: true,        // Enable auto-refresh (default: true)
  debounceMs: 500,      // Wait 500ms before refreshing (default: 500)
  debug: false,         // Show console logs (default: false)
  onTaskComplete: fn,   // Custom handler for task completion
  onTaskFailed: fn,     // Custom handler for task failure
  onPatternDetected: fn,// Custom handler for pattern detection
});
```

## API Reference

### Functions returned by the hook:

| Function | Description |
|----------|-------------|
| `invalidateAll()` | Refresh all learning data |
| `invalidateOverview()` | Refresh overview only |
| `invalidatePatterns()` | Refresh patterns only |
| `invalidateProviderStats()` | Refresh provider stats only |
| `invalidateTrend()` | Refresh trend data only |
| `invalidateRules()` | Refresh prevention rules only |

## How it works

```
WebSocket Event → Debounce (500ms) → Invalidate Query Cache → React Re-render
```

1. NCO backend sends WebSocket event (task_complete, task_failed)
2. Hook receives event and waits 500ms (debounce)
3. If no more events, invalidate TanStack Query cache
4. TanStack Query refetches data from API
5. React components re-render with fresh data

## Performance

- **Debouncing**: Multiple events within 500ms = 1 refetch
- **Selective invalidation**: Only affected caches refresh
- **Request deduplication**: TanStack Query prevents duplicate requests
- **Memory safe**: All timers cleaned up on unmount

## Troubleshooting

### Data not refreshing?

1. Check WebSocket connection:
   ```tsx
   import { ncoWebSocket } from '@/lib/nco-websocket';
   console.log(ncoWebSocket.isConnected()); // Should be true
   ```

2. Enable debug mode:
   ```tsx
   useAutoLearningRefresh(500, true); // Shows console logs
   ```

3. Verify NCO backend is running:
   ```bash
   curl http://localhost:6200/health
   # Should return: {"status":"healthy"}
   ```

### Too many refetches?

Increase debounce time:
```tsx
useLearningWebSocket({ debounceMs: 1000 }); // Wait 1 second
```

### Need immediate updates?

Decrease debounce time:
```tsx
useLearningWebSocket({ debounceMs: 200 }); // Wait 200ms
```

## Complete Example

```tsx
import { useAutoLearningRefresh, useLearningDashboard } from '@/hooks';
import { LearningOverview, PatternsList, ProviderStats } from '@/components/learning';
import { toast } from 'sonner';

export function LearningDashboard() {
  // Enable auto-refresh with notification
  useAutoLearningRefresh();

  // Fetch data (auto-refreshes on WebSocket events)
  const { overview, patterns, providerStats, isLoading } = useLearningDashboard('7d');

  if (isLoading) return <div>Loading...</div>;

  return (
    <div className="space-y-6 p-6">
      <h1 className="text-3xl font-bold">Learning Dashboard</h1>

      {/* Components automatically re-render when data updates */}
      <LearningOverview data={overview} />
      <PatternsList patterns={patterns} />
      <ProviderStats data={providerStats} />
    </div>
  );
}
```

## Links

- **Full Documentation:** [learning-websocket-bridge.md](./learning-websocket-bridge.md)
- **Implementation Details:** [WEBSOCKET-BRIDGE-IMPLEMENTATION.md](./WEBSOCKET-BRIDGE-IMPLEMENTATION.md)
- **Hook Source:** [src/hooks/useLearningWebSocket.ts](/mnt/d/NCO-Dashboard/src/hooks/useLearningWebSocket.ts)
- **Examples:** [src/components/learning/LearningWebSocketExample.tsx](/mnt/d/NCO-Dashboard/src/components/learning/LearningWebSocketExample.tsx)
