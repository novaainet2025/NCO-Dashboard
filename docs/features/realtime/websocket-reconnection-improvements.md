# WebSocket Reconnection Improvements

## Overview

Enhanced NCO Dashboard WebSocket client with improved reconnection logic, offline detection, and connection status UI.

**Date:** 2026-01-10
**Version:** 2.0
**Author:** Claude Code

---

## Summary of Changes

### 1. Core WebSocket Client (`src/lib/nco-websocket.ts`)

#### Enhanced Configuration
- **Max reconnect attempts**: Increased from 15 to 20 for better resilience
- **Max backoff time**: Increased from 30s to 60s for handling extended outages

#### New Features

**Offline Detection**
```typescript
// Automatic detection of network online/offline status
private isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
private onlineListener: (() => void) | null = null;
private offlineListener: (() => void) | null = null;
```

- Listens to browser `online` and `offline` events
- Pauses reconnection attempts when network is offline
- Auto-reconnects when network comes back online
- Resets reconnection attempts when coming back online

**Connection Metrics**
```typescript
private connectionStartTime = 0;         // When connection was established
private totalReconnects = 0;             // Total reconnections across lifetime
private lastSuccessfulConnection = 0;    // Timestamp of last successful connection
```

**Health Monitoring**
```typescript
isHealthy(): boolean {
  if (!this.isConnected()) return false;

  // Check if pong was received recently (within 2x heartbeat interval)
  const maxPongAge = this.config.heartbeatInterval * 2;
  const pongAge = Date.now() - this.lastPongTimestamp;

  return pongAge < maxPongAge;
}
```

**Enhanced Reconnection Logic**
```typescript
private attemptReconnect(): void {
  // Don't attempt reconnect if offline
  if (!this.isOnline) {
    this.setConnectionState('disconnected');
    return;
  }

  // Emit error when max attempts reached
  if (this.reconnectAttempts >= this.config.maxReconnectAttempts) {
    this.emit({
      type: 'error',
      error: `Max reconnection attempts (${this.config.maxReconnectAttempts}) reached`,
      timestamp: Date.now(),
    });
    return;
  }

  // Exponential backoff with jitter continues...
}
```

#### New Public Methods

```typescript
// Get comprehensive connection metrics
getConnectionMetrics(): {
  state: ConnectionState;
  isOnline: boolean;
  reconnectAttempts: number;
  totalReconnects: number;
  lastSuccessfulConnection: number;
  connectionDuration: number;
  queuedMessages: number;
  lastPong: number;
  currentBackoff: number;
}

// Check if connection is healthy
isHealthy(): boolean

// Get network status
getNetworkStatus(): 'online' | 'offline'

// Force reconnect (resets backoff)
forceReconnect(): void

// Destroy instance and cleanup
destroy(): void
```

---

### 2. React Hook (`src/hooks/useWebSocketStatus.ts`)

New comprehensive hook for tracking WebSocket status in React components.

#### Features

**Real-time Status Tracking**
```typescript
export interface WebSocketStatus {
  // Connection status
  state: ConnectionState;
  isConnected: boolean;
  isHealthy: boolean;

  // Network status
  isOnline: boolean;
  networkStatus: 'online' | 'offline';

  // Reconnection info
  reconnectAttempts: number;
  totalReconnects: number;
  maxReconnectAttempts: number;
  nextReconnectIn?: number;

  // Performance metrics
  lastSuccessfulConnection: number;
  connectionDuration: number;
  queuedMessages: number;
  lastPong: number;
  currentBackoff: number;

  // UI helpers
  statusText: string;
  statusColor: 'green' | 'yellow' | 'red' | 'gray';
  canReconnect: boolean;
}
```

**Usage Example**
```typescript
import { useWebSocketStatus } from '@/hooks/useWebSocketStatus';

function MyComponent() {
  const [status, { connect, disconnect, forceReconnect }] = useWebSocketStatus({
    refreshInterval: 1000,
    autoConnect: true,
  });

  return (
    <div>
      <span className={`status-${status.statusColor}`}>
        {status.statusText}
      </span>

      {status.state === 'reconnecting' && (
        <span>Attempt {status.reconnectAttempts}/{status.maxReconnectAttempts}</span>
      )}

      {status.queuedMessages > 0 && (
        <span>{status.queuedMessages} messages queued</span>
      )}

      {status.canReconnect && (
        <button onClick={forceReconnect}>Reconnect</button>
      )}
    </div>
  );
}
```

