# Phase 4: Real-time Discussion WebSocket Hooks

**Date:** 2026-01-09
**Status:** ✅ Complete

**Note (2026-02):** `useDiscussionMetrics` was merged into `useRealtimeDiscussion`; the separate hook file was removed.

## Overview

Implemented WebSocket-based real-time discussion hooks for multi-AI collaboration sessions with streaming message support, sentiment analysis, topic tracking, and session metrics.

---

## Files Created

### 1. Type Definitions

**File:** `/src/types/realtime-discussion.ts`

Core types for real-time discussion functionality:

```typescript
// Session Management
- DiscussionSession
- DiscussionStatus: 'idle' | 'starting' | 'active' | 'paused' | 'completed' | 'failed'
- Participant (AI participant with status and stats)

// Messages
- DiscussionMessage (message with turn/round tracking)
- DiscussionMessageMetadata (sentiment, topics, tokens)
- StreamingMessage (real-time message chunks)

// WebSocket Events
- DiscussionWSEventType (13 event types)
- DiscussionWSEvent, TurnChangeEvent, InterventionEvent

// Analysis & Metrics
- SentimentData (participant sentiments and trends)
- TopicData (topic evolution and convergence)
- PolicyViolation (moderation events)
- SessionMetrics (comprehensive session statistics)

// Configuration
- CreateSessionOptions
- SessionConfig
```

**Type Guards:**
- `isTurnChangeEvent()`
- `isInterventionEvent()`
- `isSentimentData()`
- `isTopicData()`

---

### 2. Main Hook: useRealtimeDiscussion

**File:** `/src/hooks/useRealtimeDiscussion.ts`

**Features:**
- ✅ Auto-reconnection with exponential backoff
- ✅ Message streaming and buffering
- ✅ Session state management
- ✅ Participant tracking
- ✅ Real-time metrics updates
- ✅ Sentiment analysis integration
- ✅ Topic tracking integration

**Hook Signature:**

```typescript
function useRealtimeDiscussion(
  options?: UseRealtimeDiscussionOptions
): UseRealtimeDiscussionReturn

interface UseRealtimeDiscussionOptions {
  sessionId?: string;
  autoConnect?: boolean;
  onMessage?: (message: DiscussionMessage) => void;
  onTurnChange?: (data: TurnChangeEvent) => void;
  onIntervention?: (data: InterventionEvent) => void;
  onSentimentUpdate?: (data: SentimentData) => void;
  onTopicUpdate?: (data: TopicData) => void;
  wsUrl?: string;
  maxReconnectAttempts?: number;
  reconnectInterval?: number;
  maxBackoffTime?: number;
}

interface UseRealtimeDiscussionReturn {
  // Connection state
  isConnected: boolean;
  connectionState: ConnectionState;
  reconnectAttempts: number;

  // Session state
  session: DiscussionSession | null;
  participants: Participant[];
  currentSpeaker: string | null;

  // Messages
  messages: DiscussionMessage[];
  streamingMessage: StreamingMessage | null;

  // Analysis data
  sentimentData: SentimentData | null;
  topicData: TopicData | null;

  // Actions
  createSession: (options: CreateSessionOptions) => Promise<string>;
  joinSession: (sessionId: string) => Promise<void>;
  startDiscussion: () => void;
  endDiscussion: () => void;
  sendMessage: (content: string) => void;

  // Connection management
  connect: () => void;
  disconnect: () => void;
}
```

**WebSocket Event Handling:**

| Event Type | Handler | Description |
|------------|---------|-------------|
| `session_created` | Update session state | New session created |
| `session_started` | Update session state | Discussion started |
| `session_completed` | Update session state | Discussion completed |
| `session_failed` | Update session state | Discussion failed |
| `participant_joined` | Add participant | New AI joined |
| `participant_left` | Remove participant | AI left session |
| `turn_started` | Update speaker | Turn started |
| `turn_completed` | Notify completion | Turn finished |
| `message_chunk` | Buffer streaming | Message chunk received |
| `message_complete` | Add message | Message completed |
| `intervention_required` | Notify intervention | Moderator action needed |
| `sentiment_update` | Update sentiment | Sentiment analysis result |
| `topic_update` | Update topics | Topic tracking result |
| `error` | Log error | Server error |

---

### 3. Metrics Hook: useDiscussionMetrics

**File:** `/src/hooks/useDiscussionMetrics.ts`

**Features:**
- ✅ Real-time metrics streaming
- ✅ History caching with LRU eviction
- ✅ Aggregated statistics calculation
- ✅ Participant engagement tracking
- ✅ Auto-reconnection

**Hook Signature:**

