# Chat Comprehensive Test Suite

Comprehensive Playwright E2E tests for chat functionality across all AI providers and modes.

**File**: `/mnt/d/NCO-Dashboard/tests/e2e/chat-comprehensive.spec.ts`

## Quick Start

```bash
# Run all chat tests
npx playwright test tests/e2e/chat-comprehensive.spec.ts

# Run with UI mode
npx playwright test tests/e2e/chat-comprehensive.spec.ts --ui

# Run specific test suite
npx playwright test tests/e2e/chat-comprehensive.spec.ts -g "File-Tree Page"
```

## Test Statistics

- **Total Tests**: 35
- **Test Suites**: 9
- **Lines of Code**: 855
- **AI Providers Tested**: 6 (gemini, codex, ollama, claude-code, copilot, cursor-agent)

## Test Suites

### 1. File-Tree Page Chat (8 tests)
Tests chat functionality on the file-tree page with all AI providers.

```bash
npx playwright test tests/e2e/chat-comprehensive.spec.ts -g "File-Tree Page"
```

**Coverage**:
- Individual tests for each AI provider (gemini, codex, ollama, claude-code, copilot, cursor-agent)
- Sequential provider handling
- Chat history maintenance

### 2. Dashboard Page Chat (2 tests)
Tests chat functionality on the main dashboard page.

```bash
npx playwright test tests/e2e/chat-comprehensive.spec.ts -g "Dashboard Page"
```

**Coverage**:
- Message sending from dashboard
- Provider switching

### 3. Multiple Messages (3 tests)
Tests handling of multiple consecutive messages.

```bash
npx playwright test tests/e2e/chat-comprehensive.spec.ts -g "Multiple Messages"
```

**Coverage**:
- Sequential message sending (5 messages)
- Rapid message sending (5 messages with 100ms delay)
- Multiline message handling

### 4. Context Preservation (3 tests)
Tests conversation context maintenance across messages.

```bash
npx playwright test tests/e2e/chat-comprehensive.spec.ts -g "Context Preservation"
```

**Coverage**:
- Context across messages (two-part conversation)
- Context when switching providers
- Context clearing functionality

### 5. Broadcast Mode (3 tests)
Tests sending messages to multiple AI providers simultaneously.

```bash
npx playwright test tests/e2e/chat-comprehensive.spec.ts -g "Broadcast Mode"
```

**Coverage**:
- Enabling broadcast mode
- Broadcasting to all providers
- Displaying multiple provider responses

### 6. Discussion Mode (3 tests)
Tests AI-to-AI discussion functionality.

```bash
npx playwright test tests/e2e/chat-comprehensive.spec.ts -g "Discussion Mode"
```

**Coverage**:
- Enabling discussion mode
- Facilitating provider discussions
- Conversation flow visualization

### 7. Error Detection (5 tests)
Tests network error handling and validation.

```bash
npx playwright test tests/e2e/chat-comprehensive.spec.ts -g "Error Detection"
```

**Coverage**:
- 400 Bad Request errors
- 403 Forbidden errors
- 429 Rate Limit errors
- 500 Server errors
- Network error tracking across session

### 8. Screenshots (3 tests)
Tests screenshot capture functionality.

```bash
npx playwright test tests/e2e/chat-comprehensive.spec.ts -g "Screenshots"
```

**Coverage**:
- Screenshot on failure
- Screenshot on success
- Screenshot of broadcast mode

**Output**: Screenshots saved to `test-results/` directory

### 9. Edge Cases (5 tests)
Tests edge cases and input validation.

```bash
npx playwright test tests/e2e/chat-comprehensive.spec.ts -g "Edge Cases"
```

**Coverage**:
- Empty/whitespace messages
- Very long messages (5000 characters)
- Special characters and XSS attempts
- Unicode and emoji support
- Network timeout handling

## Helper Functions

The test suite includes reusable helper functions:

### Navigation Helpers
```typescript
openFileTreeChat(page)     // Navigate to file-tree and open chat
openDashboardPage(page)    // Navigate to dashboard
```

### Interaction Helpers
```typescript
selectAIProvider(page, provider)  // Select AI from dropdown
sendChatMessage(page, message)    // Send chat message
```

### Testing Helpers
```typescript
setupNetworkErrorCapture(page)   // Monitor network errors
mockNCOAPI(page, provider)        // Mock backend responses
```

## Network Error Capture

All tests automatically capture network errors:

```typescript
const { errors } = setupNetworkErrorCapture(page);

// After test execution:
console.log('Captured errors:', errors);
// Output: [{ status: 400, url: '/api/tasks', method: 'POST' }]
```

Monitored status codes:
- 400 Bad Request
- 403 Forbidden
- 429 Too Many Requests
- 500+ Server Errors

## Mock API Responses

Tests use mocked NCO API responses for consistency:

```typescript
await mockNCOAPI(page, 'gemini');

// Mocked endpoints:
// POST /api/tasks          -> {taskId, status: 'queued'}
// GET /api/tasks/:id       -> {taskId, status: 'completed', response: '...'}
// GET /health              -> {status: 'healthy', version: '2.0.0'}
```

## Test Data

Pre-defined test prompts:

```typescript
TEST_PROMPTS.simple       // "Hello, can you help me?"
TEST_PROMPTS.code         // "Write a simple TypeScript function"
TEST_PROMPTS.multiline    // Multi-line question
TEST_PROMPTS.contextual   // Two-part conversation
```

## AI Providers Tested

All 6 supported AI providers:

1. **gemini** - Google Gemini
2. **codex** - OpenAI Codex
3. **ollama** - Ollama (local)
4. **claude-code** - Claude Code
5. **copilot** - GitHub Copilot
6. **cursor-agent** - Cursor Agent

## Running Specific Provider Tests

```bash
# Test only Gemini
npx playwright test tests/e2e/chat-comprehensive.spec.ts -g "gemini"

# Test only Claude
npx playwright test tests/e2e/chat-comprehensive.spec.ts -g "claude-code"

# Test only Ollama
npx playwright test tests/e2e/chat-comprehensive.spec.ts -g "ollama"
```

## Integration Points

Tests interact with:

### Frontend Components
- `src/components/NCOIntegratedChat.tsx` - Main chat component
- `src/components/AIAssistantChat.tsx` - AI assistant chat
- `src/pages/FileTreePage.tsx` - File tree page
- `src/pages/DashboardPage.tsx` - Dashboard page

### Backend Integration
- `src/lib/nco-client.ts` - NCO API client
- `src/hooks/useNCOTask.ts` - NCO task hook

### API Endpoints
- `POST /api/tasks` - Task submission
- `GET /api/tasks/:id` - Task status/result
- `GET /health` - Health check

## Expected Results

✅ **All tests should pass when**:
1. NCO backend is running on `localhost:6200`
2. Vite dev server is running on `localhost:6260`
3. Chat functionality is implemented in the UI
4. AI provider selection is available

⚠️ **Tests are resilient**:
- Graceful handling when UI elements don't exist
- Mocked API responses for consistency
- Network error tolerance
- Screenshot capture on failure for debugging

## Debugging Failed Tests

### View Test Report
```bash
npx playwright show-report
```

### Run in Headed Mode
```bash
npx playwright test tests/e2e/chat-comprehensive.spec.ts --headed
```

### Run in Debug Mode
```bash
npx playwright test tests/e2e/chat-comprehensive.spec.ts --debug
```

### Check Screenshots
Failed tests automatically capture screenshots in `test-results/` directory:
- Check `test-results/` for failure screenshots
- Manual screenshots saved as `chat-success.png`, `broadcast-mode.png`

## Common Issues

### 1. Chat Input Not Found
**Symptom**: "Chat input not found" error

**Solution**: Verify chat sidebar is implemented and can be opened with `Cmd+L` or has a visible chat input field.

### 2. AI Provider Selector Missing
**Symptom**: Tests can't select AI provider

**Solution**: Ensure AI provider dropdown/selector exists with proper test IDs:
- `[data-testid="ai-provider-select"]`
- `[data-testid="ai-selector"]`
- Or accessible `<select>` element

### 3. Network Errors Not Captured
**Symptom**: Network error tests fail

**Solution**: Ensure `setupNetworkErrorCapture()` is called in `beforeEach` hook.

## Contributing

When adding new chat tests:

1. Add to appropriate test suite (File-Tree, Dashboard, etc.)
2. Use helper functions for consistency
3. Include network error capture
4. Add meaningful test descriptions
5. Handle cases where UI elements may not exist

## Related Files

- `tests/e2e/chat.spec.ts` - Basic chat sidebar tests
- `tests/e2e/ai-integration.spec.ts` - AI integration tests
- `playwright.config.ts` - Playwright configuration

## Author

**Agent 10 - Playwright Test Creator**

Created: 2025-11-28
Project: NCO Dashboard
Phase: Phase 2 - IDE Feature Integration