#### Helper Functions

```typescript
// Format connection duration
formatConnectionDuration(ms: number): string
// Example: "5h 23m", "45m 12s", "8s"

// Format last activity time
formatLastActivity(timestamp: number): string
// Example: "5s ago", "3m ago", "2h ago"
```

---

### 3. Status Indicator Component (`src/components/shared/WebSocketStatusIndicator.tsx`)

Pre-built UI component for displaying WebSocket status.

#### Props

```typescript
export interface WebSocketStatusIndicatorProps {
  showDetails?: boolean;      // Show detailed metrics panel
  compact?: boolean;           // Icon-only mode
  allowReconnect?: boolean;    // Show reconnect button
  className?: string;          // Additional CSS classes
}
```

#### Modes

**Compact Mode**
```tsx
<WebSocketStatusIndicator compact />
```
- Shows only status icon
- Click to open metrics panel
- Minimal space usage

**Full Mode**
```tsx
<WebSocketStatusIndicator
  showDetails
  allowReconnect
/>
```
- Shows icon, status text, and metrics
- Reconnection progress indicator
- Queued messages badge
- Manual reconnect button
- Detailed metrics panel

#### Features

**Status Colors**
- Green: Connected and healthy
- Yellow: Connecting/Reconnecting or unhealthy
- Red: Connection failed
- Gray: Disconnected or network offline

**Metrics Panel**
- Current connection status
- Network status
- Connection duration
- Last heartbeat time
- Reconnection statistics
- Queued messages count

**Example Usage**
```tsx
import { WebSocketStatusIndicator } from '@/components/shared/WebSocketStatusIndicator';

// Compact mode (header/navbar)
<WebSocketStatusIndicator compact className="ml-4" />

// Full mode (dashboard)
<WebSocketStatusIndicator
  showDetails
  allowReconnect
  className="border rounded p-4"
/>
```

---

## Architecture Improvements

### 1. Exponential Backoff (Already Implemented)

```
Attempt 1: 1s + jitter (0-200ms)
Attempt 2: 2s + jitter (0-400ms)
Attempt 3: 4s + jitter (0-800ms)
Attempt 4: 8s + jitter (0-1600ms)
...
Max: 60s + jitter (0-12s)
```

**Jitter**: Random 0-20% of backoff time to prevent thundering herd

### 2. Message Queue Preservation

- Messages sent while disconnected are queued
- Max queue size: 100 messages
- Oldest messages dropped if queue is full
- Messages flushed on reconnection

### 3. Offline Detection

**Browser Events**
```typescript
window.addEventListener('online', () => {
  // Network came back online
  // Reset reconnect attempts
  // Attempt immediate reconnection
});

window.addEventListener('offline', () => {
  // Network went offline
  // Pause reconnection attempts
  // Clear pending timers
});
```

**Benefits**
- Saves battery on mobile devices
- Prevents unnecessary reconnection attempts
- Immediate reconnection when network returns

### 4. Heartbeat Mechanism (Already Implemented)

```typescript
// Send ping every 30 seconds
heartbeatInterval: 30000

// Wait 5 seconds for pong
heartbeatTimeout: 5000

// If no pong received, close connection
// Triggers automatic reconnection
```

---

## Connection State Machine

```
         [disconnected]
              │
              ↓
         [connecting]
              │
              ├─ success → [connected]
              │                │
              └─ failure       ├─ heartbeat timeout
                  │            ├─ network error
                  ↓            └─ server disconnect
            [reconnecting]            │
                  │                   ↓
                  ├─────────────────────
                  │
                  ├─ max attempts → [failed]
                  └─ network offline → [disconnected]
```

---

## UI Integration Examples

### 1. Header Status Indicator