```typescript
function useDiscussionMetrics(
  options: UseDiscussionMetricsOptions
): UseDiscussionMetricsReturn

interface UseDiscussionMetricsOptions {
  sessionId: string;
  autoConnect?: boolean;
  onMetricsUpdate?: (metrics: SessionMetrics) => void;
  wsUrl?: string;
  maxHistorySize?: number;
  aggregationInterval?: number;
}

interface UseDiscussionMetricsReturn {
  // Current state
  metrics: SessionMetrics | null;
  isConnected: boolean;
  lastUpdate: number | null;

  // History
  history: MetricsHistory[];
  aggregatedStats: AggregatedStats | null;

  // Actions
  connect: () => void;
  disconnect: () => void;
  clearHistory: () => void;
}
```

**Aggregated Statistics:**

```typescript
interface AggregatedStats {
  averageMessageCount: number;
  peakMessageRate: number; // messages per second
  averageResponseTime: number; // milliseconds
  participantEngagement: Record<string, number>; // messages per participant
}
```

**Metrics Calculation:**
- Average message count over history window
- Peak message rate (messages/second)
- Average response time across all participants
- Participant engagement (normalized message counts)

---

### 4. Export Updates

**File:** `/src/hooks/index.ts`

Added exports for Phase 4 hooks:

```typescript
// Real-time Discussion Hooks (Phase 4)
export { useRealtimeDiscussion } from './useRealtimeDiscussion';
export type {
  UseRealtimeDiscussionOptions,
  UseRealtimeDiscussionReturn,
  ConnectionState,
} from './useRealtimeDiscussion';

export { useDiscussionMetrics } from './useDiscussionMetrics';
export type {
  UseDiscussionMetricsOptions,
  UseDiscussionMetricsReturn,
  MetricsHistory,
  AggregatedStats,
} from './useDiscussionMetrics';
```

---

## Usage Examples

### Example 1: Basic Discussion Session

```typescript
import { useRealtimeDiscussion } from '@/hooks';

function DiscussionPanel() {
  const {
    session,
    messages,
    streamingMessage,
    participants,
    currentSpeaker,
    isConnected,
    createSession,
    startDiscussion,
    sendMessage,
  } = useRealtimeDiscussion({
    autoConnect: true,
    onMessage: (message) => {
      console.log('New message:', message);
    },
    onTurnChange: (data) => {
      console.log('Turn changed to:', data.currentSpeaker);
    },
  });

  const handleCreateSession = async () => {
    const sessionId = await createSession({
      topic: 'Architecture Design Review',
      participants: ['claude-code', 'gemini', 'cursor-agent'],
      totalRounds: 3,
      enableSentimentAnalysis: true,
      enableTopicTracking: true,
    });

    console.log('Session created:', sessionId);
    startDiscussion();
  };

  return (
    <div>
      <button onClick={handleCreateSession}>
        Start Discussion
      </button>

      {/* Display messages */}
      {messages.map((msg) => (
        <div key={msg.id}>
          <strong>{msg.ai}:</strong> {msg.content}
        </div>
      ))}

      {/* Display streaming message */}
      {streamingMessage && (
        <div className="opacity-70">
          <strong>{streamingMessage.ai}:</strong> {streamingMessage.content}...
        </div>
      )}
    </div>
  );
}
```

### Example 2: Metrics Monitoring

```typescript
import { useDiscussionMetrics } from '@/hooks';

function MetricsPanel({ sessionId }: { sessionId: string }) {
  const {
    metrics,
    aggregatedStats,
    history,
    isConnected,
  } = useDiscussionMetrics({
    sessionId,
    autoConnect: true,
    maxHistorySize: 100,
    aggregationInterval: 5000,
    onMetricsUpdate: (metrics) => {
      console.log('Metrics updated:', metrics);
    },
  });

  if (!metrics) return <div>Loading metrics...</div>;

  return (
    <div>
      <h3>Session Metrics</h3>
      <p>Total Messages: {metrics.totalMessages}</p>
      <p>Total Turns: {metrics.totalTurns}</p>
      <p>Completed Rounds: {metrics.completedRounds}</p>
      <p>Avg Response Time: {metrics.averageResponseTime}ms</p>

      {aggregatedStats && (
        <div>
          <h4>Aggregated Stats</h4>
          <p>Peak Message Rate: {aggregatedStats.peakMessageRate.toFixed(2)} msg/s</p>
          <p>Avg Message Count: {aggregatedStats.averageMessageCount.toFixed(1)}</p>

          <h5>Participant Engagement</h5>
          {Object.entries(aggregatedStats.participantEngagement).map(([ai, count]) => (
            <p key={ai}>{ai}: {count.toFixed(1)} messages</p>
          ))}
        </div>
      )}
    </div>
  );
}
```

### Example 3: Sentiment & Topic Tracking

