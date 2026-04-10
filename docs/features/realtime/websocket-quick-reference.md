# WebSocket Quick Reference

Fast reference for WebSocket reconnection improvements.

---

## Quick Start

### 1. Use Status Hook

```typescript
import { useWebSocketStatus } from '@/hooks';

const [status, { connect, disconnect, forceReconnect }] = useWebSocketStatus();

// Status properties
status.isConnected          // boolean
status.isHealthy            // boolean
status.state                // 'connected' | 'connecting' | 'reconnecting' | 'disconnected' | 'failed'
status.statusText           // "Connected", "Reconnecting...", etc.
status.statusColor          // 'green' | 'yellow' | 'red' | 'gray'
status.queuedMessages       // number of queued messages
status.reconnectAttempts    // current reconnect attempt
status.totalReconnects      // lifetime reconnects
```

### 2. Add Status Indicator

```tsx
import { WebSocketStatusIndicator } from '@/components/shared/WebSocketStatusIndicator';

// Compact mode (navbar)
<WebSocketStatusIndicator compact />

// Full mode (dashboard)
<WebSocketStatusIndicator showDetails allowReconnect />
```

### 3. Access WebSocket Directly

```typescript
import { ncoWebSocket } from '@/lib/nco-client';

// Check status
ncoWebSocket.isConnected()           // boolean
ncoWebSocket.isHealthy()             // boolean
ncoWebSocket.getConnectionState()    // ConnectionState
ncoWebSocket.getNetworkStatus()      // 'online' | 'offline'

// Get metrics
const metrics = ncoWebSocket.getConnectionMetrics();
// Returns: { state, isOnline, reconnectAttempts, totalReconnects, ... }

// Manual control
ncoWebSocket.connect()
ncoWebSocket.disconnect()
ncoWebSocket.forceReconnect()        // Reset backoff and reconnect immediately
```

---

## Status Colors

| Color  | Meaning                        | States                         |
|--------|--------------------------------|--------------------------------|
| Green  | Healthy connection             | `connected` + healthy pong     |
| Yellow | Connecting or unstable         | `connecting`, `reconnecting`   |
| Red    | Connection failed              | `failed` (after max attempts)  |
| Gray   | Disconnected or offline        | `disconnected`, network offline|

---

## Connection States

```
disconnected → connecting → connected
                   ↓            ↓
              reconnecting ← (error/timeout)
                   ↓
                failed (after 20 attempts)
```

---

## Reconnection Behavior

| Attempt | Delay (approx) | Backoff Formula                |
|---------|----------------|--------------------------------|
| 1       | 1s             | 1000ms × 2^0                   |
| 2       | 2s             | 1000ms × 2^1                   |
| 3       | 4s             | 1000ms × 2^2                   |
| 4       | 8s             | 1000ms × 2^3                   |
| 5       | 16s            | 1000ms × 2^4                   |
| ...     | ...            | ...                            |
| Max     | 60s            | Capped at 60000ms              |

**Note**: Actual delay includes random jitter (0-20% of backoff time)

---

## Network Events

### Online Detection

```typescript
// When network comes back online:
// 1. Resets reconnect attempts to 0
// 2. Immediately attempts reconnection
// 3. Emits 'connected' event
```

### Offline Detection

```typescript
// When network goes offline:
// 1. Sets state to 'disconnected'
// 2. Pauses reconnection attempts
// 3. Clears pending timers
// 4. Emits 'disconnected' event
```

---

## Message Queue

- **Enabled by default**: Messages sent while disconnected are queued
- **Max size**: 100 messages
- **Behavior**: Oldest messages dropped if queue full
- **Flushed**: Automatically sent when connection restored

```typescript
// Check queue status
const queuedCount = ncoWebSocket.getQueuedMessageCount();
```

---

## Health Check

```typescript
// Connection is healthy if:
// 1. WebSocket is connected (readyState === OPEN)
// 2. Pong received within last 60s (2x heartbeat interval)

if (ncoWebSocket.isHealthy()) {
  console.log('Connection is stable');
} else {
  console.log('Connection may be degraded');
}
```

---

## Common Use Cases

### Show Connection Status in Header

```tsx
import { WebSocketStatusIndicator } from '@/components/shared/WebSocketStatusIndicator';

<header className="flex items-center gap-4">
  <Logo />
  <Nav />
  <WebSocketStatusIndicator compact />
</header>
```

### React to Connection Changes

```tsx
import { useWebSocketStatus } from '@/hooks';
import { useEffect } from 'react';

function MyComponent() {
  const [status] = useWebSocketStatus();

  useEffect(() => {
    if (status.isConnected) {
      console.log('Connected! Fetching data...');
      fetchData();
    }
  }, [status.isConnected]);

  return <div>Status: {status.statusText}</div>;
}
```

### Show Reconnection Progress

