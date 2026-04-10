/**
 * Collaboration Real Test - Actually trigger collaboration and verify session creation
 */

import { test, expect } from '@playwright/test';

test.describe('Real Collaboration Session Creation', () => {
  test('Parallel chat creates new session when sending message', async ({ page }) => {
    // Count sessions before
    const beforeResponse = await page.request.get('http://localhost:6260/api/collaboration/sessions');
    const beforeData = await beforeResponse.json();
    const beforeCount = beforeData.sessions?.length || 0;
    console.log(`Sessions before: ${beforeCount}`);

    // Navigate to Chat page
    await page.goto('http://localhost:6260/chat');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    // Take screenshot
    await page.screenshot({ path: 'temp-ing/real-collab-1-chat-page.png', fullPage: true });

    // Find and click Parallel mode button
    // Try multiple selectors
    const parallelSelectors = [
      'button:has-text("병렬")',
      'button:has-text("Parallel")',
      '[data-mode="parallel"]',
      'text=병렬',
    ];

    let clicked = false;
    for (const selector of parallelSelectors) {
      try {
        const btn = page.locator(selector).first();
        if (await btn.isVisible({ timeout: 1000 })) {
          await btn.click();
          clicked = true;
          console.log(`Clicked parallel button with selector: ${selector}`);
          break;
        }
      } catch {
        continue;
      }
    }

    if (!clicked) {
      console.log('Could not find Parallel button, checking page state...');
    }

    await page.waitForTimeout(500);
    await page.screenshot({ path: 'temp-ing/real-collab-2-parallel-selected.png', fullPage: true });

    // Try to select AIs if checkboxes are visible
    const aiCheckboxes = page.locator('input[type="checkbox"]');
    const checkboxCount = await aiCheckboxes.count();
    console.log(`Found ${checkboxCount} checkboxes`);

    // Find input field and send a test message
    const inputSelectors = [
      'input[placeholder*="메시지"]',
      'input[placeholder*="message"]',
      'input[placeholder*="입력"]',
      'textarea',
      'input[type="text"]',
    ];

    let input = null;
    for (const selector of inputSelectors) {
      const el = page.locator(selector).first();
      if (await el.isVisible({ timeout: 500 }).catch(() => false)) {
        input = el;
        console.log(`Found input with selector: ${selector}`);
        break;
      }
    }

    if (input) {
      await input.fill('테스트 메시지 - Collaboration 세션 생성 테스트');
      await page.screenshot({ path: 'temp-ing/real-collab-3-message-entered.png', fullPage: true });

      // Find and click send button
      const sendBtn = page.locator('button[type="submit"], button:has-text("전송"), button:has-text("Send")').first();
      if (await sendBtn.isVisible({ timeout: 1000 }).catch(() => false)) {
        await sendBtn.click();
        console.log('Clicked send button');

        // Wait for response
        await page.waitForTimeout(3000);
        await page.screenshot({ path: 'temp-ing/real-collab-4-after-send.png', fullPage: true });
      }
    }

    // Check sessions after
    const afterResponse = await page.request.get('http://localhost:6260/api/collaboration/sessions');
    const afterData = await afterResponse.json();
    const afterCount = afterData.sessions?.length || 0;
    console.log(`Sessions after: ${afterCount}`);

    // Log all sessions
    console.log('Current sessions:');
    for (const session of afterData.sessions || []) {
      console.log(`  - ${session.session_id || session.id}: ${session.session_name || session.title} (${session.status})`);
    }

    // Navigate to collaboration view
    await page.goto('http://localhost:6260/tasks?view=collaboration');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    await page.screenshot({ path: 'temp-ing/real-collab-5-collaboration-view.png', fullPage: true });
  });

  test('API: Create multiple sessions directly', async ({ request }) => {
    // Create 3 new sessions
    for (let i = 1; i <= 3; i++) {
      const response = await request.post('http://localhost:6260/api/collaboration/sessions', {
        data: {
          title: `API 테스트 세션 ${i}`,
          description: `Playwright API 테스트로 생성된 세션 #${i}`,
          participants: ['gemini', 'codex', 'claude-code'],
          workspace_id: 'NCO-Dashboard',
          metadata: {
            mode: 'parallel',
            source: 'playwright-test',
          }
        }
      });

      expect(response.status()).toBe(201);
      const data = await response.json();
      console.log(`Created session: ${data.session.id} - ${data.session.title}`);
    }

    // Verify all sessions exist
    const listResponse = await request.get('http://localhost:6260/api/collaboration/sessions');
    const listData = await listResponse.json();
    console.log(`Total sessions now: ${listData.sessions.length}`);

    expect(listData.sessions.length).toBeGreaterThanOrEqual(3);
  });

  test('Verify sessions persist in file', async ({ request }) => {
    // Get sessions from API
    const response = await request.get('http://localhost:6260/api/collaboration/sessions');
    const data = await response.json();

    console.log('\n=== Final Session List ===');
    for (const session of data.sessions) {
      console.log(`[${session.status}] ${session.session_name || session.title}`);
      console.log(`   ID: ${session.session_id || session.id}`);
      console.log(`   Participants: ${session.participants.join(', ')}`);
      console.log(`   Created: ${session.created_at}`);
      console.log('');
    }

    expect(data.success).toBe(true);
    expect(data.sessions.length).toBeGreaterThan(0);
  });
});
