/**
 * Framer Runtime Loading Check
 *
 * Verifies that Framer runtime JS is properly loaded and executed
 */
import { test, expect } from '@playwright/test';

test.describe('Framer Runtime Loading', () => {
  const taskId = 'dl-1766487349509-4y80d7i';

  test('should load Framer runtime JS files', async ({ page }) => {
    const jsLoadedPromises: string[] = [];

    // Monitor network requests for JS files
    page.on('response', (response) => {
      const url = response.url();
      if (url.includes('.mjs') || url.includes('.js')) {
        jsLoadedPromises.push(url);
      }
    });

    await page.goto(`http://localhost:6260/api/downloader/preview?taskId=${taskId}`);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000);

    console.log('Loaded JS files:', jsLoadedPromises.length);
    jsLoadedPromises.forEach((url) => {
      const filename = url.split('/').pop()?.split('?')[0] || url;
      console.log(`  - ${filename}`);
    });

    // Check for Framer global objects
    const framerExists = await page.evaluate(() => {
      return {
        framer: typeof (window as any).Framer !== 'undefined',
        react: typeof (window as any).React !== 'undefined',
        framerMotion: typeof (window as any).__framer_importFromPackage__ !== 'undefined',
        lenis: typeof (window as any).Lenis !== 'undefined',
      };
    });

    console.log('Global objects:', framerExists);

    // Check for console errors
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(msg.text());
      }
    });

    await page.waitForTimeout(1000);

    if (errors.length > 0) {
      console.log('Console errors:', errors);
    } else {
      console.log('No console errors detected');
    }
  });

  test('compare original vs downloaded site', async ({ page, context }) => {
    // Original site
    const originalPage = await context.newPage();
    await originalPage.goto('https://cryptix.framer.website/', { waitUntil: 'networkidle' });
    await originalPage.waitForTimeout(2000);
    await originalPage.screenshot({ path: 'temp-ing/framer-original-site.png', fullPage: false });
    await originalPage.close();

    // Downloaded site preview
    await page.goto(`http://localhost:6260/api/downloader/preview?taskId=${taskId}`);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'temp-ing/framer-downloaded-site.png', fullPage: false });

    console.log('Screenshots saved for comparison:');
    console.log('  - Original: temp-ing/framer-original-site.png');
    console.log('  - Downloaded: temp-ing/framer-downloaded-site.png');
  });
});
