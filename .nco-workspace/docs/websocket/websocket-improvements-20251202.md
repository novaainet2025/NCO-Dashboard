# WebSocket Connection Handling Improvements

**Date:** 2025-12-02
**File:** `src/lib/nco-websocket.ts`
**Status:** ✅ Completed

## Overview

Enhanced NCO Dashboard WebSocket client with robust connection handling, automatic reconnection, message queuing, and heartbeat mechanism.

---

## Key Improvements

### 1. Connection State Management

**New Type:** `ConnectionState`
```typescript
type ConnectionState =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'failed';
```

**Features:**
- Track precise connection lifecycle states
- State change notifications via events
- Console logging for state transitions
- New `getConnectionState()` method for external monitoring

**Usage:**
```typescript
const state = ncoWebSocket.getConnectionState();
console.log(`Connection state: ${state}`);
```

---

### 2. Exponential Backoff Reconnection

**Algorithm:**
```
reconnectDelay = min(
  baseInterval * 2^(attempts - 1) + jitter,
  maxBackoffTime
)

jitter = random(0, 0.2 * backoffTime)
```

**Configuration:**
```typescript
{
  reconnectInterval: 1000,      // Start with 1 second
  maxReconnectAttempts: 15,     // Try up to 15 times
  maxBackoffTime: 30000,        // Cap at 30 seconds
}
```

**Reconnection Timeline Example:**
- Attempt 1: ~1s delay
- Attempt 2: ~2s delay
- Attempt 3: ~4s delay
- Attempt 4: ~8s delay
- Attempt 5: ~16s delay
- Attempt 6+: ~30s delay (capped)

**Benefits:**
- Reduces server load during outages
- Prevents thundering herd problem
- Random jitter avoids synchronization issues
- Graceful degradation

---

### 3. Message Queuing During Disconnection

**Features:**
- Automatic message queueing when disconnected
- FIFO queue with configurable size limit
- Automatic flush on reconnection
- Oldest messages dropped when queue is full

**Configuration:**
```typescript
{
  enableMessageQueue: true,
  maxQueueSize: 100,
}
```

**Usage:**
```typescript
// Messages sent while disconnected are automatically queued
ncoWebSocket.subscribeToTask('task-123', 'gemini');

// Check queue status
const queuedCount = ncoWebSocket.getQueuedMessageCount();
console.log(`${queuedCount} messages queued`);
```

**Behavior:**
1. Connection drops → messages queued
2. Queue reaches limit → oldest messages dropped
3. Reconnection successful → all queued messages sent in order
4. Queue cleared after flush

---

### 4. Heartbeat/Ping-Pong Mechanism

**Implementation:**
```
Client                    Server
  |------ ping -------->    |
  |                         |
  |<----- pong ----------   |
  |                         |
(every 30s)           (immediate)
```

**Configuration:**
```typescript
{
  heartbeatInterval: 30000,  // Ping every 30 seconds
  heartbeatTimeout: 5000,    // Wait 5 seconds for pong
}
```

**Features:**
- Automatic ping every 30 seconds
- Detects stale connections
- Triggers reconnection if no pong received
- Timestamp tracking for diagnostics

**Usage:**
```typescript
const lastPong = ncoWebSocket.getLastPongTimestamp();
const timeSinceLastPong = Date.now() - lastPong;
console.log(`Last heartbeat: ${timeSinceLastPong}ms ago`);
```

**Benefits:**
- Detects half-open connections
- Prevents silent connection failures
- Keeps NAT/firewall connections alive
- Enables connection health monitoring

---

## New Event Types

### `reconnecting`
Emitted when attempting to reconnect after disconnection.

```typescript
ncoWebSocket.on('reconnecting', (event) => {
  const attempts = ncoWebSocket.getReconnectAttempts();
  console.log(`Reconnecting... (attempt ${attempts})`);
});
```

### `pong`
Emitted when server responds to ping (internal use).

---

## New Public Methods

### `getConnectionState(): ConnectionState`
Returns current connection state.

### `getQueuedMessageCount(): number`
Returns number of queued messages waiting to be sent.

### `getReconnectAttempts(): number`
Returns current reconnection attempt count.

### `getLastPongTimestamp(): number`
Returns timestamp of last received pong (for health monitoring).

---

## Configuration Options

| Option | Default | Description |
|--------|---------|-------------|
| `url` | `ws://localhost:6201` | WebSocket server URL |
| `reconnectInterval` | `1000` ms | Initial reconnection delay |
| `maxReconnectAttempts` | `15` | Maximum reconnection attempts |
| `heartbeatInterval` | `30000` ms | Ping interval (30s) |
| `heartbeatTimeout` | `5000` ms | Pong timeout (5s) |
| `maxBackoffTime` | `30000` ms | Maximum backoff delay (30s) |
| `enableMessageQueue` | `true` | Enable message queuing |
| `maxQueueSize` | `100` | Maximum queued messages |

---

## Usage Examples

### Basic Usage (Default Config)
```typescript
import { ncoWebSocket } from '@/lib/nco-client';

// Connect with defaults
ncoWebSocket.connect();

// Subscribe to events
ncoWebSocket.on('connected', () => {
  console.log('Connected!');
});

ncoWebSocket.on('reconnecting', () => {
  console.log('Reconnecting...');
});
```

### Custom Configuration
```typescript
import { NCOWebSocket } from '@/lib/nco-websocket';

const ws = new NCOWebSocket({
  url: 'ws://custom-server:6201',
  reconnectInterval: 2000,
  maxReconnectAttempts: 10,
  heartbeatInterval: 60000,
  enableMessageQueue: true,
  maxQueueSize: 200,
});

ws.connect();
```

