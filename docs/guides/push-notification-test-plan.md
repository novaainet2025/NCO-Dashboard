# Push Notification Cross-Tab Sync Test Plan

**Date:** 2026-01-10
**Feature:** Cross-tab synchronization for Push Notification settings
**File:** `/mnt/d/NCO-Dashboard/src/pages/RealtimeDashboard.tsx`

---

## Test Environment Setup

### Prerequisites
- [x] NCO Backend running on `localhost:6200`
- [x] NCO WebSocket running on `localhost:6201`
- [x] Dashboard dev server running on `localhost:6260`
- [x] Browser with Notification API support (Chrome/Firefox/Edge)

### Test Browser Support
| Browser | Version | Status |
|---------|---------|--------|
| Chrome | 120+ | ✅ Primary |
| Firefox | 119+ | ✅ Secondary |
| Edge | 120+ | ✅ Secondary |
| Safari | 17+ | ⚠️ Optional |

---

## Manual Test Cases

### Test Case 1: Initial State Verification

**Objective**: Verify both tabs load the same initial state from localStorage

**Steps**:
1. Clear localStorage: `localStorage.clear()`
2. Open Tab A: `http://localhost:6260/dashboard`
3. Check Push Notification button state (should be gray/disabled)
4. Open Tab B: `http://localhost:6260/dashboard`
5. Check Push Notification button state

**Expected Result**:
- Both tabs show same disabled state
- Both tabs have gray Bell icon
- localStorage has no `nco-push-enabled` key

**Status**: [ ] Pass / [ ] Fail

---

### Test Case 2: Enable in Tab A, Verify Tab B Syncs

**Objective**: Verify Tab B receives storage event and updates UI

**Steps**:
1. Open Tab A and Tab B side-by-side
2. In Tab A, click Push Notification button
3. Grant permission when prompted
4. Observe both tabs

**Expected Result**:
- **Tab A**:
  - Shows "브라우저 알림이 활성화되었습니다" (green notification)
  - Bell icon changes to BellRing (green background)
  - Button has green border
- **Tab B** (within 100ms):
  - Shows "다른 탭에서 브라우저 알림이 활성화됨" (blue notification)
  - Bell icon changes to BellRing (green background)
  - Button has green border
- **localStorage**: `nco-push-enabled` = `"true"`

**Status**: [ ] Pass / [ ] Fail

---

### Test Case 3: Disable in Tab B, Verify Tab A Syncs

**Objective**: Verify Tab A receives storage event when Tab B disables

**Steps**:
1. With both tabs still open (from Test Case 2)
2. In Tab B, click Push Notification button
3. Observe both tabs

**Expected Result**:
- **Tab B**:
  - Shows "브라우저 알림 비활성화됨" (gray notification)
  - BellRing icon changes to Bell (gray background)
  - Button has gray border
- **Tab A** (within 100ms):
  - Shows "다른 탭에서 브라우저 알림이 비활성화됨" (blue notification)
  - BellRing icon changes to Bell (gray background)
  - Button has gray border
- **localStorage**: `nco-push-enabled` = `"false"`

**Status**: [ ] Pass / [ ] Fail

---

### Test Case 4: Rapid Toggle Test

**Objective**: Verify no race conditions or missed updates

**Steps**:
1. Open Tab A and Tab B
2. Rapidly toggle in Tab A (5 times in 2 seconds)
3. Final state: Enabled
4. Observe Tab B

**Expected Result**:
- Tab B shows 5 sync notifications
- Final state in Tab B: Enabled (matches Tab A)
- No JavaScript errors in console
- No frozen UI

**Status**: [ ] Pass / [ ] Fail

---

### Test Case 5: Multiple Tabs (3+)

**Objective**: Verify sync works with more than 2 tabs

**Steps**:
1. Open Tab A, Tab B, Tab C
2. Toggle in Tab A (enable)
3. Observe Tab B and Tab C
4. Toggle in Tab C (disable)
5. Observe Tab A and Tab B

**Expected Result**:
- All 3 tabs stay synchronized
- Each non-initiating tab shows sync notification
- localStorage value consistent across all tabs

**Status**: [ ] Pass / [ ] Fail

---

### Test Case 6: Tab Close and Reopen

**Objective**: Verify state persists across tab lifecycle

**Steps**:
1. Open Tab A, enable notification
2. Close Tab A
3. Open new Tab B
4. Check notification state

**Expected Result**:
- Tab B loads with enabled state (from localStorage)
- Bell icon is BellRing with green background
- No sync notification (only on change, not on mount)

**Status**: [ ] Pass / [ ] Fail

---

### Test Case 7: Permission Denied Scenario

**Objective**: Verify sync works when permission is denied

**Steps**:
1. Reset notification permission (browser settings)
2. Open Tab A and Tab B
3. In Tab A, click notification button
4. Deny permission
5. Observe Tab B