```tsx
import { WebSocketStatusIndicator } from '@/components/shared/WebSocketStatusIndicator';

function Header() {
  return (
    <header className="flex items-center justify-between p-4">
      <Logo />
      <Navigation />
      <WebSocketStatusIndicator compact />
    </header>
  );
}
```

### 2. Dashboard Health Panel

```tsx
import { useWebSocketStatus } from '@/hooks/useWebSocketStatus';

function HealthDashboard() {
  const [status] = useWebSocketStatus();

  return (
    <div className="grid grid-cols-3 gap-4">
      <Card>
        <CardTitle>WebSocket</CardTitle>
        <StatusBadge color={status.statusColor}>
          {status.statusText}
        </StatusBadge>
        {status.isConnected && (
          <Metrics>
            <Metric label="Uptime" value={formatConnectionDuration(status.connectionDuration)} />
            <Metric label="Last Ping" value={formatLastActivity(status.lastPong)} />
          </Metrics>
        )}
      </Card>
      {/* Other health cards */}
    </div>
  );
}
```

### 3. Debug Panel

```tsx
import { useWebSocketStatus } from '@/hooks/useWebSocketStatus';

function DebugPanel() {
  const [status, { forceReconnect }] = useWebSocketStatus();

  return (
    <div className="debug-panel">
      <h3>WebSocket Debug</h3>
      <dl>
        <dt>State</dt>
        <dd>{status.state}</dd>

        <dt>Network</dt>
        <dd>{status.networkStatus}</dd>

        <dt>Reconnects</dt>
        <dd>{status.totalReconnects} total, {status.reconnectAttempts} current</dd>

        <dt>Backoff</dt>
        <dd>{(status.currentBackoff / 1000).toFixed(1)}s</dd>

        <dt>Queue</dt>
        <dd>{status.queuedMessages} messages</dd>
      </dl>

      <button onClick={forceReconnect}>Force Reconnect</button>
    </div>
  );
}
```

---

## Testing Scenarios

### 1. Network Interruption

**Scenario**: User loses internet connection

**Expected Behavior**:
1. Browser fires `offline` event
2. WebSocket detects offline status
3. Status changes to "Network Offline"
4. Reconnection attempts pause
5. When network returns, browser fires `online` event
6. WebSocket immediately attempts reconnection
7. Connection restored, queued messages sent

### 2. Server Restart

**Scenario**: NCO backend restarts

**Expected Behavior**:
1. WebSocket connection closes
2. Client detects disconnect
3. Begins exponential backoff reconnection
4. Server comes back online
5. Client successfully reconnects
6. Queued messages flushed

### 3. Extended Outage

**Scenario**: Connection lost for extended period

**Expected Behavior**:
1. Client attempts reconnection with increasing delays
2. Backoff reaches maximum (60s)
3. After 20 attempts, connection marked as "failed"
4. User can manually trigger reconnection
5. Status indicator shows failure state

### 4. Intermittent Connection

**Scenario**: Unstable network with frequent drops

**Expected Behavior**:
1. Connection drops
2. Client reconnects quickly (1-2s backoff)
3. Connection drops again before backoff resets
4. Backoff increases (2-4s)
5. Pattern continues with increasing delays
6. Prevents excessive reconnection attempts

---

## Performance Considerations

### 1. Event Throttling

**Problem**: High-frequency WebSocket events cause excessive re-renders

**Solution**: Use `useOptimizedWebSocket` hook (already implemented)
```typescript
import { useOptimizedWebSocket } from '@/hooks/useOptimizedWebSocket';

const ws = useOptimizedWebSocket(handleEvent, {
  eventTypes: ['task_progress', 'task_chunk'],
  throttleMs: 1000, // Throttle updates to 1/second
});
```

### 2. Status Updates

**Implementation**: Status hook updates every 1 second by default
```typescript
const [status] = useWebSocketStatus({
  refreshInterval: 1000, // Can be adjusted
});
```

**Recommendation**: Use 1000ms for UI, 5000ms for background panels

### 3. Memory Management

**Cleanup**: Always cleanup WebSocket on unmount
```typescript
useEffect(() => {
  ncoWebSocket.connect();

  return () => {
    ncoWebSocket.disconnect();
  };
}, []);
```

---

