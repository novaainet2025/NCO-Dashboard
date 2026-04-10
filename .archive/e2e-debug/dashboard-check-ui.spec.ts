import { test } from '@playwright/test';

test('check dashboard UI', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 4000 });

  await page.goto('http://localhost:6260/dashboard');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(5000);

  await page.screenshot({
    path: 'temp-ing/dashboard-ui-check.png',
    fullPage: true,
  });

  // Check for chart elements
  const charts = await page.locator('.recharts-wrapper, svg[class*="chart"]').count();
  console.log('Chart elements found:', charts);

  // Check for Performance Analytics
  const perfAnalytics = await page.locator('text=Performance Analytics').count();
  console.log('Performance Analytics sections:', perfAnalytics);

  // Check for AI Performance Leaderboard
  const leaderboard = await page.locator('text=AI Performance Leaderboard').count();
  console.log('AI Performance Leaderboard:', leaderboard);
});
