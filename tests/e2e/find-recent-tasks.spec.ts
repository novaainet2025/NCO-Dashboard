import { test } from '@playwright/test';

test('find recent tasks section', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  
  await page.goto('http://localhost:6260/dashboard');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(5000);

  // Find Recent Tasks element and scroll to it
  const recentTasks = page.locator('text=Recent Tasks').first();
  
  if (await recentTasks.isVisible({ timeout: 5000 })) {
    await recentTasks.scrollIntoViewIfNeeded();
    await page.waitForTimeout(1000);
    
    await page.screenshot({
      path: 'temp-ing/recent-tasks-section.png'
    });
    
    console.log('Recent Tasks found and scrolled to');
  } else {
    console.log('Recent Tasks NOT visible');
  }

  // Get bounding box of Recent Tasks section
  const box = await recentTasks.boundingBox();
  console.log('Recent Tasks position:', box);
});
