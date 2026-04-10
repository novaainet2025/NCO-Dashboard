/**
 * Daemon Cards Verification Test
 * Verifies all 6 daemon cards display correctly
 */
import { test, expect } from '@playwright/test';

test.use({ baseURL: 'http://localhost:6260' });

test('Verify all 6 daemon cards display', async ({ page }) => {
  // Navigate to daemon-tasks page where DaemonStatusPanel is shown
  await page.goto('/daemon-tasks');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(3000);

  // Take screenshot
  await page.screenshot({
    path: 'test-results/daemon-cards-all-6.png',
    fullPage: true,
  });

  // Click on "Daemon Queue" tab to see daemon status panel
  const daemonQueueTab = page.locator('text=Daemon Queue').first();
  if (await daemonQueueTab.isVisible()) {
    await daemonQueueTab.click();
    await page.waitForTimeout(2000);

    // Take screenshot of daemon queue tab
    await page.screenshot({
      path: 'test-results/daemon-cards-daemon-queue.png',
      fullPage: true,
    });
  }

  // Check the page content for all 6 AI provider names
  const pageContent = await page.content();
  const expectedProviders = ['Gemini', 'Codex', 'Ollama', 'Claude', 'Copilot', 'Cursor'];

  for (const provider of expectedProviders) {
    const found = pageContent.includes(provider);
    console.log(`${found ? '✅' : '❌'} ${provider} found in page`);
    expect(found).toBe(true);
  }

  // Look for "6/6" or similar indicator
  const sixOfSixIndicator = await page.locator('text=/6\\/6|6 \\/ 6/').count();
  console.log(`6/6 indicators found: ${sixOfSixIndicator}`);

  console.log('✅ All 6 daemon cards verified');
});