```tsx
import { useWebSocketStatus } from '@/hooks';

function ConnectionProgress() {
  const [status] = useWebSocketStatus();

  if (status.state !== 'reconnecting') return null;

  return (
    <div className="alert alert-warning">
      Reconnecting... Attempt {status.reconnectAttempts} of {status.maxReconnectAttempts}
      {status.nextReconnectIn && (
        <span> (next try in {status.nextReconnectIn}s)</span>
      )}
    </div>
  );
}
```

### Manual Reconnect Button

```tsx
import { useWebSocketStatus } from '@/hooks';

function ReconnectButton() {
  const [status, { forceReconnect }] = useWebSocketStatus();

  if (status.isConnected) return null;

  return (
    <button
      onClick={forceReconnect}
      disabled={!status.canReconnect}
      className="btn btn-primary"
    >
      {status.canReconnect ? 'Reconnect' : 'Connecting...'}
    </button>
  );
}
```

### Display Connection Metrics

```tsx
import { useWebSocketStatus, formatConnectionDuration, formatLastActivity } from '@/hooks';

function MetricsDisplay() {
  const [status] = useWebSocketStatus();

  return (
    <dl className="metrics">
      <dt>Status</dt>
      <dd className={`text-${status.statusColor}-600`}>{status.statusText}</dd>

      <dt>Network</dt>
      <dd>{status.networkStatus}</dd>

      {status.isConnected && (
        <>
          <dt>Uptime</dt>
          <dd>{formatConnectionDuration(status.connectionDuration)}</dd>

          <dt>Last Heartbeat</dt>
          <dd>{formatLastActivity(status.lastPong)}</dd>
        </>
      )}

      <dt>Reconnects</dt>
      <dd>{status.totalReconnects} total</dd>

      {status.queuedMessages > 0 && (
        <>
          <dt>Queued Messages</dt>
          <dd>{status.queuedMessages}</dd>
        </>
      )}
    </dl>
  );
}
```

---

## Configuration

### Default WebSocket Config

```typescript
{
  url: 'ws://localhost:6201',
  reconnectInterval: 1000,        // 1 second initial delay
  maxReconnectAttempts: 20,       // Give up after 20 attempts
  heartbeatInterval: 30000,       // Ping every 30 seconds
  heartbeatTimeout: 5000,         // Wait 5s for pong
  maxBackoffTime: 60000,          // Max 60s between attempts
  enableMessageQueue: true,       // Queue messages when offline
  maxQueueSize: 100,              // Max 100 queued messages
}
```

### Hook Options

```typescript
useWebSocketStatus({
  refreshInterval: 1000,  // Update metrics every 1s
  autoConnect: true,      // Auto-connect on mount
});
```

---

## Troubleshooting

### Connection Never Establishes

```bash
# Check if NCO backend is running
curl http://localhost:6200/health

# Check if WebSocket port is accessible
nc -zv localhost 6201

# Check network status in browser
console.log(navigator.onLine)
```

### Excessive Reconnections

```typescript
// Check reconnection stats
const metrics = ncoWebSocket.getConnectionMetrics();
console.log('Total reconnects:', metrics.totalReconnects);
console.log('Current backoff:', metrics.currentBackoff);

// Check connection health
console.log('Is healthy:', ncoWebSocket.isHealthy());
```

### Messages Not Sent

```typescript
// Check message queue
const queuedCount = ncoWebSocket.getQueuedMessageCount();
console.log('Queued messages:', queuedCount);

// Check connection state
console.log('State:', ncoWebSocket.getConnectionState());
console.log('Network:', ncoWebSocket.getNetworkStatus());
```

---

## Key Improvements (v2.0)

1. **Offline Detection**: Auto-detects network offline/online
2. **Increased Resilience**: Max attempts 15 → 20, max backoff 30s → 60s
3. **Health Monitoring**: `isHealthy()` checks heartbeat freshness
4. **Better Metrics**: Track total reconnects, connection duration, etc.
5. **Force Reconnect**: Manual reconnect that resets backoff
6. **UI Components**: Pre-built status indicator and hook
7. **Error Reporting**: Detailed error messages on max attempts

---

## Files Modified/Created

```
Modified:
  src/lib/nco-websocket.ts              # Core WebSocket client
  src/hooks/index.ts                    # Export new hooks

Created:
  src/hooks/useWebSocketStatus.ts       # React status hook
  src/components/shared/WebSocketStatusIndicator.tsx  # UI component
  docs/websocket-reconnection-improvements.md         # Full docs
  docs/websocket-quick-reference.md                   # This file
```

---

## See Also

- Full documentation: `docs/websocket-reconnection-improvements.md`
- NCO Client: `src/lib/nco-client.ts`
- Optimized WebSocket Hook: `src/hooks/useOptimizedWebSocket.ts`
- Real-time Event Subscriber: `src/components/shared/RealTimeEventSubscriber.tsx`
