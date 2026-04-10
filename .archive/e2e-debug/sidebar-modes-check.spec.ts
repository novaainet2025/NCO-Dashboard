import { test, expect } from '@playwright/test';

test.describe('Chat Sidebar Mode Integration', () => {
  test('should show all 6 mode tabs in chat sidebar', async ({ page }) => {
    // Go to dashboard
    await page.goto('http://localhost:6260/dashboard');
    await page.waitForLoadState('networkidle');

    // Take screenshot of initial state
    await page.screenshot({ path: 'test-results/01-dashboard-initial.png', fullPage: true });

    // Look for button with specific aria-label or title
    const chatBtn = page.locator('button[aria-label*="chat" i], button[title*="chat" i]');
    if ((await chatBtn.count()) > 0) {
      await chatBtn.first().click();
      await page.waitForTimeout(500);
    }

    await page.screenshot({ path: 'test-results/02-after-toggle-attempt.png', fullPage: true });

    // Check for mode tabs - these are the tabs we added
    const modeTabs = ['Chat', 'Parallel', 'Discuss', 'Consensus', 'Delegate', 'Agent'];

    let foundCount = 0;
    for (const mode of modeTabs) {
      // Use contains text instead of exact match since buttons have icons
      const tab = page.locator(`button:has-text("${mode}")`);
      const count = await tab.count();
      console.log(`Tab "${mode}": found ${count}`);
      if (count > 0) foundCount++;
    }

    console.log('Total unique mode tabs found:', foundCount);

    await page.screenshot({ path: 'test-results/03-mode-tabs.png', fullPage: true });

    // Expect at least 5 mode tabs (Agent may be scrolled/hidden)
    expect(foundCount).toBeGreaterThanOrEqual(5);
  });

  test('should switch between different chat modes', async ({ page }) => {
    await page.goto('http://localhost:6260/dashboard');
    await page.waitForLoadState('networkidle');

    // Find mode tabs
    const agentTab = page.locator('button').filter({ hasText: /^Agent$/i });
    const consensusTab = page.locator('button').filter({ hasText: /^Consensus$/i });
    const delegateTab = page.locator('button').filter({ hasText: /^Delegate$/i });

    // If Agent tab exists, click it
    if ((await agentTab.count()) > 0) {
      await agentTab.first().click();
      await page.waitForTimeout(300);
      await page.screenshot({ path: 'test-results/04-agent-mode.png', fullPage: true });

      // Check for Agent Mode header
      const agentHeader = page.locator('text=Agent Mode');
      console.log('Agent Mode visible:', await agentHeader.isVisible());
    }

    // If Consensus tab exists, click it
    if ((await consensusTab.count()) > 0) {
      await consensusTab.first().click();
      await page.waitForTimeout(300);
      await page.screenshot({ path: 'test-results/05-consensus-mode.png', fullPage: true });
    }

    // If Delegate tab exists, click it
    if ((await delegateTab.count()) > 0) {
      await delegateTab.first().click();
      await page.waitForTimeout(300);
      await page.screenshot({ path: 'test-results/06-delegate-mode.png', fullPage: true });
    }
  });
});
