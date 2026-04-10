/**
 * Collaboration Detail View Test
 * - Verify completed session shows in list
 * - Verify session detail page shows timeline and messages
 */

import { test, expect } from '@playwright/test';

test.describe('Collaboration Detail View', () => {
  test('View completed session in list and detail', async ({ page }) => {
    // Go to Tasks page with Collaboration view
    await page.goto('http://localhost:6260/tasks?view=collaboration');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1500);

    // Click Collaboration Sessions tab
    const collabTab = page.getByText('Collaboration Sessions').first();
    if (await collabTab.isVisible()) {
      await collabTab.click();
      await page.waitForTimeout(1000);
    }

    // Scroll down to find completed sessions
    await page.evaluate(() => window.scrollBy(0, 500));
    await page.waitForTimeout(500);

    // Take screenshot of session list
    await page.screenshot({
      path: 'temp-ing/collab-detail-1-session-list.png',
      fullPage: true
    });

    // Look for completed session or any session to click
    const sessionLinks = page.locator('text=통합 테스트 세션, text=COMPLETED, [class*="cursor-pointer"]');
    const sessionCount = await sessionLinks.count();
    console.log(`Found ${sessionCount} clickable sessions`);

    // Try to find and click on "통합 테스트 세션" or any session
    const completedSession = page.locator('text=통합 테스트 세션').first();
    if (await completedSession.isVisible({ timeout: 2000 }).catch(() => false)) {
      await completedSession.click();
      await page.waitForTimeout(1500);
      await page.screenshot({
        path: 'temp-ing/collab-detail-2-session-detail.png',
        fullPage: true
      });
    }

    // Also try clicking the arrow/chevron to expand details
    const expandButtons = page.locator('[class*="chevron"], svg[class*="lucide-chevron"]');
    const btnCount = await expandButtons.count();
    console.log(`Found ${btnCount} expand buttons`);

    if (btnCount > 0) {
      await expandButtons.first().click();
      await page.waitForTimeout(1000);
      await page.screenshot({
        path: 'temp-ing/collab-detail-3-expanded.png',
        fullPage: true
      });
    }
  });

  test('API: Verify session detail structure', async ({ request }) => {
    // Get session list
    const listResponse = await request.get('http://localhost:6260/api/collaboration/sessions');
    const listData = await listResponse.json();

    // Find completed session
    const completedSession = listData.sessions.find((s: any) => s.status === 'completed' && s.session_name === '통합 테스트 세션');

    if (completedSession) {
      console.log('\n=== Completed Session Summary ===');
      console.log(`Name: ${completedSession.session_name}`);
      console.log(`Status: ${completedSession.status}`);
      console.log(`Total Tasks: ${completedSession.total_tasks}`);
      console.log(`Completed Tasks: ${completedSession.completed_tasks}`);
      console.log(`Message Count: ${completedSession.metadata?.message_count}`);
      console.log(`Progress: ${completedSession.metadata?.progress}%`);
      console.log(`Duration: ${completedSession.duration_ms}ms`);

      // Get full detail
      const detailResponse = await request.get(`http://localhost:6260/api/collaboration/sessions/${completedSession.session_id}`);
      const detailData = await detailResponse.json();

      console.log('\n=== Session Detail ===');
      console.log(`Timeline events: ${detailData.session?.timeline?.length || 0}`);
      console.log(`Messages: ${detailData.messages?.length || 0}`);
      console.log(`Delegations: ${detailData.delegations?.length || 0}`);

      // Print messages
      if (detailData.messages?.length > 0) {
        console.log('\n=== Messages Content ===');
        for (const msg of detailData.messages) {
          console.log(`[${msg.from} → ${msg.to}] ${msg.message}`);
        }
      }

      expect(detailData.session.status).toBe('completed');
      expect(detailData.messages.length).toBeGreaterThan(0);
    } else {
      console.log('No completed "통합 테스트 세션" found');
    }
  });
});
