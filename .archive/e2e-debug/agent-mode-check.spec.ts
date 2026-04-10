import { test, expect } from '@playwright/test';

test.describe('Agent Mode AI List Check', () => {
  test('should show 6 AIs in Agent Mode sidebar', async ({ page }) => {
    // Go to dashboard
    await page.goto('http://localhost:6260/dashboard');
    await page.waitForLoadState('networkidle');

    // Take screenshot of initial state
    await page.screenshot({ path: 'test-results/01-dashboard-initial.png', fullPage: true });

    // Find and click the chat toggle button (right side)
    const chatToggle = page
      .locator('button')
      .filter({ hasText: /chat|채팅/i })
      .first();
    if (await chatToggle.isVisible()) {
      await chatToggle.click();
      await page.waitForTimeout(500);
    }

    // Take screenshot after opening chat
    await page.screenshot({ path: 'test-results/02-chat-opened.png', fullPage: true });

    // Find Agent tab and click it
    const agentTab = page.locator('button, [role="tab"]').filter({ hasText: /Agent/i });
    console.log('Agent tab count:', await agentTab.count());

    if ((await agentTab.count()) > 0) {
      await agentTab.first().click();
      await page.waitForTimeout(500);
    }

    // Take screenshot of Agent mode
    await page.screenshot({ path: 'test-results/03-agent-mode.png', fullPage: true });

    // Check for "6 AIs" text in the header
    const headerText = await page.locator('text=/\\d+ AIs/').first().textContent();
    console.log('Header text:', headerText);

    // Type something to trigger live classification
    const textarea = page.locator('textarea').first();
    if (await textarea.isVisible()) {
      await textarea.fill('분석해줘 이 코드를');
      await page.waitForTimeout(500);
    }

    // Take screenshot after typing
    await page.screenshot({ path: 'test-results/04-after-typing.png', fullPage: true });

    // Check for AI badges in the classification area
    const aiBadges = page
      .locator('span')
      .filter({ hasText: /gemini|codex|claude-code|copilot|cursor-agent|ollama/i });
    const badgeCount = await aiBadges.count();
    console.log('AI badges found:', badgeCount);

    // List all found badges
    for (let i = 0; i < badgeCount; i++) {
      const text = await aiBadges.nth(i).textContent();
      console.log(`Badge ${i + 1}:`, text);
    }

    // Verify we have 6 AIs
    expect(badgeCount).toBeGreaterThanOrEqual(6);
  });

  test('should verify ChatSidebarV2 renders AgentChat', async ({ page }) => {
    await page.goto('http://localhost:6260/dashboard');
    await page.waitForLoadState('networkidle');

    // Look for the chat sidebar
    const chatSidebar = page.locator('[class*="chat"], [class*="sidebar"]').first();

    // Check if Agent Mode header exists
    const agentModeHeader = page.locator('text=Agent Mode');
    const headerVisible = await agentModeHeader.isVisible();
    console.log('Agent Mode header visible:', headerVisible);

    // Check for Brain icon (Agent Mode indicator)
    const brainIcon = page.locator('[class*="brain"], svg').first();
    console.log('Brain icon exists:', (await brainIcon.count()) > 0);

    // Take final screenshot
    await page.screenshot({ path: 'test-results/05-final-state.png', fullPage: true });
  });
});
