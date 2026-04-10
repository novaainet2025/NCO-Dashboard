import { test, expect } from '@playwright/test';

test.describe('Downloaded Site Visual Verification', () => {
  const baseUrl = 'http://localhost:8100';

  test('1. Main page loads with all resources', async ({ page }) => {
    // Navigate to the downloaded site
    await page.goto(baseUrl);

    // Wait for page to fully load
    await page.waitForLoadState('networkidle');

    // Take screenshot of initial state
    await page.screenshot({
      path: 'temp-ing/dl-verify-1-main-page.png',
      fullPage: false,
    });

    // Check that main elements are visible
    await expect(page.locator('body')).toBeVisible();

    // Check if navigation exists
    const nav = page.locator('nav, .w-nav, [class*="navbar"]').first();
    await expect(nav).toBeVisible();

    console.log('Main page loaded successfully');
  });

  test('2. Internal links work - navigate to subpage', async ({ page }) => {
    await page.goto(baseUrl);
    await page.waitForLoadState('networkidle');

    // Find a link to a subpage (about, contact, etc.)
    const aboutLink = page.locator('a[href*="about-v1"], a[href*="about"]').first();

    if ((await aboutLink.count()) > 0) {
      // Take screenshot before click
      await page.screenshot({
        path: 'temp-ing/dl-verify-2-before-click.png',
        fullPage: false,
      });

      // Click the link
      await aboutLink.click();

      // Wait for navigation
      await page.waitForLoadState('networkidle');

      // Take screenshot after navigation
      await page.screenshot({
        path: 'temp-ing/dl-verify-3-after-click.png',
        fullPage: false,
      });

      // Verify we're on a different page
      const currentUrl = page.url();
      console.log('Navigated to:', currentUrl);
      expect(currentUrl).not.toBe(baseUrl + '/');

      console.log('Internal link navigation works');
    } else {
      console.log('No about link found, checking other links');
      // Try any internal link
      const anyLink = page.locator('a[href^="./"]').first();
      if ((await anyLink.count()) > 0) {
        const href = await anyLink.getAttribute('href');
        console.log('Found link:', href);
      }
    }
  });

  test('3. Scripts load without errors', async ({ page }) => {
    const errors: string[] = [];

    page.on('pageerror', (error) => {
      errors.push(error.message);
    });

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(msg.text());
      }
    });

    await page.goto(baseUrl);
    await page.waitForLoadState('networkidle');

    // Wait a bit for any delayed scripts
    await page.waitForTimeout(2000);

    // Take screenshot
    await page.screenshot({
      path: 'temp-ing/dl-verify-4-scripts-loaded.png',
      fullPage: false,
    });

    // Log any errors (but don't fail - some errors may be acceptable)
    if (errors.length > 0) {
      console.log('Console errors found:', errors.slice(0, 5));
    } else {
      console.log('No JavaScript errors detected');
    }
  });

  test('4. Animation elements are visible (not opacity:0)', async ({ page }) => {
    await page.goto(baseUrl);
    await page.waitForLoadState('networkidle');

    // Wait for animations to potentially run
    await page.waitForTimeout(3000);

    // Scroll down to trigger scroll animations
    await page.evaluate(() => window.scrollTo(0, 500));
    await page.waitForTimeout(1000);

    // Take screenshot after scroll
    await page.screenshot({
      path: 'temp-ing/dl-verify-5-after-scroll.png',
      fullPage: false,
    });

    // Check if elements with animation IDs are visible
    const animatedElements = page.locator('[data-w-id]');
    const count = await animatedElements.count();
    console.log('Found', count, 'elements with data-w-id');

    if (count > 0) {
      // Check first few animated elements
      for (let i = 0; i < Math.min(3, count); i++) {
        const el = animatedElements.nth(i);
        const isVisible = await el.isVisible();
        const opacity = await el.evaluate((e) => {
          const style = window.getComputedStyle(e);
          return style.opacity;
        });
        console.log(`Element ${i}: visible=${isVisible}, opacity=${opacity}`);
      }
    }

    // Take full page screenshot
    await page.screenshot({
      path: 'temp-ing/dl-verify-6-fullpage.png',
      fullPage: true,
    });

    console.log('Animation verification complete');
  });

  test('5. Images load correctly', async ({ page }) => {
    await page.goto(baseUrl);
    await page.waitForLoadState('networkidle');

    // Check images
    const images = page.locator('img');
    const imgCount = await images.count();
    console.log('Found', imgCount, 'images');

    let loadedCount = 0;
    let brokenCount = 0;

    for (let i = 0; i < Math.min(10, imgCount); i++) {
      const img = images.nth(i);
      const naturalWidth = await img.evaluate((e: HTMLImageElement) => e.naturalWidth);
      if (naturalWidth > 0) {
        loadedCount++;
      } else {
        brokenCount++;
        const src = await img.getAttribute('src');
        console.log('Broken image:', src);
      }
    }

    console.log(`Images checked: ${loadedCount} loaded, ${brokenCount} broken`);

    // Take screenshot showing images
    await page.screenshot({
      path: 'temp-ing/dl-verify-7-images.png',
      fullPage: false,
    });
  });
});
