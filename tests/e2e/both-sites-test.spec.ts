import { test, expect } from '@playwright/test';

test.describe('Both Sites Preview Test', () => {
  test('Oxbridge preview works correctly', async ({ page }) => {
    await page.goto('http://localhost:6260/api/downloader/preview/dl-1766556882183-qqsuuh5', {
      waitUntil: 'networkidle',
      timeout: 60000
    });
    await page.waitForTimeout(2000);

    await page.screenshot({ path: 'temp-ing/both-1-oxbridge.png', fullPage: false });

    const images = await page.evaluate(() => {
      const imgs = document.querySelectorAll('img');
      let loaded = 0;
      imgs.forEach(img => { if (img.complete && img.naturalHeight > 0) loaded++; });
      return { total: imgs.length, loaded };
    });

    console.log('Oxbridge images:', images);
    expect(images.loaded).toBeGreaterThan(5);
  });

  test('Infinite Studio preview works correctly', async ({ page }) => {
    await page.goto('http://localhost:6260/api/downloader/preview/dl-1766555486125-9813wtf', {
      waitUntil: 'networkidle',
      timeout: 60000
    });
    await page.waitForTimeout(2000);

    await page.screenshot({ path: 'temp-ing/both-2-infinite.png', fullPage: false });

    const images = await page.evaluate(() => {
      const imgs = document.querySelectorAll('img');
      let loaded = 0;
      imgs.forEach(img => { if (img.complete && img.naturalHeight > 0) loaded++; });
      return { total: imgs.length, loaded };
    });

    console.log('Infinite images:', images);
    expect(images.loaded).toBeGreaterThan(5);
  });
});
