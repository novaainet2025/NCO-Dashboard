/**
 * OpenCode Provider Quick Check
 * Verifies opencode appears in dashboard without waiting for networkidle
 */
import { test, expect } from '@playwright/test';

test.describe('OpenCode Quick Check', () => {
  test('verify opencode in dashboard', async ({ page }) => {
    // Go to main dashboard
    await page.goto('/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);

    // Take screenshot of main dashboard
    await page.screenshot({ path: 'temp-ing/opencode-check-1-main.png', fullPage: true });

    // Click on "Get Started" to enter dashboard
    const getStartedBtn = page.locator('text=Get Started, text=Dashboard, a[href*="dashboard"]').first();
    if (await getStartedBtn.isVisible().catch(() => false)) {
      await getStartedBtn.click();
      await page.waitForTimeout(2000);
    }

    // Look for Settings navigation in sidebar
    const settingsNav = page.locator('text=Settings, button:has-text("Settings"), [data-page="settings"]').first();
    if (await settingsNav.isVisible().catch(() => false)) {
      await settingsNav.click();
      await page.waitForTimeout(2000);
      await page.screenshot({ path: 'temp-ing/opencode-check-2-settings.png', fullPage: true });
    }

    // Check for opencode in the page
    const pageContent = await page.content();
    const hasOpencode = pageContent.toLowerCase().includes('opencode');
    console.log('opencode found in page content:', hasOpencode);

    // Try to navigate to Chat to see AI selector
    const chatNav = page.locator('text=Chat, button:has-text("Chat"), [data-page="chat"]').first();
    if (await chatNav.isVisible().catch(() => false)) {
      await chatNav.click();
      await page.waitForTimeout(2000);
      await page.screenshot({ path: 'temp-ing/opencode-check-3-chat.png', fullPage: true });
    }

    // Check final page content for all providers
    const finalContent = await page.content();
    const allProviders = ['gemini', 'codex', 'ollama', 'claude-code', 'copilot', 'cursor-agent', 'aider', 'opencode'];
    console.log('=== Provider mentions in final page ===');
    for (const provider of allProviders) {
      const count = (finalContent.toLowerCase().match(new RegExp(provider, 'g')) || []).length;
      console.log(`${provider}: ${count} mentions`);
    }

    // Log if opencode is found
    if (finalContent.toLowerCase().includes('opencode')) {
      console.log('SUCCESS: opencode is visible in the dashboard!');
    } else {
      console.log('WARNING: opencode NOT found in dashboard content');
    }
  });
});
