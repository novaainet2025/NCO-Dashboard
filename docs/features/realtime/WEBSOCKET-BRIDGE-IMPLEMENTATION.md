# WebSocket-TanStack Query Bridge Implementation

**Created:** 2026-01-10
**Status:** Complete
**Type:** Feature Implementation

---

## Overview

Implemented a WebSocket bridge that connects NCO real-time events with TanStack Query cache invalidation for the Learning Dashboard. This enables automatic data refresh when learning-related events occur.

## Implementation

### 1. Core Hook: `useLearningWebSocket`

**File:** `/mnt/d/NCO-Dashboard/src/hooks/useLearningWebSocket.ts`

**Features:**
- Listens to WebSocket events: `task_complete`, `task_failed`, `task_start`
- Automatically invalidates relevant TanStack Query caches
- Debouncing (500ms default) to prevent rapid refetches
- Custom event handlers for extensibility
- Manual cache invalidation methods
- Clean teardown on unmount

**API:**
```typescript
interface UseLearningWebSocketOptions {
  enabled?: boolean;           // Default: true
  debounceMs?: number;         // Default: 500
  debug?: boolean;             // Default: false
  onTaskComplete?: (event: WebSocketEvent) => void;
  onPatternDetected?: (event: WebSocketEvent) => void;
  onTaskFailed?: (event: WebSocketEvent) => void;
}

interface UseLearningWebSocketReturn {
  invalidateAll: () => void;
  invalidateOverview: () => void;
  invalidatePatterns: () => void;
  invalidateProviderStats: () => void;
  invalidateTrend: () => void;
  invalidateRules: () => void;
}
```

### 2. Simplified Hook: `useAutoLearningRefresh`

**Purpose:** One-line integration for automatic refresh

**Usage:**
```tsx
function LearningDashboard() {
  useAutoLearningRefresh(); // That's it!
  return <div>...</div>;
}
```

### 3. Event-to-Cache Mapping

| WebSocket Event | Invalidated Query Keys |
|----------------|----------------------|
| `task_complete` | `['learning', 'overview']`<br>`['learning', 'provider-stats']`<br>`['learning', 'provider-summary']`<br>`['learning', 'trend']` |
| `task_failed` | `['learning', 'overview']`<br>`['learning', 'provider-stats']`<br>`['learning', 'provider-summary']`<br>`['learning', 'trend']` |
| `pattern_detected` (future) | `['learning', 'patterns']`<br>`['learning', 'overview']` |

### 4. Export Integration

**File:** `/mnt/d/NCO-Dashboard/src/hooks/index.ts`

Added exports:
```typescript
// Learning System Hooks (Phase 5)
export {
  useLearningOverview,
  useLearningPatterns,
  useProviderStats,
  useErrorTrend,
  usePreventionRules,
  useLearningDashboard,
  useLearningHealth,
  useLearningScheduler,
  useTriggerSchedulerJob,
  useProviderSummary,
  useRuleProposals,
  useActivateRule,
} from './useLearningData';

export {
  useLearningWebSocket,
  useAutoLearningRefresh,
} from './useLearningWebSocket';
```

---

## Usage Examples

### Basic (Recommended)

```tsx
import { useAutoLearningRefresh } from '@/hooks';

export function LearningDashboard() {
  // Enable auto-refresh on WebSocket events
  useAutoLearningRefresh();

  const { overview, patterns } = useLearningDashboard();

  return (
    <div>
      <LearningOverview data={overview} />
      <PatternsList patterns={patterns} />
    </div>
  );
}
```

### Advanced (Custom Handlers)

```tsx
import { useLearningWebSocket } from '@/hooks';
import { toast } from 'sonner';

export function LearningDashboard() {
  const { invalidateAll } = useLearningWebSocket({
    enabled: true,
    debounceMs: 500,
    debug: false,
    onTaskComplete: (event) => {
      toast.success(`Task ${event.taskId} completed`);
    },
    onTaskFailed: (event) => {
      toast.error(`Task ${event.taskId} failed: ${event.error}`);
    },
  });

  return (
    <div>
      <button onClick={invalidateAll}>Refresh All</button>
      <LearningOverview />
    </div>
  );
}
```

