import { test, expect } from '@playwright/test';

test('verify tasks page shows data', async ({ page }) => {
  await page.goto('http://localhost:6260/tasks');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(3000);

  // Screenshot
  await page.screenshot({
    path: 'temp-ing/tasks-page-verify.png',
    fullPage: true,
  });

  // Count visible task rows
  const taskRows = await page.locator('table tbody tr').count();
  console.log('Task rows found:', taskRows);
});
