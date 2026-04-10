# WebSocket Client Documentation Index

Complete documentation for the enhanced NCO Dashboard WebSocket client.

---

## Overview

The NCO Dashboard WebSocket client (`src/lib/nco-websocket.ts`) provides robust, production-ready real-time communication with the NCO Gateway server. Enhanced with exponential backoff reconnection, message queuing, heartbeat mechanism, and comprehensive connection state management.

**Key Features:**
- Automatic reconnection with exponential backoff
- Message queuing during disconnection
- Heartbeat/ping-pong for connection health
- Connection state tracking
- Zero breaking changes (100% backward compatible)

---

## Documentation Files

### Quick Start

**[QUICK-REFERENCE.md](./QUICK-REFERENCE.md)**
- Fast lookup guide
- Common patterns
- API reference
- Troubleshooting

**Best for:** Quick lookups, copy-paste examples, API reference

---

### Complete Documentation

**[websocket-improvements-20251202.md](./websocket-improvements-20251202.md)**
- Comprehensive feature documentation
- Configuration options
- Usage examples
- Technical details
- Performance characteristics
- Migration guide

**Best for:** Understanding features, implementation details, optimization

---

### Change History

**[CHANGELOG-websocket.md](./CHANGELOG-websocket.md)**
- Complete change history
- New features and methods
- Backward compatibility notes
- Testing checklist
- Statistics

**Best for:** Understanding what changed, migration planning, code review

---

### Architecture & Diagrams

**[ARCHITECTURE-DIAGRAM.md](./ARCHITECTURE-DIAGRAM.md)**
- Visual diagrams
- System architecture
- State machines
- Flow diagrams
- Performance charts

**Best for:** Visual learners, system design, architecture reviews

---

### Code Examples

**[usage-examples.ts](./usage-examples.ts)**
- 10 complete examples
- React hook integration
- UI components
- Error handling patterns
- Real-world use cases

**Best for:** Learning by example, implementation reference

---

## Quick Navigation

### By Use Case

| I want to... | Read this |
|--------------|-----------|
| Get started quickly | [QUICK-REFERENCE.md](./QUICK-REFERENCE.md) |
| Understand the architecture | [ARCHITECTURE-DIAGRAM.md](./ARCHITECTURE-DIAGRAM.md) |
| See code examples | [usage-examples.ts](./usage-examples.ts) |
| Learn all features | [websocket-improvements-20251202.md](./websocket-improvements-20251202.md) |
| Review changes | [CHANGELOG-websocket.md](./CHANGELOG-websocket.md) |

### By Topic

