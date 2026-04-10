import { test } from '@playwright/test';

test('complete dashboard with tasks', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  
  await page.goto('http://localhost:6260/dashboard');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(5000);

  // Scroll to bottom to see Recent Tasks
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(2000);

  await page.screenshot({
    path: 'temp-ing/dashboard-complete-bottom.png'
  });

  // Check for Recent Tasks section
  const recentTasks = await page.locator('text=Recent Tasks').first().isVisible();
  console.log('Recent Tasks visible:', recentTasks);

  // Count task items (look for the task row class)
  const taskItems = await page.locator('[class*="bg-gray-700"]').count();
  console.log('Task items with bg-gray-700:', taskItems);

  // Full page screenshot
  await page.screenshot({
    path: 'temp-ing/dashboard-complete-full.png',
    fullPage: true
  });
});
