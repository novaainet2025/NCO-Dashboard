# Real-time Discussion Tests - Quick Reference

## Quick Start

```bash
# Run all tests
npx playwright test tests/e2e/realtime-discussion.spec.ts

# Run with UI
npx playwright test tests/e2e/realtime-discussion.spec.ts --ui

# Run in headed mode (visible browser)
npx playwright test tests/e2e/realtime-discussion.spec.ts --headed
```

---

## Test Categories (34 tests total)

### 1. Lobby Tests (13 tests)
```bash
npx playwright test tests/e2e/realtime-discussion.spec.ts -g "Lobby"
```

**Key Tests:**
- ✅ Display lobby UI
- ✅ Load AI providers
- ✅ Select participants (min 2)
- ✅ Configure settings
- ✅ Create session & redirect
- ✅ Recent discussions

### 2. Discussion Page Tests (8 tests)
```bash
npx playwright test tests/e2e/realtime-discussion.spec.ts -g "Discussion Page"
```

**Key Tests:**
- ✅ 3-column layout (desktop)
- ✅ Participant list
- ✅ Message streaming
- ✅ Analysis panel
- ✅ Back navigation

### 3. Mobile Tests (4 tests)
```bash
npx playwright test tests/e2e/realtime-discussion.spec.ts -g "Mobile"
```

**Key Tests:**
- ✅ Tab switching (Participants/Chat/Analysis)
- ✅ Mobile menu
- ✅ Touch interactions

### 4. WebSocket Tests (3 tests)
```bash
npx playwright test tests/e2e/realtime-discussion.spec.ts -g "WebSocket"
```

**Key Tests:**
- ✅ Connection attempt
- ✅ Disconnection handling
- ✅ Reconnection logic

### 5. Integration Tests (2 tests)
```bash
npx playwright test tests/e2e/realtime-discussion.spec.ts -g "Integration"
```

**Key Tests:**
- ✅ Full workflow (Lobby → Discussion → Back)
- ✅ localStorage persistence

### 6. Error Handling Tests (4 tests)
```bash
npx playwright test tests/e2e/realtime-discussion.spec.ts -g "Error Handling"
```

**Key Tests:**
- ✅ Missing sessionId
- ✅ Invalid sessionId
- ✅ Empty topic validation
- ✅ Page reload

---

## Common Commands

### Run Single Test
```bash
npx playwright test tests/e2e/realtime-discussion.spec.ts -g "should display lobby page"
```

### Debug Mode
```bash
npx playwright test tests/e2e/realtime-discussion.spec.ts --debug
```

### Generate Report
```bash
npx playwright test tests/e2e/realtime-discussion.spec.ts --reporter=html
npx playwright show-report
```

### Run Specific Browser
```bash
npx playwright test tests/e2e/realtime-discussion.spec.ts --project=chromium
```

---

## Routes Tested

| Route | Description |
|-------|-------------|
| `/discussion-lobby` | Discussion creation & configuration |
| `/discussion?sessionId=XXX` | Real-time discussion interface |

---

## Key Features Validated

### Lobby Features
- ✅ Topic input
- ✅ AI participant selection (min 2)
- ✅ Advanced settings (rounds, time, tokens, mode)
- ✅ Supervisor toggle
- ✅ Recent discussions list
- ✅ Start button validation

### Discussion Page Features
- ✅ 3-column layout (Desktop)
- ✅ Tab layout (Mobile)
- ✅ Participant status
- ✅ Message streaming
- ✅ Sentiment analysis
- ✅ Topic tracking
- ✅ Back navigation
- ✅ WebSocket status

---

## Prerequisites

### Required
```bash
# Dev server (auto-started by Playwright)
npm run dev
```

### Optional (for full functionality)
```bash
# NCO backend + WebSocket
npm run nco:start

# Check AI providers
curl http://localhost:6260/api/ai-providers/enabled
```

---

## Helper Functions

### Wait for AI Providers
```typescript
await waitForAIProviders(page, 2);
```

### Select AI Participants
```typescript
const count = await selectAIParticipants(page, 2);
```

---

## Troubleshooting

### No AI Providers Available
```bash
# Check AI status
npm run nco:status

# Restart NCO
npm run nco:stop
npm run nco:start
```

### WebSocket Connection Failed
```bash
# Check WebSocket server
curl http://localhost:6201/health
```

### Test Timeout
```bash
# Increase timeout in test
test.setTimeout(60000);
```

---

## Expected Behavior

### Valid Configuration
- ✅ Topic filled (non-empty)
- ✅ At least 2 AI participants selected
- ✅ Start button enabled

### Invalid Configuration
- ❌ Empty topic → Button disabled
- ❌ < 2 participants → Button disabled
- ❌ No AI providers → Warning shown

### Session Creation
1. Fill topic
2. Select 2+ AIs
3. Click "Start Discussion"
4. Redirect to `/discussion?sessionId=discussion_TIMESTAMP`

---

## Test Data

### Example Topic
```
"Best practices for React performance optimization"
```

### Example AI Providers
```typescript
['gemini', 'claude-code', 'ollama', 'codex', 'copilot', 'cursor-agent', 'aider', 'opencode']
```

### Example SessionId
```
discussion_1704835200000
```

---

## File Structure

```
tests/e2e/
├── realtime-discussion.spec.ts           # 34 E2E tests
├── REALTIME-DISCUSSION-TESTS.md          # Full documentation
└── REALTIME-DISCUSSION-QUICK-REF.md      # This file
```

---

## CI/CD Usage

```yaml
- name: Run realtime discussion tests
  run: npx playwright test tests/e2e/realtime-discussion.spec.ts --reporter=html

- name: Upload report
  if: always()
  uses: actions/upload-artifact@v3
  with:
    name: playwright-report
    path: playwright-report/
```

---

## Performance Expectations

| Test Suite | Avg Duration |
|------------|--------------|
| Lobby Tests | ~30-45s |
| Discussion Page | ~20-30s |
| Mobile Tests | ~15-20s |
| WebSocket Tests | ~10-15s |
| Integration Tests | ~30-40s |
| Error Handling | ~15-20s |
| **Total** | **~2-3 minutes** |

---

## Test Stability

- ✅ **Stable:** Lobby UI, form validation, navigation
- ⚠️ **Conditional:** WebSocket tests (depends on server availability)
- ⚠️ **Timing-sensitive:** Animation transitions (200ms waits)

---

## Version Info

| Component | Version |
|-----------|---------|
| Test Suite | 1.0.0 |
| Playwright | ^1.40.0 |
| Node.js | >=18.0.0 |
| NCO Dashboard | Phase 5 |

---

**Last Updated:** 2026-01-09