| Topic | Primary Document | Supporting Docs |
|-------|------------------|-----------------|
| Connection States | [QUICK-REFERENCE.md](./QUICK-REFERENCE.md#connection-states) | [ARCHITECTURE-DIAGRAM.md](./ARCHITECTURE-DIAGRAM.md#connection-state-machine) |
| Reconnection Logic | [websocket-improvements-20251202.md](./websocket-improvements-20251202.md#exponential-backoff-reconnection) | [ARCHITECTURE-DIAGRAM.md](./ARCHITECTURE-DIAGRAM.md#exponential-backoff-timeline) |
| Message Queuing | [websocket-improvements-20251202.md](./websocket-improvements-20251202.md#message-queuing-during-disconnection) | [ARCHITECTURE-DIAGRAM.md](./ARCHITECTURE-DIAGRAM.md#message-queue-data-structure) |
| Heartbeat | [websocket-improvements-20251202.md](./websocket-improvements-20251202.md#heartbeat-ping-pong-mechanism) | [ARCHITECTURE-DIAGRAM.md](./ARCHITECTURE-DIAGRAM.md#heartbeat-mechanism) |
| Configuration | [QUICK-REFERENCE.md](./QUICK-REFERENCE.md#configuration) | [websocket-improvements-20251202.md](./websocket-improvements-20251202.md#configuration-options) |
| React Integration | [usage-examples.ts](./usage-examples.ts) | [QUICK-REFERENCE.md](./QUICK-REFERENCE.md#react-hook) |

---

## Key Concepts

### 1. Connection States

The client tracks precise connection states:

```
disconnected → connecting → connected
                    ↓
                reconnecting ←→ connected
                    ↓
                  failed
```

**Read more:** [Connection State Management](./websocket-improvements-20251202.md#connection-state-management)

### 2. Exponential Backoff

Reconnection delays increase exponentially with random jitter:

- Attempt 1: ~1 second
- Attempt 2: ~2 seconds
- Attempt 3: ~4 seconds
- Attempt 4: ~8 seconds
- Attempt 5+: ~30 seconds (capped)

**Read more:** [Exponential Backoff Reconnection](./websocket-improvements-20251202.md#exponential-backoff-reconnection)

### 3. Message Queuing

Messages sent while disconnected are automatically queued and sent on reconnection.

**Features:**
- FIFO queue (first in, first out)
- Configurable max size (default: 100)
- Automatic flush on reconnection
- Oldest messages dropped when full

**Read more:** [Message Queuing System](./websocket-improvements-20251202.md#message-queuing-during-disconnection)

### 4. Heartbeat Mechanism

Ping-pong mechanism ensures connection health:

- Ping sent every 30 seconds
- Wait 5 seconds for pong
- Timeout triggers reconnection

**Read more:** [Heartbeat/Ping-Pong](./websocket-improvements-20251202.md#heartbeat-ping-pong-mechanism)

---

## Quick Start Examples

### Basic Usage

```typescript
import { ncoWebSocket } from '@/lib/nco-client';

// Connect
ncoWebSocket.connect();

// Subscribe to events
ncoWebSocket.on('connected', () => console.log('Connected!'));
ncoWebSocket.on('reconnecting', () => console.log('Reconnecting...'));

// Subscribe to task
ncoWebSocket.subscribeToTask('task-123', 'gemini');
```

**More examples:** [usage-examples.ts](./usage-examples.ts)

### React Hook

```typescript
function useWebSocketState() {
  const [state, setState] = useState(ncoWebSocket.getConnectionState());

  useEffect(() => {
    const unsub1 = ncoWebSocket.on('connected', () => setState('connected'));
    const unsub2 = ncoWebSocket.on('disconnected', () => setState('disconnected'));
    const unsub3 = ncoWebSocket.on('reconnecting', () => setState('reconnecting'));

    return () => {
      unsub1();
      unsub2();
      unsub3();
    };
  }, []);

  return state;
}
```

**More examples:** [usage-examples.ts](./usage-examples.ts#react-hook-integration)

---

## API Reference

### Methods

| Method | Description | Returns |
|--------|-------------|---------|
| `connect()` | Connect to WebSocket server | `void` |
| `disconnect()` | Disconnect from server | `void` |
| `subscribeToTask(taskId, ai)` | Subscribe to task updates | `void` |
| `unsubscribeFromTask(taskId)` | Unsubscribe from task | `void` |
| `on(eventType, handler)` | Add event listener | `() => void` |
| `off(eventType, handler)` | Remove event listener | `void` |
| `isConnected()` | Check if connected | `boolean` |
| `getConnectionState()` | Get connection state | `ConnectionState` |
| `getQueuedMessageCount()` | Get queued message count | `number` |
| `getReconnectAttempts()` | Get reconnect attempts | `number` |
| `getLastPongTimestamp()` | Get last pong timestamp | `number` |

**Full reference:** [QUICK-REFERENCE.md](./QUICK-REFERENCE.md#methods)

### Events

| Event | Triggered When |
|-------|----------------|
| `connected` | Connection established |
| `disconnected` | Connection closed |
| `reconnecting` | Reconnection started |
| `error` | Error occurred |
| `task_start` | Task started |
| `task_progress` | Task progress update |
| `task_chunk` | Streaming chunk received |
| `task_complete` | Task completed |
| `task_failed` | Task failed |

**Full reference:** [QUICK-REFERENCE.md](./QUICK-REFERENCE.md#event-types)

---

## Configuration

### Default Configuration

```typescript
{
  url: 'ws://localhost:6201',
  reconnectInterval: 1000,        // 1 second
  maxReconnectAttempts: 15,
  heartbeatInterval: 30000,       // 30 seconds
  heartbeatTimeout: 5000,         // 5 seconds
  maxBackoffTime: 30000,          // 30 seconds
  enableMessageQueue: true,
  maxQueueSize: 100,
}
```

**Full reference:** [QUICK-REFERENCE.md](./QUICK-REFERENCE.md#configuration)

---

## Performance

- **Memory:** < 100 KB overhead
- **Network:** < 1 KB/min (heartbeat only)
- **CPU:** Negligible (2 timers)

**Details:** [Performance Characteristics](./websocket-improvements-20251202.md#performance-characteristics)

---

## Testing

### Manual Testing Checklist

- [ ] Connection establishment
- [ ] Reconnection after server restart
- [ ] Message queuing during disconnection
- [ ] Heartbeat timeout detection
- [ ] Exponential backoff behavior
- [ ] Queue flush after reconnection
- [ ] State transitions
- [ ] Error handling

### Automated Tests

E2E tests available at: `tests/e2e/websocket.spec.ts`

**Coverage:**
- Connection establishment
- Message sending and receiving
- Reconnection behavior
- Event streaming
- Error handling

---

## Troubleshooting

### Common Issues

| Problem | Solution |
|---------|----------|
| Not connecting | Check if server is running: `curl http://localhost:6200/health` |
| Messages not sent | Check connection state: `ncoWebSocket.getConnectionState()` |
| Frequent reconnections | Check heartbeat health: `ncoWebSocket.getLastPongTimestamp()` |
| Max retries reached | Check server logs, verify network connectivity |

**Full guide:** [QUICK-REFERENCE.md](./QUICK-REFERENCE.md#troubleshooting)

---

## Migration Guide

### Backward Compatibility

✅ **100% backward compatible** - No breaking changes!

All existing code continues to work without modifications.

### Optional Enhancements

You can optionally add:

1. **Connection state monitoring:**
   ```typescript
   const state = ncoWebSocket.getConnectionState();
   ```

2. **Queue tracking:**
   ```typescript
   const queued = ncoWebSocket.getQueuedMessageCount();
   ```

3. **Health monitoring:**
   ```typescript
   const lastPong = ncoWebSocket.getLastPongTimestamp();
   ```

**Full guide:** [Migration Guide](./websocket-improvements-20251202.md#migration-guide)

---

## Related Files

### Source Code

| File | Description |
|------|-------------|
| `src/lib/nco-websocket.ts` | Main WebSocket client implementation |
| `src/lib/nco-client.ts` | Exports and integration |
| `src/hooks/useNCOTask.ts` | React hook using WebSocket |
| `src/hooks/useNCOAIStatus.ts` | AI/daemon status (replaces removed useDaemonStatus) |

### Tests

| File | Description |
|------|-------------|
| `tests/e2e/websocket.spec.ts` | E2E WebSocket tests |

### Documentation

| File | Description |
|------|-------------|
| `websocket-improvements-20251202.md` | Complete feature documentation |
| `CHANGELOG-websocket.md` | Change history |
| `QUICK-REFERENCE.md` | Quick lookup guide |
| `ARCHITECTURE-DIAGRAM.md` | Visual diagrams |
| `usage-examples.ts` | Code examples |
| `README.md` | This file (index) |

---

## Best Practices

1. **Always disconnect on unmount**
   ```typescript
   useEffect(() => {
     ncoWebSocket.connect();
     return () => ncoWebSocket.disconnect();
   }, []);
   ```

2. **Use event cleanup**
   ```typescript
   const unsubscribe = ncoWebSocket.on('event', handler);
   // Later...
   unsubscribe();
   ```

3. **Monitor connection state in UI**
   ```typescript
   const state = ncoWebSocket.getConnectionState();
   // Show indicator based on state
   ```

4. **Handle reconnection gracefully**
   ```typescript
   ncoWebSocket.on('connected', () => {
     // Resubscribe to tasks
     ncoWebSocket.subscribeToTask(currentTaskId, currentAI);
   });
   ```

**More patterns:** [usage-examples.ts](./usage-examples.ts)

---

## Support

### For Questions

1. Check [QUICK-REFERENCE.md](./QUICK-REFERENCE.md) for quick answers
2. Review [usage-examples.ts](./usage-examples.ts) for code examples
3. Read [websocket-improvements-20251202.md](./websocket-improvements-20251202.md) for detailed explanations

### For Issues

1. Check [QUICK-REFERENCE.md#troubleshooting](./QUICK-REFERENCE.md#troubleshooting)
2. Review error logs
3. Verify server is running
4. Check network connectivity

---

## Version History

| Version | Date | Changes |
|---------|------|---------|
| 2.0.0 | 2025-12-02 | Enhanced WebSocket client with reconnection, queuing, heartbeat |
| 1.0.0 | - | Initial implementation |

---

## License

Part of NCO Dashboard project.

---

**Last Updated:** 2025-12-02
**Maintained by:** NCO Dashboard Team
