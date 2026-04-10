import { test } from '@playwright/test';

test('final dashboard verification', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 2000 });

  await page.goto('http://localhost:6260/dashboard');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(5000);

  // Full page screenshot
  await page.screenshot({
    path: 'temp-ing/dashboard-final-01-full.png',
    fullPage: true,
  });

  // Check for Recent Tasks section
  const recentTasksVisible = await page.locator('text=Recent Tasks').first().isVisible();
  console.log('Recent Tasks section visible:', recentTasksVisible);

  // Count task items
  const taskItems = await page.locator('.bg-gray-700\\/50').count();
  console.log('Task items found:', taskItems);

  // Check stats
  const statsText = await page.locator('text=Total Tasks').first().isVisible();
  console.log('Stats visible:', statsText);
});
