import { test } from '@playwright/test';

test('find recent tasks section', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  
  await page.goto('http://localhost:6260/dashboard');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(3000);

  // Scroll to bottom
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(2000);

  await page.screenshot({
    path: 'temp-ing/dashboard-recent-tasks-section.png'
  });

  // Check for task table content
  const tableContent = await page.locator('table tbody tr').count();
  console.log('Task rows in table:', tableContent);
});
