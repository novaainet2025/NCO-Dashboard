import { test } from '@playwright/test';

test('final dashboard test', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 2000 });
  
  await page.goto('http://localhost:6260/dashboard');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(5000);

  await page.screenshot({
    path: 'temp-ing/dashboard-final-test.png',
    fullPage: true
  });

  // Check for our inline Recent Tasks
  const inlineRecentTasks = await page.locator('text=/Recent Tasks \\(\\d+\\)/').count();
  console.log('Inline Recent Tasks (with count):', inlineRecentTasks);

  // Check for task cards (bg-gray-700/50)
  const taskCards = await page.locator('.bg-gray-700\\/50').count();
  console.log('Task cards found:', taskCards);

  // Check Total Tasks stat
  const totalTasks = await page.locator('text=Total Tasks').isVisible();
  console.log('Total Tasks visible:', totalTasks);
});
