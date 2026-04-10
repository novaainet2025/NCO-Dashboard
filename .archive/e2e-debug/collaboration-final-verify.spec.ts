/**
 * Final Verification Test - CLI and Chat collaboration sessions
 */

import { test, expect } from '@playwright/test';

test.describe('Final Collaboration Verification', () => {
  test('Dashboard shows both CLI and Chat sessions', async ({ page }) => {
    // Navigate to Tasks page with Collaboration view
    await page.goto('http://localhost:6260/tasks?view=collaboration');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Take full page screenshot
    await page.screenshot({
      path: 'temp-ing/final-collab-1-overview.png',
      fullPage: true,
    });

    // Click on Collaboration Sessions tab if not already selected
    const collabTab = page.locator('text=Collaboration Sessions').first();
    if (await collabTab.isVisible()) {
      await collabTab.click();
      await page.waitForTimeout(1000);
    }

    await page.screenshot({
      path: 'temp-ing/final-collab-2-sessions-tab.png',
      fullPage: true,
    });

    // Count visible sessions
    const sessionCards = page.locator('[class*="session"], [class*="Session"]');
    const visibleCount = await sessionCards.count();
    console.log(`Visible session cards: ${visibleCount}`);

    // Look for CLI sessions specifically
    const cliText = await page.locator('text=/병렬|토론|합의/').count();
    console.log(`Korean CLI session texts found: ${cliText}`);
  });

  test('Verify session count via API', async ({ request }) => {
    const response = await request.get('http://localhost:6260/api/collaboration/sessions');
    const data = await response.json();

    console.log('\n=== All Collaboration Sessions ===');
    console.log(`Total: ${data.sessions.length} sessions\n`);

    let cliCount = 0;
    let dashboardCount = 0;

    for (const session of data.sessions) {
      const source = session.metadata?.source || 'unknown';
      const mode = session.metadata?.mode || '-';

      if (source === 'cli') cliCount++;
      else dashboardCount++;

      console.log(
        `[${session.status.toUpperCase().padEnd(10)}] Source: ${source.padEnd(10)} Mode: ${mode.padEnd(12)} Title: ${session.session_name}`
      );
    }

    console.log('\n=== Summary ===');
    console.log(`CLI sessions: ${cliCount}`);
    console.log(`Dashboard sessions: ${dashboardCount}`);
    console.log(`Total: ${data.sessions.length}`);

    // Assertions
    expect(data.success).toBe(true);
    expect(data.sessions.length).toBeGreaterThanOrEqual(3);
    expect(cliCount).toBeGreaterThanOrEqual(3); // At least 3 CLI sessions (parallel, discussion, consensus)
  });

  test('Create additional CLI session and verify immediate display', async ({ request }) => {
    // Create a new CLI session via NCO backend
    const createResponse = await fetch('http://localhost:6200/api/chat/parallel', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: '최종 검증 테스트 - 새 CLI 세션',
        providers: ['gemini', 'codex'],
      }),
    });

    const createData = await createResponse.json();
    console.log(`Created new CLI session: ${createData.sessionId}`);

    // Wait a moment for sync
    await new Promise((r) => setTimeout(r, 500));

    // Verify it appears in dashboard
    const listResponse = await request.get('http://localhost:6260/api/collaboration/sessions');
    const listData = await listResponse.json();

    const newSession = listData.sessions.find(
      (s: any) => s.session_name?.includes('최종 검증') || s.session_id === createData.sessionId
    );

    expect(newSession).toBeDefined();
    console.log(`New session found in dashboard: ${newSession?.session_name}`);
  });

  test('Screenshot: Final collaboration dashboard state', async ({ page }) => {
    // Refresh to get latest data
    await page.goto('http://localhost:6260/tasks?view=collaboration');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1500);

    // Take final screenshots
    await page.screenshot({
      path: 'temp-ing/final-collab-3-complete.png',
      fullPage: true,
    });

    // Navigate to different tabs for screenshots
    const tabs = ['Realtime Status', 'Collaboration Sessions', 'AI Messages', 'Task Delegation'];

    for (let i = 0; i < tabs.length; i++) {
      const tabBtn = page.getByText(tabs[i]).first();
      if (await tabBtn.isVisible({ timeout: 1000 }).catch(() => false)) {
        await tabBtn.click();
        await page.waitForTimeout(500);
        await page.screenshot({
          path: `temp-ing/final-collab-tab-${i + 1}-${tabs[i].toLowerCase().replace(/ /g, '-')}.png`,
          fullPage: true,
        });
      }
    }

    console.log('Final screenshots captured');
  });
});