### Manual Control

```tsx
import { useLearningWebSocket } from '@/hooks';

export function LearningDashboard() {
  const {
    invalidateOverview,
    invalidatePatterns,
    invalidateProviderStats,
  } = useLearningWebSocket({ enabled: false });

  return (
    <div>
      <button onClick={invalidateOverview}>Refresh Overview</button>
      <button onClick={invalidatePatterns}>Refresh Patterns</button>
      <button onClick={invalidateProviderStats}>Refresh Stats</button>
    </div>
  );
}
```

---

## Architecture

```
┌─────────────────────────┐
│ NCO Backend             │
│ (WebSocket Server)      │
│ ws://localhost:6201     │
└────────────┬────────────┘
             │
             │ task_complete
             │ task_failed
             │ task_start
             ▼
┌─────────────────────────┐
│ ncoWebSocket Client     │
│ (Singleton)             │
└────────────┬────────────┘
             │
             │ .on('task_complete', handler)
             ▼
┌─────────────────────────┐
│ useLearningWebSocket    │
│ (React Hook)            │
│ - Event listeners       │
│ - Debouncing (500ms)    │
│ - Cache invalidation    │
└────────────┬────────────┘
             │
             │ queryClient.invalidateQueries()
             ▼
┌─────────────────────────┐
│ TanStack Query Cache    │
│ - learning/overview     │
│ - learning/patterns     │
│ - learning/provider-*   │
│ - learning/trend        │
└────────────┬────────────┘
             │
             │ Refetch
             ▼
┌─────────────────────────┐
│ React Components        │
│ Re-render with new data │
└─────────────────────────┘
```

---

## Debouncing Strategy

**Problem:** Multiple WebSocket events in quick succession cause excessive refetches.

**Solution:** Debounce cache invalidation per query key.

**Implementation:**
```typescript
const debounceTimers = useRef<Map<string, NodeJS.Timeout>>(new Map());

const debouncedInvalidate = (key: string, fn: () => void) => {
  const existingTimer = debounceTimers.current.get(key);
  if (existingTimer) clearTimeout(existingTimer);

  const timer = setTimeout(fn, debounceMs);
  debounceTimers.current.set(key, timer);
};
```

**Behavior:**
- If 3 `task_complete` events occur within 500ms
- Only 1 cache invalidation happens (after 500ms from the last event)
- Reduces network requests from 3 to 1

---

## Performance Considerations

### Memory Management
- All debounce timers are cleared on unmount
- Event listeners are properly unsubscribed
- No memory leaks

### Network Efficiency
- Selective cache invalidation (not all queries)
- Debouncing prevents rapid refetches
- TanStack Query's built-in request deduplication

### UI Responsiveness
- Non-blocking invalidation
- Stale-while-revalidate pattern
- Smooth transitions with Framer Motion

---

## Testing Checklist

- [x] TypeScript compilation passes
- [x] Hook exports from `@/hooks`
- [x] No ESLint errors
- [ ] Integration test: task_complete → cache invalidation
- [ ] Integration test: task_failed → cache invalidation
- [ ] Unit test: debouncing logic
- [ ] Unit test: event listener cleanup
- [ ] E2E test: WebSocket event → UI update

---

## Files Created

| File | Purpose | Lines |
|------|---------|-------|
| `src/hooks/useLearningWebSocket.ts` | Core hook implementation | 313 |
| `docs/learning-websocket-bridge.md` | Usage documentation | 340 |
| `src/components/learning/LearningWebSocketExample.tsx` | Integration examples | 127 |
| `docs/WEBSOCKET-BRIDGE-IMPLEMENTATION.md` | Implementation summary | (this file) |

