import { test } from '@playwright/test';

test('scroll to recent tasks', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  
  await page.goto('http://localhost:6260/dashboard');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(5000);

  // Find Recent Tasks with count pattern
  const recentTasksWithCount = page.locator('h2:has-text("Recent Tasks")').first();
  
  if (await recentTasksWithCount.isVisible({ timeout: 3000 }).catch(() => false)) {
    await recentTasksWithCount.scrollIntoViewIfNeeded();
    await page.waitForTimeout(1000);
    
    await page.screenshot({ path: 'temp-ing/scroll-to-tasks.png' });
    
    const text = await recentTasksWithCount.textContent();
    console.log('Recent Tasks header:', text);
  } else {
    console.log('Recent Tasks header not found, scrolling to bottom');
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(1000);
    await page.screenshot({ path: 'temp-ing/scroll-to-tasks.png' });
  }

  // Check for task items in the page
  const html = await page.content();
  const hasCompletedIcon = html.includes('text-green-400');
  const hasFailedIcon = html.includes('text-red-400');
  console.log('Has completed icon:', hasCompletedIcon);
  console.log('Has failed icon:', hasFailedIcon);
});
