import { test } from '@playwright/test';

test('huge viewport dashboard', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 4000 });
  
  await page.goto('http://localhost:6260/dashboard');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(5000);

  await page.screenshot({
    path: 'temp-ing/dashboard-huge.png',
    fullPage: true
  });

  // Check for Recent Tasks with task items
  const recentTasksCount = await page.locator('text=Recent Tasks').count();
  console.log('Recent Tasks sections:', recentTasksCount);
  
  // Check task count display
  const taskCountText = await page.locator('text=/Recent Tasks \\(\\d+\\)/').textContent().catch(() => 'not found');
  console.log('Task count text:', taskCountText);
});