**Total:** ~780 lines of code and documentation

---

## Files Modified

| File | Changes |
|------|---------|
| `src/hooks/index.ts` | Added learning hooks exports |

---

## Future Enhancements

### 1. Pattern Detection Event
Currently, `pattern_detected` is prepared but not implemented in WebSocket server.

**Backend changes needed:**
```javascript
// In /opt/neural-cli-orchestrator/src/websocket-server.js
ws.send(JSON.stringify({
  type: 'pattern_detected',
  patternId: 'xxx',
  confidence: 0.95,
  timestamp: Date.now(),
}));
```

### 2. Optimistic Updates
Update UI immediately before refetch for better perceived performance.

```typescript
onTaskComplete: (event) => {
  // Optimistically update cache
  queryClient.setQueryData(['learning', 'overview'], (old) => ({
    ...old,
    totalTasks: old.totalTasks + 1,
  }));

  // Then invalidate for real data
  invalidateOverview();
}
```

### 3. Smart Debouncing
Adjust debounce time based on event frequency:
- High frequency (>5 events/sec) → 1000ms
- Normal (1-5 events/sec) → 500ms
- Low (<1 event/sec) → 200ms

### 4. Event Batching
Batch multiple events into a single invalidation:
```typescript
const eventBatch = [];
// Collect events for 500ms
// Then invalidate once with all affected keys
```

### 5. Selective Refetch
Only refetch queries that are currently visible/active:
```typescript
queryClient.invalidateQueries({
  queryKey: ['learning', 'overview'],
  refetchType: 'active', // Only refetch if component is mounted
});
```

---

## Integration with LearningDashboard

**Current state:** LearningDashboard.tsx uses `useLearningDashboard()` which combines multiple queries.

**Recommended integration:**
```tsx
// At the top of LearningDashboard component
import { useAutoLearningRefresh } from '@/hooks';

export function LearningDashboard() {
  // Enable auto-refresh
  useAutoLearningRefresh();

  // Existing code
  const { overview, patterns, providerStats, trendData, rules } = useLearningDashboard(timeRange);

  return <div>...</div>;
}
```

**One-line change** enables real-time updates for the entire dashboard.

---

## Verification

### TypeScript
```bash
npx tsc -b
# ✅ No errors
```

### Exports
```bash
grep -r "useLearningWebSocket" src/hooks/index.ts
# ✅ Found exports
```

### File Structure
```
src/hooks/
├── useLearningData.ts          (Existing - TanStack Query hooks)
├── useLearningWebSocket.ts     (New - WebSocket bridge)
└── index.ts                     (Modified - Added exports)

docs/
├── learning-websocket-bridge.md              (New - Usage docs)
└── WEBSOCKET-BRIDGE-IMPLEMENTATION.md        (New - Implementation summary)

src/components/learning/
└── LearningWebSocketExample.tsx              (New - Integration examples)
```

---

## Conclusion

The WebSocket-TanStack Query bridge is fully implemented and ready for integration. It provides:

1. **Automatic refresh** on WebSocket events
2. **Debouncing** to prevent excessive refetches
3. **Selective invalidation** for optimal performance
4. **Clean API** with both simple and advanced usage
5. **Comprehensive documentation** with examples
6. **Type-safe** implementation with full TypeScript support

**Next step:** Integrate `useAutoLearningRefresh()` into `LearningDashboard.tsx` for one-line real-time updates.

---

## References

- **WebSocket Client:** `/mnt/d/NCO-Dashboard/src/lib/nco-websocket.ts`
- **Learning Hooks:** `/mnt/d/NCO-Dashboard/src/hooks/useLearningData.ts`
- **TanStack Query Docs:** https://tanstack.com/query/latest/docs/react/guides/query-invalidation
- **WebSocket API:** https://developer.mozilla.org/en-US/docs/Web/API/WebSocket
