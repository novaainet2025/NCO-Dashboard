# NCO Real-time First Rules

**Version:** 1.0.0
**Date:** 2026-01-09
**Priority:** P0 - ABSOLUTE
**Scope:** All NCO AI Providers

---

## 🚨 Core Principle

**NCO is a real-time AI discussion platform.** All interactions use WebSocket streaming by default.

```
Real-time > Streaming > Polling
WebSocket > SSE > REST
Discussion > Parallel > Individual
```

---

## 1. Communication Priority (MANDATORY)

### 1.1 Required Methods

| Priority | Method | Use Case | Status |
|----------|--------|----------|--------|
| 1 | **WebSocket** | Multi-AI discussion, real-time collaboration | ✅ REQUIRED |
| 2 | **SSE** | Single AI streaming responses | ✅ ALLOWED |
| 3 | **Polling** | Legacy compatibility only | ⚠️ DEPRECATED |

### 1.2 Forbidden Patterns

```
❌ FORBIDDEN:
- Using polling mode for new features
- Blocking request-response patterns
- Disabling real-time analysis
- Creating non-streaming workflows
- Buffering entire responses before display
```

### 1.3 Required Patterns

```
✅ REQUIRED:
- WebSocket connection for all multi-AI tasks
- Token-by-token streaming display
- Real-time sentiment and topic analysis
- Live intervention detection
- Turn-based speaking management
```

---

## 2. Default Collaboration Modes

### 2.1 Primary Mode: Real-time Discussion

```bash
# ✅ PRIMARY - Use this by default
/nco-discussion "topic or task"

# Features:
- WebSocket streaming
- Token-by-token output
- Live sentiment analysis
- Real-time topic tracking
- AI intervention detection
```

### 2.2 Deprecated Modes

```bash
# ⚠️ DEPRECATED - Use /nco-discussion instead
/nco-parallel "task"

# Migration:
OLD: /nco-parallel "analyze code"
NEW: /nco-discussion "analyze code"
```

### 2.3 Consensus Mode (Uses Real-time Internally)

```bash
# ✅ ALLOWED - Uses WebSocket internally
/nco-consensus "decision topic"

# Features:
- Real-time voting
- Live agreement tracking
- Instant consensus detection
```

---

## 3. Real-time Features (Always Active)

### 3.1 Required Features

| Feature | Description | Endpoint |
|---------|-------------|----------|
| **Token Streaming** | Token-by-token output | `stream:token` |
| **Sentiment Analysis** | Live emotion tracking | `analysis:sentiment` |
| **Topic Tracking** | Real-time topic detection | `analysis:topics` |
| **Intervention Detection** | AI can intervene anytime | `intervention:triggered` |
| **Turn Management** | Speaking turn control | `turn:granted` |

### 3.2 WebSocket Events (Must Handle)

```typescript
// Required event handlers
ws.on('stream:token', (data) => {
  // Display token immediately
  appendToken(data.token);
});

ws.on('analysis:sentiment', (data) => {
  // Update sentiment display
  updateSentiment(data.sentiment);
});

ws.on('analysis:topics', (data) => {
  // Update topic tags
  updateTopics(data.topics);
});

ws.on('intervention:triggered', (data) => {
  // Show AI intervention
  showIntervention(data.ai, data.reason);
});

ws.on('turn:granted', (data) => {
  // Update speaking indicator
  updateSpeaker(data.ai);
});
```

---

## 4. Architecture Requirements

### 4.1 Frontend Requirements

```typescript
// ✅ REQUIRED: WebSocket connection
const ws = new WebSocket('ws://localhost:6201');

// ✅ REQUIRED: Real-time state updates
const [tokens, setTokens] = useState<string[]>([]);
const [sentiment, setSentiment] = useState<Sentiment>();
const [topics, setTopics] = useState<string[]>([]);

// ✅ REQUIRED: Immediate rendering
useEffect(() => {
  ws.onmessage = (event) => {
    const data = JSON.parse(event.data);
    if (data.type === 'stream:token') {
      setTokens(prev => [...prev, data.token]);
    }
  };
}, []);
```

