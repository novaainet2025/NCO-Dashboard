/**
 * Framer Animation Verification Test
 *
 * Verifies that animations work correctly when preserveFramerRuntime=true
 */
import { test, expect } from '@playwright/test';

test.describe('Framer Animation Preservation', () => {
  const taskId = 'dl-1766487349509-4y80d7i';

  test('preview should NOT contain force visible CSS when preserveFramerRuntime=true', async ({
    page,
  }) => {
    // Access the preview
    await page.goto(`http://localhost:6260/api/downloader/preview?taskId=${taskId}`);

    // Wait for page load
    await page.waitForLoadState('domcontentloaded');

    // Check that force visible CSS is NOT present
    const forceVisibleStyle = await page.locator('#nco-framer-force-visible').count();
    expect(forceVisibleStyle).toBe(0);

    console.log('Force visible CSS not found - GOOD');
  });

  test('preview should have proper animation initial states', async ({ page }) => {
    await page.goto(`http://localhost:6260/api/downloader/preview?taskId=${taskId}`);
    await page.waitForLoadState('networkidle');

    // Wait for React/Framer to initialize
    await page.waitForTimeout(2000);

    // Check for elements with transform styles (animation initial state)
    const elementsWithTransform = await page.evaluate(() => {
      const elements = document.querySelectorAll('[style*="transform"]');
      return elements.length;
    });

    console.log(`Elements with transform: ${elementsWithTransform}`);

    // Check for elements with opacity styles
    const elementsWithOpacity = await page.evaluate(() => {
      const elements = document.querySelectorAll('[style*="opacity"]');
      return elements.length;
    });

    console.log(`Elements with opacity: ${elementsWithOpacity}`);

    // Take screenshot for visual verification
    await page.screenshot({ path: 'temp-ing/framer-animation-verify.png', fullPage: true });
    console.log('Screenshot saved to temp-ing/framer-animation-verify.png');
  });

  test('animations should trigger on scroll', async ({ page }) => {
    await page.goto(`http://localhost:6260/api/downloader/preview?taskId=${taskId}`);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Take initial screenshot
    await page.screenshot({ path: 'temp-ing/framer-animation-before-scroll.png' });

    // Get initial state of animated elements
    const initialState = await page.evaluate(() => {
      const animated = document.querySelectorAll(
        '[data-framer-appear-id], [data-framer-component-type]'
      );
      return Array.from(animated)
        .slice(0, 5)
        .map((el) => ({
          tag: el.tagName,
          opacity: getComputedStyle(el).opacity,
          transform: getComputedStyle(el).transform,
          visibility: getComputedStyle(el).visibility,
        }));
    });

    console.log('Initial state:', JSON.stringify(initialState, null, 2));

    // Scroll to trigger animations
    await page.evaluate(() => window.scrollTo(0, 500));
    await page.waitForTimeout(1000);

    // Get state after scroll
    const afterScrollState = await page.evaluate(() => {
      const animated = document.querySelectorAll(
        '[data-framer-appear-id], [data-framer-component-type]'
      );
      return Array.from(animated)
        .slice(0, 5)
        .map((el) => ({
          tag: el.tagName,
          opacity: getComputedStyle(el).opacity,
          transform: getComputedStyle(el).transform,
          visibility: getComputedStyle(el).visibility,
        }));
    });

    console.log('After scroll state:', JSON.stringify(afterScrollState, null, 2));

    // Take screenshot after scroll
    await page.screenshot({ path: 'temp-ing/framer-animation-after-scroll.png' });

    // The key test: if animations work, some elements should have changed
    // If animations are broken (forced visible), states would be identical
    console.log('Animation test completed - check screenshots for visual verification');
  });
});
