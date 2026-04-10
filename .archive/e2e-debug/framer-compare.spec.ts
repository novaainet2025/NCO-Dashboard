import { test, expect } from '@playwright/test';

test('Compare downloaded Framer site with original', async ({ page, browser }) => {
  test.setTimeout(60000);

  // Screenshot downloaded site (localhost:3000)
  await page.goto('http://localhost:3000');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'temp-ing/framer-compare-1-downloaded.png', fullPage: true });

  // Screenshot original site
  const originalPage = await browser.newPage();
  await originalPage.goto('https://neura.framer.ai/');
  await originalPage.waitForLoadState('networkidle');
  await originalPage.waitForTimeout(3000);
  await originalPage.screenshot({ path: 'temp-ing/framer-compare-2-original.png', fullPage: true });

  // Take viewport-sized screenshots for better comparison
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.screenshot({ path: 'temp-ing/framer-compare-3-downloaded-viewport.png' });

  await originalPage.setViewportSize({ width: 1280, height: 800 });
  await originalPage.screenshot({ path: 'temp-ing/framer-compare-4-original-viewport.png' });

  await originalPage.close();

  console.log('Comparison screenshots taken');
});
