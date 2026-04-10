import { test, expect } from '@playwright/test';

test.describe('Infinite Studio Comparison', () => {
  test('compare original vs downloaded', async ({ page }) => {
    // 1. Original site screenshot
    console.log('Loading original site...');
    await page.goto('https://infinite-studio-webflow-template.webflow.io/', {
      waitUntil: 'networkidle',
      timeout: 60000,
    });

    // Wait for animations to settle
    await page.waitForTimeout(3000);

    await page.screenshot({
      path: 'temp-ing/compare-1-original.png',
      fullPage: false,
    });
    console.log('Original screenshot saved');

    // 2. Downloaded site screenshot
    console.log('Loading downloaded site...');
    await page.goto('http://localhost:6260/api/downloader/preview/dl-1766555486125-9813wtf', {
      waitUntil: 'networkidle',
      timeout: 60000,
    });

    // Wait for animations to settle
    await page.waitForTimeout(3000);

    await page.screenshot({
      path: 'temp-ing/compare-2-downloaded.png',
      fullPage: false,
    });
    console.log('Downloaded screenshot saved');

    // 3. Check console errors in downloaded version
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(msg.text());
      }
    });

    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);

    console.log('Console errors:', errors.length > 0 ? errors : 'None');

    // 4. Check if key elements are visible
    const heroVisible = await page
      .locator('.hero-section')
      .isVisible()
      .catch(() => false);
    const navVisible = await page
      .locator('.navbar')
      .isVisible()
      .catch(() => false);
    const imagesLoaded = await page.evaluate(() => {
      const images = document.querySelectorAll('img');
      let loaded = 0;
      images.forEach((img) => {
        if (img.complete && img.naturalHeight > 0) loaded++;
      });
      return { total: images.length, loaded };
    });

    console.log('Hero visible:', heroVisible);
    console.log('Nav visible:', navVisible);
    console.log('Images:', imagesLoaded);
  });
});
