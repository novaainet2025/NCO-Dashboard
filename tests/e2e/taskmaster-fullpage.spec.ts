import { test, expect } from '@playwright/test';

test('capture full Task Master page with all sections', async ({ page }) => {
  await page.goto('http://localhost:6260/tasks?view=taskmaster');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(3000);

  // Set viewport to capture more content
  await page.setViewportSize({ width: 1920, height: 2400 });
  await page.waitForTimeout(1000);

  // Scroll to bottom and back to ensure all content is loaded
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(500);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(500);

  // Take full page screenshot
  await page.screenshot({
    path: 'temp-ing/taskmaster-fullpage-all-sections.png',
    fullPage: true
  });

  // Also take viewport sections
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  await page.screenshot({
    path: 'temp-ing/taskmaster-top.png'
  });

  await page.evaluate(() => window.scrollTo(0, 600));
  await page.waitForTimeout(300);
  await page.screenshot({
    path: 'temp-ing/taskmaster-middle.png'
  });

  await page.evaluate(() => window.scrollTo(0, 1200));
  await page.waitForTimeout(300);
  await page.screenshot({
    path: 'temp-ing/taskmaster-bottom.png'
  });

  console.log('Screenshots captured successfully');
});