### Connection Monitoring
```typescript
// Monitor connection state
const state = ncoWebSocket.getConnectionState();

switch (state) {
  case 'connected':
    console.log('✅ Connected');
    break;
  case 'reconnecting':
    console.log('🔄 Reconnecting...');
    break;
  case 'failed':
    console.log('❌ Connection failed');
    break;
}

// Check health
const lastPong = ncoWebSocket.getLastPongTimestamp();
const healthy = Date.now() - lastPong < 35000; // 30s + 5s buffer
console.log(`Connection healthy: ${healthy}`);
```

---

## Technical Details

### Connection Lifecycle

```
┌─────────────┐
│ Disconnected│
└──────┬──────┘
       │ connect()
       ▼
┌─────────────┐
│ Connecting  │
└──────┬──────┘
       │ onopen
       ▼
┌─────────────┐
│  Connected  │◄──┐
└──────┬──────┘   │
       │ onclose  │
       ▼          │
┌─────────────┐   │
│Reconnecting │───┘ (exponential backoff)
└──────┬──────┘
       │ max attempts reached
       ▼
┌─────────────┐
│   Failed    │
└─────────────┘
```

### Message Queue Flow

```
Client sends message while disconnected
        │
        ▼
  ┌──────────┐
  │  Queue   │ ◄── New messages queued
  │  [1,2,3] │
  └────┬─────┘
       │ Reconnection successful
       ▼
  ┌──────────┐
  │  Flush   │ ──► Send all queued messages
  └──────────┘
```

### Heartbeat Flow

```
Timer (30s) ──► Send PING ──► Wait for PONG (5s timeout)
                                  │
                    ┌─────────────┴──────────────┐
                    │                            │
                    ▼                            ▼
              PONG received              Timeout (no PONG)
                    │                            │
                    ▼                            ▼
            Reset timer                  Close connection
                                                │
                                                ▼
                                         Trigger reconnect
```

---

## Performance Characteristics

### Memory Usage
- Each queued message: ~100-500 bytes
- Max queue (100 messages): ~10-50 KB
- Total overhead: < 100 KB

### Network Overhead
- Heartbeat: 2 messages every 30s (~0.07 msg/s)
- Bandwidth: < 1 KB/min
- Negligible impact on network usage

### CPU Usage
- Timers: 2 active (heartbeat + timeout)
- Event handlers: Map-based O(1) lookup
- Minimal CPU impact

---

## Error Handling

### Connection Failures
- Automatic exponential backoff retry
- Console logging for debugging
- Error events emitted to listeners

### Message Send Failures
- Automatic queuing if enabled
- Warning logs for dropped messages
- Queue overflow handling

### Heartbeat Failures
- Timeout detection
- Automatic connection reset
- Reconnection triggered

---

## Testing Recommendations

### Unit Tests
```typescript
describe('NCOWebSocket', () => {
  it('should reconnect with exponential backoff', async () => {
    // Test reconnection delays
  });

  it('should queue messages when disconnected', () => {
    // Test message queuing
  });

  it('should flush queue on reconnection', () => {
    // Test queue flush
  });

  it('should detect heartbeat timeout', () => {
    // Test ping-pong mechanism
  });
});
```

### Integration Tests
- Connection establishment
- Reconnection after server restart
- Message delivery after reconnection
- Heartbeat failure detection

---

## Migration Guide

### From Old Implementation

**No breaking changes** - The API is backward compatible.

**Optional Enhancements:**
```typescript
// Monitor connection state (new)
ncoWebSocket.on('reconnecting', (event) => {
  // Show reconnecting UI
});

// Check queue status (new)
const queued = ncoWebSocket.getQueuedMessageCount();

// Monitor connection health (new)
const state = ncoWebSocket.getConnectionState();
```

---

## Future Enhancements

Potential improvements for future iterations:

1. **Configurable Reconnection Strategy**
   - Linear, exponential, or custom backoff
   - Configurable jitter percentage

2. **Message Priority Queue**
   - High-priority messages sent first
   - Critical messages never dropped

3. **Connection Statistics**
   - Uptime tracking
   - Reconnection count
   - Message throughput

4. **Circuit Breaker Pattern**
   - Stop reconnecting after extended failures
   - Manual reconnection trigger

5. **WebSocket Compression**
   - Per-message deflate
   - Reduce bandwidth usage

---

## Related Files

| File | Description |
|------|-------------|
| `src/lib/nco-websocket.ts` | Main WebSocket client implementation |
| `src/hooks/useNCOTask.ts` | React hook using WebSocket |
| `src/hooks/useNCOAIStatus.ts` | AI/daemon status (replaces removed useDaemonStatus) |
| `tests/e2e/websocket.spec.ts` | E2E tests for WebSocket |

---

## References

- [WebSocket API (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/WebSocket)
- [Exponential Backoff Pattern](https://en.wikipedia.org/wiki/Exponential_backoff)
- [WebSocket Heartbeat Pattern](https://www.rfc-editor.org/rfc/rfc6455.html#section-5.5.2)

---

## Summary

The WebSocket improvements provide:

✅ **Robust reconnection** with exponential backoff and jitter
✅ **Connection state tracking** for better UX
✅ **Message queuing** to prevent message loss
✅ **Heartbeat mechanism** for connection health monitoring
✅ **Zero breaking changes** - fully backward compatible
✅ **Production-ready** error handling and logging

The implementation follows industry best practices and is optimized for reliability in production environments with unreliable network connections.