### 4.2 Backend Requirements

```typescript
// ✅ REQUIRED: WebSocket server
const wss = new WebSocketServer({ port: 6201 });

// ✅ REQUIRED: Token streaming
function* streamResponse(text: string) {
  for (const token of tokenize(text)) {
    yield { type: 'stream:token', token };
    await delay(10); // Simulate streaming
  }
}

// ✅ REQUIRED: Real-time analysis
async function analyzeStream(tokens: string[]) {
  const sentiment = await analyzeSentiment(tokens);
  const topics = await extractTopics(tokens);
  broadcast({ type: 'analysis:sentiment', sentiment });
  broadcast({ type: 'analysis:topics', topics });
}
```

---

## 5. Use Cases

### 5.1 Code Review (Real-time)

```bash
/nco-discussion "Review this code:
src/lib/feature.ts - new authentication logic"

# Real-time flow:
1. AI #1 starts reviewing, streaming comments
2. AI #2 intervenes on security concern
3. Sentiment shows concern, urgency increases
4. Topic shifts to "security vulnerability"
5. AI #3 joins discussion automatically
6. Consensus reached in real-time
```

### 5.2 Bug Analysis (Real-time)

```bash
/nco-discussion "Analyze bug: rate limit error on Gemini API"

# Real-time flow:
1. AI #1 streams initial analysis
2. Topic detected: "rate-limiting"
3. AI #2 intervenes with similar case
4. Sentiment shows confidence increasing
5. Root cause identified collaboratively
6. Solution proposed in real-time
```

### 5.3 Architecture Decision (Real-time Consensus)

```bash
/nco-consensus "Choose state management: Zustand vs Redux"

# Real-time flow:
1. All AIs stream their reasoning
2. Live vote tracking displayed
3. Sentiment analysis shows agreement
4. Consensus threshold reached
5. Decision recorded automatically
```

---

## 6. Migration Guide

### 6.1 Polling to Real-time

```typescript
// ❌ OLD (Polling-based)
async function checkTaskStatus(taskId: string) {
  while (true) {
    const status = await fetch(`/api/tasks/${taskId}`);
    if (status.completed) break;
    await delay(1000); // Polling delay
  }
}

// ✅ NEW (Real-time)
function subscribeToTask(taskId: string) {
  ws.on(`task:${taskId}:progress`, (data) => {
    updateProgress(data.progress);
  });
  ws.on(`task:${taskId}:completed`, (data) => {
    showResult(data.result);
  });
}
```

### 6.2 Parallel to Discussion

```typescript
// ❌ OLD (Parallel mode with polling)
await axios.post('/api/parallel', {
  ais: ['gemini', 'claude-code'],
  prompt: 'Analyze code'
});
// Wait for all to complete, then fetch results
const results = await axios.get('/api/parallel/results');

// ✅ NEW (Discussion mode with streaming)
ws.send(JSON.stringify({
  type: 'discussion:start',
  ais: ['gemini', 'claude-code'],
  topic: 'Analyze code'
}));
// Receive streaming responses in real-time
ws.on('stream:token', handleToken);
ws.on('discussion:complete', handleComplete);
```

---

## 7. Performance Requirements

### 7.1 Latency Targets

| Metric | Target | Maximum |
|--------|--------|---------|
| Token latency | < 50ms | 100ms |
| Sentiment update | < 100ms | 200ms |
| Topic detection | < 200ms | 500ms |
| Intervention trigger | < 100ms | 200ms |
| Turn grant | < 50ms | 100ms |

### 7.2 Throughput Targets

| Metric | Target | Minimum |
|--------|--------|---------|
| Tokens/second | > 100 | 50 |
| Concurrent discussions | > 10 | 5 |
| Active WebSocket connections | > 50 | 20 |