## Migration Guide

### Existing Code Using WebSocket

**Before:**
```typescript
useEffect(() => {
  const ws = new NCOWebSocket();
  ws.connect();

  ws.on('connected', () => {
    console.log('Connected!');
  });

  return () => ws.disconnect();
}, []);
```

**After:**
```typescript
import { useWebSocketStatus } from '@/hooks/useWebSocketStatus';

const [status, { connect, disconnect }] = useWebSocketStatus({
  autoConnect: true,
});

// React to status changes
useEffect(() => {
  if (status.isConnected) {
    console.log('Connected!');
  }
}, [status.isConnected]);
```

### Adding Status Indicator

**Minimal:**
```tsx
import { WebSocketStatusIndicator } from '@/components/shared/WebSocketStatusIndicator';

<WebSocketStatusIndicator compact />
```

**Full Featured:**
```tsx
<WebSocketStatusIndicator
  showDetails
  allowReconnect
  className="border rounded p-4"
/>
```

---

## Configuration Options

### WebSocket Config

```typescript
new NCOWebSocket({
  url: 'ws://localhost:6201',
  reconnectInterval: 1000,        // Initial delay
  maxReconnectAttempts: 20,       // Max attempts before giving up
  heartbeatInterval: 30000,       // Ping interval (ms)
  heartbeatTimeout: 5000,         // Pong timeout (ms)
  maxBackoffTime: 60000,          // Max exponential backoff
  enableMessageQueue: true,       // Queue messages when offline
  maxQueueSize: 100,              // Max queued messages
});
```

### Hook Options

```typescript
useWebSocketStatus({
  refreshInterval: 1000,  // Status update frequency (ms)
  autoConnect: true,      // Connect on mount
});
```

---

## Troubleshooting

### Connection Never Establishes

**Check:**
1. NCO backend is running: `curl http://localhost:6200/health`
2. WebSocket port is accessible: `nc -zv localhost 6201`
3. Browser console for errors
4. Network status: `navigator.onLine`

### Frequent Reconnections

**Possible Causes:**
1. Server is restarting frequently
2. Network is unstable
3. Heartbeat timeout too aggressive

**Solutions:**
1. Check server logs
2. Increase heartbeat interval
3. Monitor network quality

### Messages Not Sent

**Check:**
1. Queue size: `ncoWebSocket.getQueuedMessageCount()`
2. Connection state: `ncoWebSocket.getConnectionState()`
3. Network status: `ncoWebSocket.getNetworkStatus()`

**Solution:**
- Messages are queued when disconnected
- Will be sent automatically on reconnection
- Check if queue is full (max 100 messages)

---

## Future Enhancements

### Planned

1. **Adaptive Backoff**: Adjust backoff based on historical connection stability
2. **Connection Quality Metrics**: Track latency, jitter, packet loss
3. **Smart Reconnection**: Predict optimal reconnection timing
4. **Connection Pool**: Multiple WebSocket connections for load balancing
5. **Compression**: Enable WebSocket per-message compression
6. **Authentication**: Add token-based authentication for WebSocket

### Under Consideration

1. Service Worker integration for background reconnection
2. Push notification on reconnection after extended outage
3. Persistent connection metrics storage
4. A/B testing different reconnection strategies

---

## References

- WebSocket API: https://developer.mozilla.org/en-US/docs/Web/API/WebSocket
- Exponential Backoff: https://en.wikipedia.org/wiki/Exponential_backoff
- Online/Offline Events: https://developer.mozilla.org/en-US/docs/Web/API/Navigator/onLine

---

## Changelog

### Version 2.0 (2026-01-10)

- Added offline detection and auto-recovery
- Increased max reconnect attempts (15 → 20)
- Increased max backoff time (30s → 60s)
- Added connection health monitoring
- Added comprehensive metrics tracking
- Created `useWebSocketStatus` hook
- Created `WebSocketStatusIndicator` component
- Added force reconnect functionality
- Improved error reporting
- Added connection duration tracking

### Version 1.0 (2025-12-XX)

- Initial implementation with exponential backoff
- Message queuing support
- Heartbeat mechanism
- WebSocket event handlers
