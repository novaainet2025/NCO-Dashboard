# Chat Sidebar Comprehensive Test Guide

## File Location
`/mnt/d/NCO-Dashboard/tests/e2e/parallel-verify.spec.ts`

## Overview
This is a comprehensive Playwright E2E test for the NCO Dashboard chat sidebar functionality. The test is designed to:

1. **Load and analyze the UI** - Identify all buttons and UI elements
2. **Find the chat toggle button** - Uses multiple selector strategies
3. **Open the chat sidebar** - Click button or use keyboard shortcut
4. **Navigate to Parallel mode** - Click the Parallel tab
5. **Select AI providers** - Choose Gemini and Codex
6. **Send a message** - Type and submit a message
7. **Capture response** - Poll for AI responses with screenshots

## Test Structure

### Main Test: "Complete chat flow"
**Location**: Lines 18-377

This is the primary comprehensive test that validates the entire chat flow. It includes:

#### Step 1: Load Dashboard (Lines 22-32)
- Navigates to dashboard root path
- Waits for DOM content to load
- Waits 3 seconds for React to render
- Takes initial screenshot

**Output**: `test-results/chat-sidebar-01-dashboard-loaded.png`

#### Step 2: UI Analysis - Find Chat Button (Lines 37-80)
- Lists all buttons on the page
- Logs button details (text, aria-label, title)
- Tries multiple selector strategies:
  - `button[aria-label*="chat"], button[aria-label*="Chat"]`
  - `button[title*="chat"], button[title*="Chat"]`
  - `button:has-text("Chat")`
  - `[data-testid="chat-toggle"]`
  - `button svg[class*="MessageCircle"], button svg[class*="MessageSquare"]`
  - `header button:nth-child(2)`
- Falls back to analyzing all buttons manually if selectors fail

**Output**: `test-results/chat-sidebar-02-ui-analysis.png`

**Key Feature**: If the chat button isn't found via selectors, the test tries keyboard shortcut (Ctrl+L)

#### Step 3: Open Chat Sidebar (Lines 85-111)
- Clicks the found chat button or uses keyboard shortcut
- Waits 1 second for sidebar to open
- Verifies sidebar visibility using multiple selectors:
  - `[data-testid="chat-sidebar"]`
  - `.chat-sidebar`
  - `[class*="ChatSidebar"]`
  - `text=/Default Chat/i`
  - `text=/AI Assistant/i`

**Output**: `test-results/chat-sidebar-03-sidebar-open.png`

#### Step 4: Navigate to Parallel Tab (Lines 116-142)
- Finds Parallel tab button
- Selectors tried:
  - `button:has-text("Parallel")`
  - `[data-testid="parallel-tab"]`
- Clicks the tab
- Waits for UI to update

**Output**: `test-results/chat-sidebar-04-parallel-tab.png`

#### Step 5: Select AI Providers (Lines 147-182)
- Selects Gemini and Codex in sequence
- For each provider:
  - Looks for button with provider name
  - Tries selectors like `button:has-text("Gemini")`
  - Clicks to select
  - Waits 500ms for update

**Output**: `test-results/chat-sidebar-05-ai-selected.png`

#### Step 6: Input Message (Lines 187-217)
- Finds chat input element using selectors:
  - `[data-testid="chat-input"]`
  - `input[placeholder*="message"]`
  - `textarea[placeholder*="message"]`
  - `textarea`
- Types: "Say hello to the team"
- Logs success or warning if not found

**Output**: `test-results/chat-sidebar-06-message-typed.png`

#### Step 7: Send Message (Lines 222-254)
- Finds send button using selectors:
  - `[data-testid="send-message"]`
  - `button:has-text("Send")`
  - `button[aria-label*="Send"]`
  - `button[type="submit"]`
- Checks if button is enabled
- Clicks button or falls back to Enter key
- Waits 500ms after sending

**Output**: `test-results/chat-sidebar-07-message-sent.png`

#### Step 8: Wait for Responses (Lines 259-305)
- Polls for responses every 2 seconds
- Maximum 15 polls (30 seconds total)
- Looks for response indicators:
  - `.prose` - Markdown content
  - `[class*="response"]` - Response containers
  - `[role="log"]` - Log areas
  - `[data-testid="message-list"]` - Message lists
- Takes screenshots every 3 polls to show progress

**Output**: `test-results/chat-sidebar-08-polling-1.png`, `-3.png`, etc.

#### Step 9: Final Capture (Lines 310-320)
- Takes final screenshot of complete state
- Counts message elements in page content
- Logs completion

**Output**: `test-results/chat-sidebar-09-final-state.png`

### Debug Test: "Button Detection Debug"
**Location**: Lines 323-420

A secondary test for detailed UI analysis. Includes:

- Lists all 20+ buttons on page
- Shows button text, aria-label, data-testid for each
- Checks collaboration mode button visibility (Single, Parallel, Discussion, Broadcast)
- Takes screenshot for visual inspection

**Output**: `test-results/debug-element-analysis.png`

## Running the Test

### Run All Tests in File
```bash
cd /mnt/d/NCO-Dashboard
npm run test -- tests/e2e/parallel-verify.spec.ts
```

### Run Specific Test
```bash
npm run test -- tests/e2e/parallel-verify.spec.ts -g "Complete chat flow"
```

