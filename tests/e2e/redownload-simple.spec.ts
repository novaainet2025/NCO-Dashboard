import { test } from '@playwright/test';

test('simple redownload check', async ({ page }) => {
  await page.goto('http://localhost:6260/web-downloader');
  await page.waitForTimeout(4000);

  // List all button titles
  const buttons = await page.locator('button[title]').all();
  const titles = new Set<string>();
  for (const btn of buttons) {
    const title = await btn.getAttribute('title');
    if (title) titles.add(title);
  }
  console.log('All button titles found:', [...titles].join(', '));

  // Screenshot
  await page.screenshot({ path: 'temp-ing/quick-action-simple.png' });
});
