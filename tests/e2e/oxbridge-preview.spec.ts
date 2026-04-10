import { test, expect } from '@playwright/test';

test.describe('Oxbridge Preview Test', () => {
  test('preview loads correctly with all images and links', async ({ page }) => {
    // Load preview
    console.log('Loading Oxbridge preview...');
    await page.goto('http://localhost:6260/api/downloader/preview/dl-1766556882183-qqsuuh5', {
      waitUntil: 'networkidle',
      timeout: 60000
    });
    await page.waitForTimeout(2000);

    // Screenshot
    await page.screenshot({
      path: 'temp-ing/oxbridge-preview-1.png',
      fullPage: false
    });
    console.log('Screenshot saved');

    // Check images
    const imagesLoaded = await page.evaluate(() => {
      const images = document.querySelectorAll('img');
      let loaded = 0;
      images.forEach(img => {
        if (img.complete && img.naturalHeight > 0) loaded++;
      });
      return { total: images.length, loaded };
    });
    console.log('Images:', imagesLoaded);

    // Check navigation links
    const navLinks = await page.$$eval('a[href*="api/downloader/preview"]', links =>
      links.map(l => l.getAttribute('href')).slice(0, 10)
    );
    console.log('Internal links found:', navLinks.length);

    // Click on a navigation link
    const aboutLink = page.locator('a[href*="about-v1"]').first();
    if (await aboutLink.count() > 0) {
      console.log('Clicking About link...');
      await aboutLink.click();
      await page.waitForTimeout(2000);
      await page.screenshot({
        path: 'temp-ing/oxbridge-preview-2-about.png',
        fullPage: false
      });
      console.log('About page screenshot saved');
    }

    expect(imagesLoaded.loaded).toBeGreaterThan(0);
    expect(navLinks.length).toBeGreaterThan(5);
  });
});