### Run with UI (Recommended for Debugging)
```bash
npm run test:ui -- tests/e2e/parallel-verify.spec.ts
```

### Run in Headed Mode (See Browser)
```bash
npm run test:headed -- tests/e2e/parallel-verify.spec.ts
```

## Key Features

### 1. Multiple Selector Strategies
The test doesn't rely on a single selector. Instead, it tries multiple approaches:
- Attribute selectors (aria-label, title, data-testid)
- Text content matchers
- CSS class patterns
- Position-based selectors
- Manual DOM analysis

### 2. Detailed Logging
Every step logs to console with clear indicators:
- ✓ for success
- ⚠ for warnings/not found
- === for section headers

### 3. Visual Verification
Screenshots at each step allow visual inspection of:
- UI element locations
- Sidebar state changes
- Mode transitions
- Message appearance
- Response polling progress

### 4. Fallback Mechanisms
- Button not found? Try keyboard shortcut
- Input not found? Keep testing
- Send button unavailable? Try Enter key
- Response not found? Continue polling

### 5. Comprehensive Error Handling
All element lookups use `.catch(() => false)` to handle missing elements gracefully

## Screenshots Generated

| Step | Screenshot | Purpose |
|------|-----------|---------|
| 1 | `chat-sidebar-01-dashboard-loaded.png` | Initial dashboard state |
| 2 | `chat-sidebar-02-ui-analysis.png` | Button layout and positions |
| 3 | `chat-sidebar-03-sidebar-open.png` | Sidebar after opening |
| 4 | `chat-sidebar-04-parallel-tab.png` | Parallel mode activated |
| 5 | `chat-sidebar-05-ai-selected.png` | AI providers selected |
| 6 | `chat-sidebar-06-message-typed.png` | Message in input field |
| 7 | `chat-sidebar-07-message-sent.png` | Message submitted |
| 8+ | `chat-sidebar-08-polling-*.png` | Response waiting progress |
| 9 | `chat-sidebar-09-final-state.png` | Final conversation state |
| Debug | `debug-element-analysis.png` | Detailed element analysis |

## Troubleshooting

### Chat Button Not Found
1. Check `chat-sidebar-02-ui-analysis.png` - look for button with chat icon
2. The test will try keyboard shortcut as fallback
3. If still failing, check if ChatSidebar component is rendered

### Sidebar Not Opening
1. Verify chat button was clicked (check logs)
2. Check `chat-sidebar-03-sidebar-open.png` for sidebar visibility
3. May need to increase wait time if React rendering is slow

### Message Not Sending
1. Verify send button is enabled (logs will show)
2. Check if message input was actually focused
3. Try viewing `chat-sidebar-07-message-sent.png`

### No Response Received
1. Normal if AI is rate-limited
2. Check if selected AI providers are running
3. May need longer polling time
4. Check `chat-sidebar-08-polling-*.png` for loading indicators

## Customization

### Change Polling Duration
Edit line 280:
```javascript
const pollInterval = 2000; // Change to 5000 for 5-second intervals
const maxPolls = 15; // Change to 30 for 60-second total wait
```

### Change Message
Edit line 236:
```javascript
await chatInput.fill('Your custom message here');
```

### Add More AI Providers
Edit line 152:
```javascript
const aiProviders = ['Gemini', 'Codex', 'Ollama']; // Add 'Ollama' here
```

### Change Screenshot Paths
Screenshots are saved to `test-results/` directory. Configure in `playwright.config.ts` if needed.

## Dependencies

- Playwright Test Framework
- Node.js 16+
- NCO Dashboard running on localhost:5173

## Test Timeout

Default timeout: 120 seconds (2 minutes)

This can be modified:
```javascript
test.setTimeout(180000); // 3 minutes
```

## Console Output Example

```
=== STEP 1: Load Dashboard ===
✓ Dashboard loaded

=== STEP 2: UI Analysis - Find Chat Toggle Button ===
Total buttons found: 15
Button 0: {
  text: 'Home',
  ariaLabel: 'home-button',
  title: 'Navigate home',
  hasChat: false
}
...
✓ Chat button found with selector: button[aria-label*="chat"]

=== STEP 3: Open Chat Sidebar ===
Clicking chat button...
✓ Chat button clicked
Sidebar selector "text=/Default Chat/i": FOUND
✓ Chat sidebar is open

...

=== TEST COMPLETE ===
Screenshots saved to: test-results/
Chat flow verification: COMPLETE
```

## Best Practices

1. **Run after dashboard changes** - Validate chat UI functionality
2. **Check screenshots first** - Visual inspection catches layout issues
3. **Review console logs** - Detailed debugging information
4. **Use headed mode for debugging** - See test execution in real-time
5. **Run multiple times** - Catches intermittent issues

## Related Tests

Other chat-related tests in the suite:
- `tests/e2e/chat.spec.ts` - Basic chat shortcuts and commands
- `tests/e2e/dashboard-chat.spec.ts` - Dashboard chat integration
- `tests/e2e/parallel-chat-test.spec.ts` - Parallel chat specific tests

## Notes

- Test is designed to be resilient to UI changes
- Multiple selector strategies allow for component refactoring
- Comprehensive logging enables easy debugging
- Screenshots provide visual confirmation of test progress
- Handles rate-limited AIs gracefully