**Expected Result**:
- Tab A shows "알림 권한이 거부되었습니다" (red notification)
- Tab B shows sync notification about disabled state
- Both tabs show red/disabled state
- Button is disabled with red border

**Status**: [ ] Pass / [ ] Fail

---

### Test Case 8: localStorage Manual Edit

**Objective**: Verify sync works even with direct localStorage manipulation

**Steps**:
1. Open Tab A and Tab B
2. In browser DevTools (Tab A), run:
   ```javascript
   localStorage.setItem('nco-push-enabled', 'true')
   ```
3. Observe Tab B

**Expected Result**:
- Tab B receives storage event
- Tab B updates to enabled state
- Tab B shows sync notification

**Status**: [ ] Pass / [ ] Fail

---

### Test Case 9: Event Listener Cleanup

**Objective**: Verify no memory leaks on tab close

**Steps**:
1. Open Tab A
2. In DevTools console, check:
   ```javascript
   getEventListeners(window).storage
   ```
3. Close Tab A
4. Reopen as new tab
5. Check event listeners again

**Expected Result**:
- Before close: 1 storage listener
- After reopen: Still 1 storage listener (old one cleaned up)
- No duplicate listeners

**Status**: [ ] Pass / [ ] Fail

---

### Test Case 10: Notification History Sync

**Objective**: Verify notification list stays consistent

**Steps**:
1. Open Tab A and Tab B
2. In Tab A, trigger 5 different sync events
3. Observe notification panel in Tab B

**Expected Result**:
- Tab B notification panel shows all 5 sync notifications
- Notifications are properly timestamped
- Latest notification appears at top
- Max 10 notifications retained

**Status**: [ ] Pass / [ ] Fail

---

## Automated Test Cases (Playwright)

### E2E Test: Cross-Tab Sync

```typescript
import { test, expect } from '@playwright/test';

test.describe('Push Notification Cross-Tab Sync', () => {
  test('should sync push notification state across tabs', async ({ context }) => {
    // Open two tabs
    const pageA = await context.newPage();
    const pageB = await context.newPage();

    await pageA.goto('http://localhost:6260/dashboard');
    await pageB.goto('http://localhost:6260/dashboard');

    // Grant permission in both tabs
    await context.grantPermissions(['notifications']);

    // Enable in Tab A
    await pageA.locator('button[title*="브라우저 푸시 알림"]').click();
    await pageA.waitForTimeout(200);

    // Check Tab B synced
    const tabBButton = pageB.locator('button[title*="브라우저 푸시 알림"]');
    await expect(tabBButton).toHaveClass(/bg-green-500/);

    // Check notification appeared in Tab B
    const notification = pageB.locator('text=/다른 탭에서 브라우저 알림/');
    await expect(notification).toBeVisible();

    // Disable in Tab B
    await tabBButton.click();
    await pageB.waitForTimeout(200);

    // Check Tab A synced
    const tabAButton = pageA.locator('button[title*="브라우저 푸시 알림"]');
    await expect(tabAButton).not.toHaveClass(/bg-green-500/);

    await pageA.close();
    await pageB.close();
  });

  test('should handle rapid toggles without race conditions', async ({ context }) => {
    const pageA = await context.newPage();
    const pageB = await context.newPage();

    await pageA.goto('http://localhost:6260/dashboard');
    await pageB.goto('http://localhost:6260/dashboard');

    await context.grantPermissions(['notifications']);

    const button = pageA.locator('button[title*="브라우저 푸시 알림"]');

    // Rapid toggles
    for (let i = 0; i < 5; i++) {
      await button.click();
      await pageA.waitForTimeout(100);
    }

    // Wait for final state
    await pageA.waitForTimeout(500);

    // Check localStorage consistency
    const localStorageA = await pageA.evaluate(() =>
      localStorage.getItem('nco-push-enabled')
    );
    const localStorageB = await pageB.evaluate(() =>
      localStorage.getItem('nco-push-enabled')
    );

    expect(localStorageA).toBe(localStorageB);

    await pageA.close();
    await pageB.close();
  });

  test('should persist state across tab lifecycle', async ({ context }) => {
    const pageA = await context.newPage();
    await pageA.goto('http://localhost:6260/dashboard');
    await context.grantPermissions(['notifications']);

    // Enable notification
    await pageA.locator('button[title*="브라우저 푸시 알림"]').click();
    await pageA.waitForTimeout(200);

    // Close tab
    await pageA.close();

    // Open new tab
    const pageB = await context.newPage();
    await pageB.goto('http://localhost:6260/dashboard');

    // Check state persisted
    const button = pageB.locator('button[title*="브라우저 푸시 알림"]');
    await expect(button).toHaveClass(/bg-green-500/);

    await pageB.close();
  });
});
```

**Run command**:
```bash
npx playwright test tests/e2e/push-notification-sync.spec.ts --headed
```

---

## Performance Tests

