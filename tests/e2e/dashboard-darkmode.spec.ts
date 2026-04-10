import { test } from '@playwright/test';

test('dashboard dark mode check', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 4000 });
  
  await page.goto('http://localhost:6260/dashboard');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(6000);

  await page.screenshot({
    path: 'temp-ing/dashboard-darkmode.png',
    fullPage: true
  });

  // Check for charts
  const charts = await page.locator('.recharts-wrapper').count();
  console.log('Charts found:', charts);

  // Check for AI Leaderboard
  const leaderboard = await page.locator('text=AI Performance Leaderboard').count();
  console.log('Leaderboard sections:', leaderboard);

  // Check for Performance Analytics
  const perfAnalytics = await page.locator('text=Performance Analytics').count();
  console.log('Performance Analytics:', perfAnalytics);
});