---

## 8. Error Handling

### 8.1 WebSocket Disconnection

```typescript
// ✅ REQUIRED: Auto-reconnect
let reconnectAttempts = 0;
const maxReconnects = 5;

ws.onclose = () => {
  if (reconnectAttempts < maxReconnects) {
    setTimeout(() => {
      reconnectAttempts++;
      ws = new WebSocket(WS_URL);
    }, 1000 * reconnectAttempts);
  }
};
```

### 8.2 Fallback to SSE

```typescript
// ✅ ALLOWED: Fallback to SSE if WebSocket fails
if (!isWebSocketSupported() || reconnectFailed) {
  const eventSource = new EventSource('/api/stream');
  eventSource.onmessage = (event) => {
    handleStreamData(JSON.parse(event.data));
  };
}
```

---

## 9. Testing Requirements

### 9.1 Real-time Tests

```typescript
// ✅ REQUIRED: WebSocket streaming tests
test('should stream tokens in real-time', async () => {
  const tokens: string[] = [];
  ws.on('stream:token', (data) => tokens.push(data.token));

  ws.send({ type: 'discussion:start', topic: 'test' });

  await waitFor(() => tokens.length > 0);
  expect(tokens).toContain('test');
});

// ✅ REQUIRED: Latency tests
test('should stream tokens with < 100ms latency', async () => {
  const startTime = Date.now();
  ws.on('stream:token', (data) => {
    const latency = Date.now() - data.timestamp;
    expect(latency).toBeLessThan(100);
  });
});
```

---

## 10. Monitoring

### 10.1 Required Metrics

```typescript
// ✅ REQUIRED: Real-time metrics
interface RealtimeMetrics {
  activeConnections: number;
  tokensPerSecond: number;
  averageLatency: number;
  sentimentAccuracy: number;
  interventionRate: number;
}

// ✅ REQUIRED: Dashboard
const metrics = useRealtimeMetrics();
return (
  <div>
    <Metric label="Active Discussions" value={metrics.activeConnections} />
    <Metric label="Tokens/sec" value={metrics.tokensPerSecond} />
    <Metric label="Latency" value={`${metrics.averageLatency}ms`} />
  </div>
);
```

---

## 11. Compliance Checklist

```
□ All multi-AI tasks use /nco-discussion (not /nco-parallel)
□ WebSocket connection established before task starts
□ Token-by-token streaming implemented
□ Sentiment analysis displayed in real-time
□ Topic tracking active and visible
□ Intervention detection enabled
□ Turn management implemented
□ Fallback to SSE available
□ Auto-reconnect logic present
□ Latency < 100ms for token streaming
□ No blocking request-response patterns
□ No polling in new features
```

---

## 12. Violations and Penalties

| Violation | Severity | Penalty |
|-----------|----------|---------|
| Using polling for new features | P0 | Immediate rollback + issue logged |
| Disabling real-time analysis | P0 | Feature rejected |
| Blocking request-response | P1 | Refactor required |
| Missing WebSocket fallback | P1 | Fix before merge |
| Latency > 200ms | P2 | Optimization required |

---

## 13. Related Documents

- `.nco-rules/MANDATORY-NCO-MASTER-RULES.md` - Master rules
- `.nco-rules/MANDATORY-AI-COLLABORATION-RULES.md` - Collaboration rules
- `CLAUDE.md` - Claude Code specific rules
- `docs/realtime-architecture.md` - Architecture details

---

## 14. Summary

**NCO is a real-time AI discussion platform. Use WebSocket streaming for all interactions.**

```
✅ DO:
- Use /nco-discussion for all multi-AI tasks
- Stream tokens in real-time
- Enable sentiment and topic analysis
- Handle AI interventions
- Manage speaking turns

❌ DON'T:
- Use polling for new features
- Create blocking patterns
- Disable real-time features
- Buffer entire responses
```

---

**This document is mandatory for all NCO AI providers and developers.**