```typescript
import { useRealtimeDiscussion } from '@/hooks';
import { SentimentData, TopicData } from '@/types/realtime-discussion';

function AnalysisPanel() {
  const {
    sentimentData,
    topicData,
  } = useRealtimeDiscussion({
    autoConnect: true,
    onSentimentUpdate: (data: SentimentData) => {
      console.log('Sentiment trend:', data.trend);
    },
    onTopicUpdate: (data: TopicData) => {
      console.log('Main topics:', data.mainTopics);
      console.log('Convergence:', data.convergence);
    },
  });

  return (
    <div>
      {sentimentData && (
        <div>
          <h3>Overall Sentiment: {sentimentData.overallSentiment}</h3>
          <p>Trend: {sentimentData.trend}</p>

          <h4>Participant Sentiments:</h4>
          {Object.entries(sentimentData.participantSentiments).map(([ai, sentiment]) => (
            <div key={ai}>
              <strong>{ai}:</strong>
              <span> Positive: {sentiment.positive}%</span>
              <span> Negative: {sentiment.negative}%</span>
              <span> Neutral: {sentiment.neutral}%</span>
            </div>
          ))}
        </div>
      )}

      {topicData && (
        <div>
          <h3>Topics</h3>
          <p>Main Topics: {topicData.mainTopics.join(', ')}</p>
          <p>Convergence: {(topicData.convergence * 100).toFixed(1)}%</p>

          <h4>Topic Evolution:</h4>
          {topicData.topicEvolution.map((evolution, idx) => (
            <div key={idx}>
              <strong>Round {evolution.round}:</strong> {evolution.topics.join(', ')}
              <span> (led by {evolution.dominantAI})</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
```

---

## WebSocket Protocol

### Connection URL

```
ws://localhost:6201/discussion
```

### Client → Server Messages

#### Subscribe to Metrics
```json
{
  "type": "subscribe_metrics",
  "sessionId": "session_123"
}
```

#### Create Session
```json
{
  "type": "create_session",
  "topic": "Architecture Design",
  "participants": ["claude-code", "gemini"],
  "totalRounds": 3,
  "enableSentimentAnalysis": true
}
```

#### Join Session
```json
{
  "type": "join_session",
  "sessionId": "session_123"
}
```

#### Start Discussion
```json
{
  "type": "start_discussion",
  "sessionId": "session_123"
}
```

#### Send Message
```json
{
  "type": "send_message",
  "sessionId": "session_123",
  "content": "What do you think about this approach?"
}
```

### Server → Client Messages

#### Session Created
```json
{
  "type": "session_created",
  "sessionId": "session_123",
  "data": {
    "id": "session_123",
    "topic": "Architecture Design",
    "participants": [...],
    "status": "idle",
    "currentSpeaker": null,
    "currentRound": 0,
    "totalRounds": 3,
    "createdAt": 1704800000000
  }
}
```

#### Message Chunk (Streaming)
```json
{
  "type": "message_chunk",
  "sessionId": "session_123",
  "data": {
    "sessionId": "session_123",
    "ai": "claude-code",
    "content": "I think this approach...",
    "complete": false,
    "timestamp": 1704800000000
  }
}
```

#### Sentiment Update
```json
{
  "type": "sentiment_update",
  "sessionId": "session_123",
  "data": {
    "sessionId": "session_123",
    "overallSentiment": "positive",
    "participantSentiments": {
      "claude-code": { "positive": 70, "negative": 10, "neutral": 20 },
      "gemini": { "positive": 60, "negative": 15, "neutral": 25 }
    },
    "trend": "improving",
    "lastUpdated": 1704800000000
  }
}
```

#### Metrics Update
```json
{
  "type": "metrics_update",
  "sessionId": "session_123",
  "metrics": {
    "sessionId": "session_123",
    "totalMessages": 42,
    "totalTurns": 14,
    "completedRounds": 2,
    "averageResponseTime": 3500,
    "participantStats": {
      "claude-code": {
        "messageCount": 21,
        "turnCount": 7,
        "averageTokens": 250,
        "averageResponseTime": 3200
      }
    },
    "lastUpdated": 1704800000000
  }
}
```

---

## Architecture

### Connection Flow

```
┌─────────────────┐
│   React App     │
│  (Dashboard)    │
└────────┬────────┘
         │
         │ useRealtimeDiscussion()
         │ useDiscussionMetrics()
         │
         ▼
┌─────────────────┐
│  WebSocket      │
│  ws://6201      │
│  /discussion    │
└────────┬────────┘
         │
         │ JSON Messages
         │
         ▼
┌─────────────────┐
│  NCO Backend    │
│  Discussion     │
│  Server         │
└─────────────────┘
```

### State Management

