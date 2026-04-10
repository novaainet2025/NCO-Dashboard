import { test, expect } from '@playwright/test';

test.describe('NCO Status Bar', () => {
  test('should display NCO status bar in header', async ({ page }) => {
    // Navigate to Dashboard
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(3000);

    // Screenshot: Initial dashboard with status bar
    await page.screenshot({
      path: 'test-results/nco-statusbar-01-initial.png',
      fullPage: true
    });

    // Check for status bar elements
    const statusBar = page.locator('.relative').filter({ has: page.locator('text=/Gateway|WS|Workers/i') }).first();

    // Wait for status data to load
    await page.waitForTimeout(2000);

    // Screenshot: After status loads
    await page.screenshot({
      path: 'test-results/nco-statusbar-02-loaded.png',
      fullPage: true
    });

    // Check page content for status indicators
    const pageContent = await page.content();

    // Verify status elements exist
    const hasGateway = pageContent.includes('Gateway') || pageContent.includes('Server');
    const hasWorkers = pageContent.includes('Workers') || pageContent.includes('Activity');

    console.log('Status bar elements found:');
    console.log('- Gateway indicator:', hasGateway);
    console.log('- Workers indicator:', hasWorkers);

    // Verify health API is being called
    const healthResponse = await page.evaluate(async () => {
      const res = await fetch('/api/health');
      return res.ok;
    });

    console.log('Health API response OK:', healthResponse);

    // Click on status bar to expand (if compact mode)
    const compactStatusBar = page.locator('.bg-muted\\/50.rounded-full').first();
    if (await compactStatusBar.isVisible()) {
      await compactStatusBar.click();
      await page.waitForTimeout(500);

      // Screenshot: Expanded status
      await page.screenshot({
        path: 'test-results/nco-statusbar-03-expanded.png',
        fullPage: true
      });
    }

    // Final screenshot
    await page.screenshot({
      path: 'test-results/nco-statusbar-04-final.png',
      fullPage: true
    });
  });

  test('should show real-time worker status', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(5000); // Wait for status to update

    // Check worker count in status bar
    const workerStatus = await page.evaluate(async () => {
      const res = await fetch('/api/health');
      const data = await res.json();
      return data.details?.workers || { running: 0, active: 0 };
    });

    console.log('Worker status from API:', workerStatus);

    // Screenshot
    await page.screenshot({
      path: 'test-results/nco-statusbar-05-workers.png',
      fullPage: true
    });

    // Verify workers are running
    expect(workerStatus.running).toBeGreaterThan(0);
  });
});
