import { test } from '@playwright/test';

test('deep scroll dashboard', async ({ page }) => {
  await page.goto('http://localhost:6260/dashboard');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(3000);

  // Get full page height
  const bodyHeight = await page.evaluate(() => document.body.scrollHeight);
  const viewportHeight = await page.evaluate(() => window.innerHeight);
  console.log('Body height:', bodyHeight, 'Viewport:', viewportHeight);

  // Screenshot at different scroll positions
  await page.screenshot({ path: 'temp-ing/dash-scroll-0.png' });
  
  await page.evaluate(() => window.scrollTo(0, 500));
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'temp-ing/dash-scroll-500.png' });
  
  await page.evaluate(() => window.scrollTo(0, 1000));
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'temp-ing/dash-scroll-1000.png' });
  
  await page.evaluate(() => window.scrollTo(0, 2000));
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'temp-ing/dash-scroll-2000.png' });
  
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'temp-ing/dash-scroll-bottom.png' });

  // Check for task table text
  const html = await page.content();
  console.log('Has Recent Tasks:', html.includes('Recent Tasks'));
  console.log('Has TaskTable:', html.includes('TaskTable') || html.includes('task-table'));
  console.log('Has FilterProvider:', html.includes('FilterProvider'));
});