```
┌──────────────────────────────────┐
│  useRealtimeDiscussion Hook      │
├──────────────────────────────────┤
│  Connection State                │
│  - connectionState               │
│  - reconnectAttempts             │
│  - isIntentionallyClosed (ref)   │
├──────────────────────────────────┤
│  Session State                   │
│  - session                       │
│  - participants                  │
│  - currentSpeaker                │
├──────────────────────────────────┤
│  Messages                        │
│  - messages[]                    │
│  - streamingMessage              │
├──────────────────────────────────┤
│  Analysis                        │
│  - sentimentData                 │
│  - topicData                     │
└──────────────────────────────────┘
```

---

## Configuration

### Default Values

```typescript
// WebSocket URL
DEFAULT_WS_URL = 'ws://localhost:6201'

// Reconnection
DEFAULT_MAX_RECONNECT = 10
DEFAULT_RECONNECT_INTERVAL = 1000 // ms
DEFAULT_MAX_BACKOFF = 30000 // ms

// Metrics
DEFAULT_MAX_HISTORY = 100
DEFAULT_AGGREGATION_INTERVAL = 5000 // ms
```

---

## Type Safety

✅ All types checked with TypeScript 5.9
✅ No type errors
✅ Type guards for runtime validation
✅ Discriminated unions for event types

**Type Check Result:**
```bash
$ npx tsc --noEmit
✅ No errors found
```

---

## Integration Points

### Existing Systems

1. **NCO WebSocket** (`src/lib/nco-websocket.ts`)
   - Reuses connection infrastructure
   - Extends event types

2. **Chat Types** (`src/types/chat.ts`, `src/types/sse-events.ts`)
   - Compatible with existing message types
   - Extends with discussion-specific fields

3. **AI Provider System** (`src/types/ai-provider.ts`)
   - Uses existing `AIProvider` type
   - Compatible with 9 active providers

### Future Integrations

- **DiscussionChat Component** (Phase 5)
- **Consensus Mode Enhancement** (Phase 6)
- **Real-time Analytics Dashboard** (Phase 7)

---

## Testing

### Manual Testing Checklist

- [ ] WebSocket connection establishment
- [ ] Auto-reconnection on disconnect
- [ ] Session creation
- [ ] Message streaming
- [ ] Turn changes
- [ ] Sentiment updates
- [ ] Topic updates
- [ ] Metrics history
- [ ] Aggregated stats calculation
- [ ] Participant tracking

### E2E Tests (Future)

```typescript
// tests/e2e/realtime-discussion.spec.ts
test('should create discussion session', async () => {
  // Test implementation
});

test('should stream messages', async () => {
  // Test implementation
});

test('should track metrics', async () => {
  // Test implementation
});
```

---

## Performance

### Optimizations

- ✅ Callback refs to prevent unnecessary re-renders
- ✅ LRU cache for metrics history
- ✅ Throttled aggregation (5s intervals)
- ✅ Efficient state updates (immutable patterns)

### Memory Usage

- **Metrics History:** LRU cache with max 100 entries
- **Messages:** Unbounded (consider pagination for long sessions)
- **Reconnection:** Exponential backoff prevents rapid reconnects

---

## Known Limitations

1. **Backend Dependency:** Requires NCO backend with WebSocket support at `/discussion` endpoint
2. **Message Pagination:** No built-in pagination for long message histories
3. **Offline Support:** No persistent storage for offline sessions
4. **Error Recovery:** Manual intervention required for some error states

---

## Future Enhancements

1. **Message Pagination:** Implement virtual scrolling for large message lists
2. **Persistent Storage:** LocalStorage/IndexedDB for session recovery
3. **Advanced Analytics:** ML-based sentiment analysis
4. **Rich Media:** Support for code blocks, images in messages
5. **Moderator Actions:** Implement moderation controls
6. **Session Recording:** Record and replay sessions
7. **Export Functionality:** Export discussions as markdown/JSON

---

## Documentation References

- [NCO WebSocket Client](/src/lib/nco-websocket.ts)
- [AI Provider Types](/src/types/ai-provider.ts)
- [Chat Types](/src/types/chat.ts)
- [SSE Events](/src/types/sse-events.ts)
- [Hooks Index](/src/hooks/index.ts)

---

## Change Log

| Date | Change | Author |
|------|--------|--------|
| 2026-01-09 | Initial implementation | Claude Code |
| 2026-01-09 | Added type definitions | Claude Code |
| 2026-01-09 | Implemented useRealtimeDiscussion | Claude Code |
| 2026-01-09 | Implemented useDiscussionMetrics | Claude Code |
| 2026-01-09 | Updated exports | Claude Code |
| 2026-01-09 | Type check passed | Claude Code |

---

**Status:** ✅ Phase 4 Complete - Ready for UI integration (Phase 5)
