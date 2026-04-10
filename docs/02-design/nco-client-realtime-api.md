# NCO Client Real-time API Reference

**Last Updated:** 2026-01-09

The NCO Client has been updated to prioritize real-time WebSocket communication over legacy polling methods. This provides faster, more efficient streaming of AI responses.

## Configuration

```typescript
import { ncoClient } from '@/lib/nco-client';

// Default configuration (real-time first)
// realtimeFirst: true
// autoConnect: true
```

## Real-time Session API

### Creating a Session

```typescript
const session = await ncoClient.createNCORealtimeSession({
  mode: 'discussion',
  providers: ['claude-code', 'gemini'],
  prompt: 'Review this architecture design',
  workspace: 'NCO-Dashboard',
  sessionName: 'Architecture Review',
  maxRounds: 3,
  metadata: {
    workspaceId: 'my-workspace',
    source: 'Dashboard Chat',
  },
});

// Session response:
// {
//   id: string;
//   sessionId: string;
//   mode: 'discussion' | 'consensus' | 'parallel';
//   providers: AIProvider[];
//   status: 'active' | 'completed' | 'failed';
//   createdAt: number;
//   wsUrl: string;
// }
```

### Connecting to WebSocket

WebSocket connection is automatic when `autoConnect: true` (default). To manually connect:

```typescript
await ncoClient.connectWebSocket(sessionId);
```

### Joining an Existing Session

```typescript
await ncoClient.joinSession(sessionId);
```

## Event Handlers

### Stream Tokens (Real-time Streaming)

Listen for streaming tokens as they arrive from AI providers:

```typescript
const unsubscribe = ncoClient.onStreamToken((token, provider) => {
  console.log(`${provider}: ${token}`);
  // Update UI with streaming text
});

// Cleanup
unsubscribe();
```

### Human Intervention

Listen for requests that require human input:

```typescript
const unsubscribe = ncoClient.onIntervention((data) => {
  console.log(`${data.provider} needs input: ${data.question}`);

  if (data.options) {
    console.log('Options:', data.options);
  }

  // Handle user input and respond
  ncoClient.sendMessage(userResponse);
});

// Cleanup
unsubscribe();
```

### Analysis Results

Listen for synthesis/consensus results from multi-AI discussions:

```typescript
const unsubscribe = ncoClient.onAnalysis((data) => {
  console.log(`Analysis type: ${data.type}`);
  console.log(`Participants: ${data.participants.join(', ')}`);
  console.log(`Result: ${data.content}`);
});

// Cleanup
unsubscribe();
```

## Sending Messages

```typescript
// Send a message to the active session
ncoClient.sendMessage('Please provide more details about the security implications.');
```

## Disconnecting

```typescript
// Disconnect from current session
ncoClient.disconnectSession();
```

## Convenience Method: Start Discussion

The `startRealtimeDiscussion()` method creates a session and returns all event handlers:

```typescript
const discussion = await ncoClient.startRealtimeDiscussion({
  mode: 'discussion',
  providers: ['claude-code', 'gemini', 'aider'],
  prompt: 'Review this code for security vulnerabilities',
  workspace: 'NCO-Dashboard',
});

// Session info
console.log('Session ID:', discussion.session.sessionId);

// Listen for streaming tokens
discussion.onStreamToken((token, provider) => {
  appendToUI(provider, token);
});

// Listen for intervention requests
discussion.onIntervention((data) => {
  showInputDialog(data.question, data.options);
});

// Listen for final analysis
discussion.onAnalysis((result) => {
  showSummary(result.content);
});

// Send additional messages
discussion.sendMessage('What about SQL injection?');

// Cleanup
discussion.disconnect();
```

## Session Modes

| Mode | Description | Use Case |
|------|-------------|----------|
| `individual` | Single AI provider | Simple tasks |
| `parallel` | Multiple AIs simultaneously | Code review, comparison |
| `discussion` | Multi-AI with turn-taking | Complex analysis |
| `consensus` | AIs reach agreement | Decision making |

## Legacy Methods (Deprecated)

The following methods still work but are deprecated in favor of real-time streaming:

```typescript
// ❌ Legacy polling (slow)
await ncoClient.submitTask({ ai, prompt });
await ncoClient.waitForTask(taskId, ai);
await ncoClient.getTaskResult(taskId, ai);

// ✅ Real-time streaming (fast)
const discussion = await ncoClient.startRealtimeDiscussion({ mode, providers, prompt });
discussion.onStreamToken((token) => updateUI(token));
```

