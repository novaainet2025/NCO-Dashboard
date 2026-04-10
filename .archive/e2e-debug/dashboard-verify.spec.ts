import { test, expect } from '@playwright/test';

test.describe('Dashboard Verification', () => {
  test('capture dashboard with all stats', async ({ page }) => {
    await page.goto('http://localhost:6260/dashboard');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000);

    // Full page screenshot
    await page.screenshot({
      path: 'temp-ing/dashboard-verify-01-full.png',
      fullPage: true,
    });

    // Scroll down to see more content
    await page.evaluate(() => window.scrollBy(0, 500));
    await page.waitForTimeout(1000);

    await page.screenshot({
      path: 'temp-ing/dashboard-verify-02-scrolled.png',
      fullPage: true,
    });

    // Check for task list/table
    const taskElements = await page.locator('[class*="task"], [class*="Task"]').count();
    console.log(`Found ${taskElements} task elements`);

    // Check for stats/metrics
    const statsElements = await page
      .locator('[class*="stat"], [class*="Stat"], [class*="metric"], [class*="Metric"]')
      .count();
    console.log(`Found ${statsElements} stats elements`);

    // Check for charts
    const chartElements = await page
      .locator('[class*="chart"], [class*="Chart"], .recharts-wrapper, svg')
      .count();
    console.log(`Found ${chartElements} chart elements`);
  });

  test('capture task monitor section', async ({ page }) => {
    await page.goto('http://localhost:6260/dashboard');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Look for task monitor or recent tasks section
    const taskSection = page.locator('text=Task, text=작업, text=Recent').first();
    if (await taskSection.isVisible({ timeout: 3000 })) {
      await taskSection.scrollIntoViewIfNeeded();
      await page.waitForTimeout(1000);

      await page.screenshot({
        path: 'temp-ing/dashboard-verify-03-tasks.png',
        fullPage: true,
      });
    }
  });
});
