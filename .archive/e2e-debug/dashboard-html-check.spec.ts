import { test } from '@playwright/test';

test('check dashboard html', async ({ page }) => {
  await page.goto('http://localhost:6260/dashboard');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(3000);

  const html = await page.content();

  // Find the Recent Tasks section
  const recentTasksIndex = html.indexOf('Recent Tasks');
  if (recentTasksIndex > -1) {
    console.log('Recent Tasks found at index:', recentTasksIndex);
    // Get surrounding HTML
    const start = Math.max(0, recentTasksIndex - 100);
    const end = Math.min(html.length, recentTasksIndex + 500);
    console.log('Surrounding HTML:', html.substring(start, end));
  }

  // Check for loading spinner
  console.log(
    'Has LoadingSpinner:',
    html.includes('LoadingSpinner') || html.includes('animate-spin')
  );

  // Check total page content size
  console.log('Total HTML length:', html.length);
});