## Complete Example

```typescript
import { ncoClient } from '@/lib/nco-client';

async function startCodeReview() {
  try {
    // Start real-time discussion
    const discussion = await ncoClient.startRealtimeDiscussion({
      mode: 'discussion',
      providers: ['claude-code', 'gemini', 'aider'],
      prompt: 'Review the authentication middleware for security issues',
      workspace: 'NCO-Dashboard',
      metadata: {
        workspaceId: 'my-workspace',
        source: 'Code Review Panel',
      },
    });

    // Show session started
    console.log('Discussion started:', discussion.session.sessionId);

    // Stream tokens in real-time
    discussion.onStreamToken((token, provider) => {
      document.getElementById(`${provider}-output`).textContent += token;
    });

    // Handle intervention requests
    discussion.onIntervention((data) => {
      const userInput = prompt(data.question);
      if (userInput) {
        discussion.sendMessage(userInput);
      }
    });

    // Handle final analysis
    discussion.onAnalysis((result) => {
      console.log('Discussion complete!');
      console.log('Participants:', result.participants);
      console.log('Summary:', result.content);

      // Show summary in UI
      document.getElementById('summary').textContent = result.content;
    });

    // Optional: send follow-up questions
    setTimeout(() => {
      discussion.sendMessage('What about rate limiting?');
    }, 5000);

    // Cleanup after 60 seconds
    setTimeout(() => {
      discussion.disconnect();
    }, 60000);

  } catch (error) {
    console.error('Discussion failed:', error);
  }
}

startCodeReview();
```

## Error Handling

```typescript
try {
  const discussion = await ncoClient.startRealtimeDiscussion(options);
} catch (error) {
  if (error.message.includes('WebSocket connection failed')) {
    console.error('Real-time connection unavailable');
    // Fall back to polling if needed
  } else if (error.message.includes('rate limited')) {
    console.error('AI provider is rate limited');
    // Show cooldown timer
  } else {
    console.error('Unknown error:', error);
  }
}
```

## Performance Benefits

| Metric | Legacy Polling | Real-time WebSocket |
|--------|----------------|---------------------|
| Latency | 500ms+ per poll | <50ms per token |
| Network Requests | 100+ for long task | 1 connection |
| CPU Usage | High (constant polling) | Low (event-driven) |
| User Experience | Delayed updates | Instant streaming |

## Migration Guide

### Before (Polling)

```typescript
const { taskId } = await ncoClient.submitTask({ ai, prompt });
const result = await ncoClient.waitForTask(taskId, ai, {
  onProgress: (r) => console.log(r.progress),
});
console.log('Result:', result.response);
```

### After (Real-time)

```typescript
const discussion = await ncoClient.startRealtimeDiscussion({
  mode: 'individual',
  providers: [ai],
  prompt,
});

discussion.onStreamToken((token) => {
  console.log('Token:', token);
});

discussion.onAnalysis((result) => {
  console.log('Result:', result.content);
});
```

## WebSocket Events

The NCO Client handles these WebSocket event types:

| Event Type | Trigger | Handler |
|------------|---------|---------|
| `stream:token` | AI streaming token | `onStreamToken()` |
| `task_chunk` | Task progress chunk | `onStreamToken()` |
| `intervention:required` | Human input needed | `onIntervention()` |
| `human:input_required` | Human input needed | `onIntervention()` |
| `discussion:analysis` | Analysis complete | `onAnalysis()` |
| `consensus:reached` | Consensus reached | `onAnalysis()` |

## Best Practices

1. **Always cleanup**: Call `disconnect()` or `unsubscribe()` when done
2. **Handle errors**: Wrap in try-catch for connection failures
3. **Rate limits**: Check rate limit status before creating sessions
4. **Workspace isolation**: Always provide `workspaceId` in metadata
5. **Real-time first**: Use WebSocket streaming instead of polling
6. **Memory management**: Unsubscribe from event handlers to prevent leaks

## See Also

- [NCO WebSocket Client](/docs/nco-websocket.md)
- [Chat Modes Documentation](/docs/chat-modes.md)
- [Rate Limiting System](/docs/rate-limiting.md)
