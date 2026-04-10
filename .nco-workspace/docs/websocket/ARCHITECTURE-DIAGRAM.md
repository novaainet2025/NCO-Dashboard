# WebSocket Architecture Diagrams

Visual representation of the enhanced WebSocket client architecture.

---

## System Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                          NCO Dashboard                              │
│                                                                     │
│  ┌──────────────────────────────────────────────────────────┐     │
│  │                   React Components                       │     │
│  │  ┌────────────┐  ┌────────────┐  ┌────────────┐         │     │
│  │  │ ChatUI     │  │ TaskList   │  │ StatusBar  │         │     │
│  │  └─────┬──────┘  └─────┬──────┘  └─────┬──────┘         │     │
│  └────────┼───────────────┼───────────────┼────────────────┘     │
│           │               │               │                       │
│           └───────────────┴───────────────┘                       │
│                           │                                       │
│                           ▼                                       │
│  ┌──────────────────────────────────────────────────────────┐     │
│  │              React Hooks Layer                           │     │
│  │  ┌──────────────────┐  ┌──────────────────┐             │     │
│  │  │  useNCOTask      │  │  useNCOAIStatus  │             │     │
│  │  └────────┬─────────┘  └────────┬─────────┘             │     │
│  └───────────┼─────────────────────┼───────────────────────┘     │
│              │                     │                             │
│              └─────────┬───────────┘                             │
│                        │                                         │
│                        ▼                                         │
│  ┌──────────────────────────────────────────────────────────┐     │
│  │              NCOWebSocket Client                         │     │
│  │                                                          │     │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐   │     │
│  │  │ Connection   │  │   Message    │  │  Heartbeat   │   │     │
│  │  │ State Manager│  │    Queue     │  │  Manager     │   │     │
│  │  └──────────────┘  └──────────────┘  └──────────────┘   │     │
│  │                                                          │     │
│  │  ┌──────────────────────────────────────────────────┐   │     │
│  │  │        Exponential Backoff Reconnection          │   │     │
│  │  └──────────────────────────────────────────────────┘   │     │
│  └────────────────────────┬─────────────────────────────────┘     │
│                           │                                       │
└───────────────────────────┼───────────────────────────────────────┘
                            │
                            │ WebSocket (ws://localhost:6201)
                            │
                            ▼
┌─────────────────────────────────────────────────────────────────────┐
│                        NCO Gateway Server                           │
│                                                                     │
│  ┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐  │
│  │ WebSocket Server │  │  Task Manager    │  │  AI Workers      │  │
│  └──────────────────┘  └──────────────────┘  └──────────────────┘  │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Connection State Machine

```
                    ┌─────────────────┐
                    │  DISCONNECTED   │
                    └────────┬────────┘
                             │
                     connect()│
                             │
                             ▼
                    ┌─────────────────┐
                    │   CONNECTING    │
                    └────────┬────────┘
                             │
                      onopen │
                             │
                             ▼
                    ┌─────────────────┐
         ┌─────────►│   CONNECTED     │
         │          └────────┬────────┘
         │                   │
         │            onclose│ (not intentional)
         │                   │
         │                   ▼
         │          ┌─────────────────┐
         │          │  RECONNECTING   │
         │          └────────┬────────┘
         │                   │
         │   successful      │      max attempts
         │   reconnect       │      reached
         └───────────────────┴──────────────────►
                                            │
                                            ▼
                                   ┌─────────────────┐
                                   │     FAILED      │
                                   └─────────────────┘

Legend:
  ─── Normal flow
  ──► Error/failure path
```

---

## Message Flow

### Normal Operation

```
Client                          Server
  │                               │
  │────── connect() ──────────────►│
  │                               │
  │◄───── WebSocket OPEN ─────────│
  │                               │
  │────── subscribe(task) ────────►│
  │                               │
  │◄───── task_start ─────────────│
  │◄───── task_progress ──────────│
  │◄───── task_chunk ─────────────│
  │◄───── task_complete ──────────│
  │                               │
```

### Disconnection with Queuing

```
Client                          Server
  │                               │
  │◄───── Connection Lost ────────│
  │                               │
  │   (Attempting to send)        │
  │   subscribeToTask() ──X       │
  │   ↓ Message Queued            │
  │                               │
  │   subscribeToTask() ──X       │
  │   ↓ Message Queued            │
  │                               │
  │────── Reconnecting... ────────►│
  │◄───── WebSocket OPEN ─────────│
  │                               │
  │────── Flush Queue ────────────►│
  │       [msg1, msg2]            │
  │                               │
  │◄───── Acknowledgment ─────────│
  │                               │
```

---

## Heartbeat Mechanism

```
Time    Client                  Server
  │                               │
  0s    │────── PING ─────────────►│
        │                         │
        │        (wait)           │
        │                         │
  0.1s  │◄────── PONG ────────────│
        │                         │
        │  (heartbeat OK)         │
        │                         │
 30s    │────── PING ─────────────►│
        │                         │
        │        (wait)           │
        │                         │
 30.1s  │◄────── PONG ────────────│
        │                         │
        │  (heartbeat OK)         │
        │                         │
 60s    │────── PING ─────────────►│
        │                         │
        │    (no response)        │
        │                         │
 65s    │  TIMEOUT!               │
        │  ↓ Close connection     │
        │  ↓ Trigger reconnect    │
        │                         │
 66s    │────── Reconnect ────────►│
        │                         │
```

---

## Exponential Backoff Timeline

```
Attempt    Delay         Timeline
   │         │              │
   1      ~1 sec      ─────●─────►
   │                              │
   2      ~2 sec      ─────────●─────────►
   │                                      │
   3      ~4 sec      ─────────────────●─────────────────►
   │                                                      │
   4      ~8 sec      ─────────────────────────────●─────────────────────────────►
   │                                                                              │
   5     ~16 sec      ─────────────────────────────────────────●──────────────────────────────────────────►
   │                                                                                                       │
   6     ~30 sec      ────────────────────────────────────────────────────────●────────────────────────────────────────────────────────►
   │      (capped)                                                                                                                     │
   7     ~30 sec      ────────────────────────────────────────────────────────●────────────────────────────────────────────────────────►
   │      (capped)
   ...

Note: Actual delays include random jitter (0-20%)
```

---

## Message Queue Data Structure

```
┌──────────────────────────────────────────┐
│         Message Queue (FIFO)             │
│                                          │
│  ┌────────┐  ┌────────┐  ┌────────┐     │
│  │  Msg1  │  │  Msg2  │  │  Msg3  │     │
│  │ (sub)  │  │ (sub)  │  │ (ping) │     │
│  └────────┘  └────────┘  └────────┘     │
│      ▲                           ▼      │
│      │                           │      │
│   Enqueue                    Dequeue    │
│   (when disconnected)    (when connected)│
│                                          │
│  Max Size: 100 messages                  │
│  Overflow: Drop oldest                   │
└──────────────────────────────────────────┘
```

---

## Component Interaction Flow

```
┌─────────────┐
│  ChatUI     │
│  Component  │
└──────┬──────┘
       │ submitTask('prompt', 'gemini')
       ▼
┌─────────────────┐
│  useNCOTask     │
│  Hook           │
└──────┬──────────┘
       │ subscribeToTask('task-123', 'gemini')
       ▼
┌──────────────────────────────┐
│  NCOWebSocket Client         │
│  ┌────────────────────────┐  │
│  │ if (connected)         │  │
│  │   → send immediately   │  │
│  │ else                   │  │
│  │   → queue message      │  │
│  └────────────────────────┘  │
└──────┬───────────────────────┘
       │ WebSocket message
       ▼
┌─────────────────┐
│  NCO Gateway    │
│  Server         │
└──────┬──────────┘
       │ Process & Stream
       ▼
┌─────────────────┐
│  AI Worker      │
│  (Gemini)       │
└──────┬──────────┘
       │ Results
       ▼
     (back through WebSocket)
```

---

## Error Handling Flow

```
                    ┌──────────────┐
                    │ Send Message │
                    └──────┬───────┘
                           │
                    ┌──────▼───────┐
                    │ Is Connected?│
                    └──────┬───────┘
                           │
              ┌────────────┴────────────┐
              │                         │
             Yes                       No
              │                         │
              ▼                         ▼
    ┌──────────────────┐    ┌──────────────────┐
    │ Send Immediately │    │ Queue Enabled?   │
    └──────────────────┘    └──────┬───────────┘
                                   │
                          ┌────────┴────────┐
                          │                 │
                         Yes               No
                          │                 │
                          ▼                 ▼
                 ┌──────────────┐    ┌──────────────┐
                 │ Add to Queue │    │ Log Warning  │
                 └──────────────┘    │ Drop Message │
                                     └──────────────┘
```

---

## Reconnection Decision Tree

```
                ┌──────────────────┐
                │ Connection Lost  │
                └────────┬─────────┘
                         │
                  ┌──────▼───────┐
                  │ Intentional? │
                  └──────┬───────┘
                         │
              ┌──────────┴──────────┐
              │                     │
             Yes                   No
              │                     │
              ▼                     ▼
       ┌──────────────┐    ┌──────────────────┐
       │ Stop Here    │    │ Max Attempts     │
       │ (no reconnect)│   │ Reached?         │
       └──────────────┘    └────────┬─────────┘
                                    │
                         ┌──────────┴──────────┐
                         │                     │
                        Yes                   No
                         │                     │
                         ▼                     ▼
                  ┌──────────────┐    ┌──────────────────┐
                  │ Set to FAILED│    │ Calculate Backoff│
                  │ Stop Retrying│    │ (exponential)    │
                  └──────────────┘    └────────┬─────────┘
                                               │
                                               ▼
                                      ┌──────────────────┐
                                      │ Wait (with jitter)│
                                      └────────┬─────────┘
                                               │
                                               ▼
                                      ┌──────────────────┐
                                      │ Attempt Reconnect│
                                      └──────────────────┘
```

---

## Performance Characteristics

### Memory Footprint

```
┌────────────────────────────────────────┐
│     WebSocket Client Memory            │
│                                        │
│  Core Object          ~10 KB           │
│  Event Handlers       ~5 KB            │
│  Message Queue        ~10-50 KB        │
│  (100 msgs @ ~100-500 bytes each)     │
│  Timers & State       ~1 KB            │
│                                        │
│  Total: ~26-66 KB (negligible)         │
└────────────────────────────────────────┘
```

### Network Usage

```
Timeline (per minute)

0s      30s     60s
│       │       │
│       │       │
│       ●       ●       Heartbeat PING  (~50 bytes)
│       ▼       ▼
│       ●       ●       Heartbeat PONG  (~50 bytes)
│
Total: ~200 bytes/min (< 1 KB/min)
```

---

## Legend

```
Symbols Used:
  ─── Flow direction
  ──► Error/alternative path
  │   Connection/relationship
  ▼   Downward flow
  ►   Forward flow
  ●   Event/action point
  X   Blocked/failed
  ┌─┐ Container/boundary
```

---

## File Structure

```
src/lib/
├── nco-websocket.ts              ← Main implementation
│   ├── NCOWebSocket class
│   │   ├── Connection management
│   │   ├── Message queuing
│   │   ├── Heartbeat mechanism
│   │   └── Exponential backoff
│   └── Types & interfaces
│
├── nco-client.ts                 ← Exports & integration
│   └── Re-exports NCOWebSocket
│
tests/e2e/
└── websocket.spec.ts             ← E2E tests

.nco-workspace/docs/websocket/
├── websocket-improvements-20251202.md
├── CHANGELOG-websocket.md
├── QUICK-REFERENCE.md
├── ARCHITECTURE-DIAGRAM.md       ← This file
└── usage-examples.ts
```

---

This architecture provides a robust, production-ready WebSocket client with:

- ✅ Automatic reconnection with smart backoff
- ✅ Message queuing for reliability
- ✅ Connection health monitoring
- ✅ Clean state management
- ✅ Minimal resource overhead
