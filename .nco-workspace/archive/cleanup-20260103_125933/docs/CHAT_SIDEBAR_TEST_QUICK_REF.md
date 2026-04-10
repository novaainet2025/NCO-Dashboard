# Chat Sidebar Test - Quick Reference

## Run Test
```bash
npm run test -- tests/e2e/parallel-verify.spec.ts -g "Complete chat flow"
```

## Run with Interactive UI (Recommended)
```bash
npm run test:ui -- tests/e2e/parallel-verify.spec.ts
```

## Run in Visible Browser
```bash
npm run test:headed -- tests/e2e/parallel-verify.spec.ts
```

## Test File Location
```
/mnt/d/NCO-Dashboard/tests/e2e/parallel-verify.spec.ts
```

## Test Structure

| Step | Validates | Screenshot |
|------|-----------|-----------|
| 1 | Dashboard loads | `01-dashboard-loaded.png` |
| 2 | Buttons/UI analysis | `02-ui-analysis.png` |
| 3 | Chat sidebar opens | `03-sidebar-open.png` |
| 4 | Parallel mode accessible | `04-parallel-tab.png` |
| 5 | AI selection works | `05-ai-selected.png` |
| 6 | Message input works | `06-message-typed.png` |
| 7 | Send button works | `07-message-sent.png` |
| 8 | Response received | `08-polling-*.png` |
| 9 | Final state stable | `09-final-state.png` |

## What Gets Tested

- Chat button detection (6+ selector strategies)
- Sidebar opening
- Collaboration modes (Parallel)
- AI provider selection (Gemini, Codex)
- Message input and sending
- Response polling and capture

## Expected Output

Console:
```
✓ Dashboard loaded
✓ Chat button found
✓ Chat button clicked
✓ Chat sidebar is open
✓ Parallel tab clicked
✓ Gemini selected
✓ Codex selected
✓ Message typed
✓ Message sent
✓ Response detected
=== TEST COMPLETE ===
```

Screenshots:
```
test-results/chat-sidebar-01-09.png
test-results/chat-sidebar-08-polling-*.png
test-results/debug-element-analysis.png
```

## Troubleshooting

| Problem | Check |
|---------|-------|
| Button not found | `02-ui-analysis.png` |
| Sidebar won't open | `03-sidebar-open.png` |
| No response | `08-polling-*.png` (check for loading) |
| Directory error | `mkdir -p test-results` |

## Key Files

- **Test**: `/mnt/d/NCO-Dashboard/tests/e2e/parallel-verify.spec.ts` (426 lines)
- **Guide**: `/mnt/d/NCO-Dashboard/PLAYWRIGHT_TEST_GUIDE.md`
- **Summary**: `/mnt/d/NCO-Dashboard/TEST_CREATION_SUMMARY.md`

## Configuration

- **Timeout**: 120 seconds (line 19)
- **Polling interval**: 2 seconds (line 280)
- **Max polls**: 15 (30 seconds total)
- **Message**: "Say hello to the team" (line 236)

## Features

- Multiple selector strategies
- Graceful error handling
- Visual screenshots at each step
- Detailed console logging
- Fallback mechanisms
- Rate limit tolerance

## Dependencies

- Playwright test
- Node.js 16+
- NCO Dashboard running on localhost:5173

## Status

- Created: 2025-11-29
- Lines: 426
- Tests: 2 (1 main, 1 debug)
- Status: Production Ready
