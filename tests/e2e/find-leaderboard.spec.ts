import { test } from '@playwright/test';

test('find leaderboard in html', async ({ page }) => {
  await page.goto('http://localhost:6260/dashboard');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(5000);

  const html = await page.content();
  
  console.log('Has AI Performance Leaderboard:', html.includes('AI Performance Leaderboard'));
  console.log('Has Performance Analytics:', html.includes('Performance Analytics'));
  console.log('Has Trophy icon:', html.includes('Trophy') || html.includes('trophy'));
  console.log('Has BarChart3:', html.includes('BarChart3') || html.includes('bar-chart'));
  console.log('HTML length:', html.length);

  // Check for Suspense fallback
  console.log('Has LoadingSpinner:', html.includes('LoadingSpinner') || html.includes('animate-spin'));
});