### Test Case P1: Event Handler Overhead

**Objective**: Verify no performance degradation

**Steps**:
1. Open Tab A
2. In DevTools Performance tab, start recording
3. Toggle notification 10 times
4. Stop recording
5. Analyze

**Expected Result**:
- Each toggle < 10ms
- No memory leaks
- No long tasks (> 50ms)

**Status**: [ ] Pass / [ ] Fail

---

### Test Case P2: Multiple Tab Overhead

**Objective**: Verify performance with many tabs

**Steps**:
1. Open 10 tabs of dashboard
2. In Tab 1, toggle notification
3. Measure time for all tabs to sync

**Expected Result**:
- All tabs sync within 500ms
- No browser freezing
- CPU usage < 50%

**Status**: [ ] Pass / [ ] Fail

---

## Security Tests

### Test Case S1: Cross-Origin Isolation

**Objective**: Verify no sync across different origins

**Steps**:
1. Open Tab A: `http://localhost:6260/dashboard`
2. Open Tab B: `http://127.0.0.1:6260/dashboard` (different host)
3. Toggle in Tab A
4. Observe Tab B

**Expected Result**:
- Tab B does NOT receive storage event
- Tab B state unchanged
- No sync notification in Tab B

**Status**: [ ] Pass / [ ] Fail

---

### Test Case S2: localStorage Injection

**Objective**: Verify no XSS vulnerability

**Steps**:
1. Open Tab A
2. In DevTools, inject malicious value:
   ```javascript
   localStorage.setItem('nco-push-enabled', '<script>alert("XSS")</script>')
   ```
3. Open Tab B
4. Observe behavior

**Expected Result**:
- No alert() executed
- Tab B reads value as string
- No HTML rendering of injected code
- App continues to function normally

**Status**: [ ] Pass / [ ] Fail

---

## Browser Compatibility Tests

### Chrome
- [ ] Test Case 2 (Enable/Disable sync)
- [ ] Test Case 4 (Rapid toggle)
- [ ] Test Case 9 (Cleanup)

### Firefox
- [ ] Test Case 2 (Enable/Disable sync)
- [ ] Test Case 4 (Rapid toggle)
- [ ] Test Case 9 (Cleanup)

### Edge
- [ ] Test Case 2 (Enable/Disable sync)
- [ ] Test Case 4 (Rapid toggle)
- [ ] Test Case 9 (Cleanup)

### Safari (Optional)
- [ ] Test Case 2 (Enable/Disable sync)
- [ ] Test Case 4 (Rapid toggle)
- [ ] Test Case 9 (Cleanup)

---

## Regression Tests

### Test Case R1: Existing Functionality

**Objective**: Verify no breaking changes to existing features

**Steps**:
1. Test single-tab notification toggle (without opening second tab)
2. Test permission request flow
3. Test notification display
4. Test localStorage persistence

**Expected Result**:
- All existing features work as before
- No new console errors
- No UI glitches

**Status**: [ ] Pass / [ ] Fail

---

### Test Case R2: Other localStorage Keys

**Objective**: Verify no interference with other localStorage usage

**Steps**:
1. Open Tab A and Tab B
2. Modify other localStorage keys:
   ```javascript
   localStorage.setItem('nco-collapse-settings', '{"enabled":false}')
   ```
3. Observe push notification state

**Expected Result**:
- Push notification state unchanged
- Only `nco-push-enabled` triggers sync
- Other localStorage changes ignored

**Status**: [ ] Pass / [ ] Fail

---

## Bug Report Template

If any test fails, use this template:

```markdown
### Bug Report: [Test Case ID] - [Brief Description]

**Severity**: Critical / High / Medium / Low

**Environment**:
- Browser: [Chrome/Firefox/Edge/Safari]
- Version: [Version number]
- OS: [Windows/Mac/Linux]

**Steps to Reproduce**:
1. [Step 1]
2. [Step 2]
3. [Step 3]

**Expected Behavior**:
[What should happen]

**Actual Behavior**:
[What actually happened]

**Screenshots**:
[Attach screenshots if applicable]

**Console Errors**:
```
[Paste console errors]
```

**localStorage State**:
```
[Paste localStorage.getItem('nco-push-enabled')]
```

**Workaround**:
[If any workaround exists]
```

---

## Test Summary Report

| Test Category | Total | Passed | Failed | Skipped |
|---------------|-------|--------|--------|---------|
| Manual Tests | 10 | - | - | - |
| E2E Tests | 3 | - | - | - |
| Performance | 2 | - | - | - |
| Security | 2 | - | - | - |
| Compatibility | 4 | - | - | - |
| Regression | 2 | - | - | - |
| **TOTAL** | **23** | **-** | **-** | **-** |

---

## Sign-off

**Tested by**: _________________
**Date**: _________________
**Status**: ☐ Approved ☐ Needs Revision
**Notes**: _________________
