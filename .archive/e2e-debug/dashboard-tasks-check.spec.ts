import { test, expect } from '@playwright/test';

test('check dashboard for task table', async ({ page }) => {
  await page.goto('http://localhost:6260/dashboard');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(5000);

  // Get page height
  const pageHeight = await page.evaluate(() => document.body.scrollHeight);
  console.log('Page height:', pageHeight);

  // Scroll down in steps
  for (let i = 0; i < 5; i++) {
    await page.evaluate((step) => window.scrollTo(0, step * 500), i);
    await page.waitForTimeout(500);
  }

  // Full page screenshot
  await page.screenshot({
    path: 'temp-ing/dashboard-tasks-check.png',
    fullPage: true,
  });

  // Check for Recent Tasks text
  const recentTasksText = await page
    .locator('text=Recent Tasks, text=View All Tasks')
    .first()
    .isVisible()
    .catch(() => false);
  console.log('Recent Tasks section visible:', recentTasksText);

  // Check for table
  const tableVisible = await page
    .locator('table')
    .first()
    .isVisible()
    .catch(() => false);
  console.log('Table visible:', tableVisible);
});
