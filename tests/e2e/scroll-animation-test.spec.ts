import { test, expect } from '@playwright/test';

test('Verify scroll and animation functionality', async ({ page, context }) => {
  const taskId = 'dl-1766654062748-l6h89kz'; // Latest with GSAP + Spring animations

  console.log('=== Testing Scroll & Animation ===');
  console.log('Task ID:', taskId);

  // 1. Load local preview
  console.log('\n1. Loading local preview...');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`http://localhost:6260/api/downloader/preview?taskId=${taskId}`, {
    timeout: 30000,
    waitUntil: 'networkidle',
  });
  await page.waitForTimeout(3000);

  // 2. Check initial visibility
  console.log('\n2. Checking initial visibility...');
  const heroVisible = await page.locator('h1').first().isVisible();
  const heroOpacity = await page.evaluate(() => {
    const h1 = document.querySelector('h1');
    return h1 ? getComputedStyle(h1).opacity : null;
  });
  console.log('   Hero visible:', heroVisible);
  console.log('   Hero opacity:', heroOpacity);

  // 3. Test scroll functionality
  console.log('\n3. Testing scroll functionality...');
  const initialScrollY = await page.evaluate(() => window.scrollY);
  console.log('   Initial scrollY:', initialScrollY);

  // Try to scroll down
  await page.evaluate(() => window.scrollTo(0, 500));
  await page.waitForTimeout(500);
  const afterScrollY = await page.evaluate(() => window.scrollY);
  console.log('   After scroll attempt scrollY:', afterScrollY);

  // Mouse wheel scroll test
  await page.mouse.wheel(0, 300);
  await page.waitForTimeout(500);
  const afterWheelY = await page.evaluate(() => window.scrollY);
  console.log('   After wheel scroll scrollY:', afterWheelY);

  const scrollWorks = afterScrollY > 0 || afterWheelY > 0;
  console.log('   Scroll works:', scrollWorks);

  // 4. Check body overflow style
  console.log('\n4. Checking body overflow style...');
  const bodyOverflow = await page.evaluate(() => {
    const body = document.body;
    const html = document.documentElement;
    return {
      bodyOverflowY: getComputedStyle(body).overflowY,
      bodyPosition: getComputedStyle(body).position,
      htmlHeight: getComputedStyle(html).height,
      bodyHeight: getComputedStyle(body).height,
      lenisClass: html.classList.contains('lenis'),
    };
  });
  console.log('   Body styles:', JSON.stringify(bodyOverflow));

  // 5. Check NCO polyfill loaded
  console.log('\n5. Checking NCO polyfill...');
  const ncoLoaded = await page.evaluate(() => {
    return {
      hasNcoScript: !!document.querySelector('#nco-framer-polyfill'),
      hasNcoStyles: !!document.querySelector('#nco-animation-keyframes'),
      ncoForceVisible: document.documentElement.classList.contains('nco-force-visible'),
      // Check if Lenis is available
      lenisAvailable: typeof (window as any).Lenis !== 'undefined',
      ncoLenisInstance: !!(window as any).__ncoLenis,
      // Check if GSAP is available
      gsapAvailable: typeof (window as any).gsap !== 'undefined',
      scrollTriggerAvailable: typeof (window as any).ScrollTrigger !== 'undefined',
    };
  });
  console.log('   NCO state:', JSON.stringify(ncoLoaded, null, 2));

  // 6. Screenshot before scroll
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'temp-ing/scroll-test-top.png', fullPage: false });

  // 7. Scroll to bottom and screenshot
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'temp-ing/scroll-test-bottom.png', fullPage: false });

  const finalScrollY = await page.evaluate(() => window.scrollY);
  console.log('\n6. Final scrollY:', finalScrollY);

  // 8. Check animations
  console.log('\n7. Checking animations...');
  const animationState = await page.evaluate(() => {
    const animatedElements = document.querySelectorAll('[data-framer-appear-id]');
    const withAnimation = Array.from(animatedElements).filter((el) => {
      const style = getComputedStyle(el);
      return style.animation !== 'none' || style.animationName !== 'none';
    });
    return {
      totalAppearElements: animatedElements.length,
      elementsWithAnimation: withAnimation.length,
    };
  });
  console.log('   Animation state:', JSON.stringify(animationState));

  // Results
  console.log('\n=== Results Summary ===');
  console.log('Hero visible:', heroVisible);
  console.log('Hero opacity is 1:', heroOpacity === '1');
  console.log('Scroll works:', scrollWorks);
  console.log('NCO polyfill loaded:', ncoLoaded.hasNcoScript);
  console.log('Body overflow-y:', bodyOverflow.bodyOverflowY);
  console.log('Screenshots saved to temp-ing/');

  // Assertions
  expect(heroVisible).toBe(true);
  expect(heroOpacity).toBe('1');
  expect(ncoLoaded.hasNcoScript).toBe(true);
  // Scroll should work (either direct scroll or after attempting)
  expect(finalScrollY).toBeGreaterThan(0);
});
