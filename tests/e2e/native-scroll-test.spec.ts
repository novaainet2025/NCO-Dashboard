import { test, expect } from '@playwright/test';

test('Verify native scroll works', async ({ page }) => {
  const taskId = 'dl-1766654062748-l6h89kz';

  console.log('=== Testing Native Scroll ===');

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`http://localhost:6260/api/downloader/preview?taskId=${taskId}`, {
    timeout: 30000,
    waitUntil: 'networkidle',
  });
  await page.waitForTimeout(2000);

  // Check initial state
  const initialState = await page.evaluate(() => {
    const html = document.documentElement;
    const body = document.body;
    return {
      scrollY: window.scrollY,
      documentHeight: document.documentElement.scrollHeight,
      viewportHeight: window.innerHeight,
      htmlOverflow: getComputedStyle(html).overflow,
      htmlOverflowY: getComputedStyle(html).overflowY,
      bodyOverflow: getComputedStyle(body).overflow,
      bodyOverflowY: getComputedStyle(body).overflowY,
      bodyPosition: getComputedStyle(body).position,
      hasLenisClass: html.classList.contains('lenis'),
      hasForceScrollCSS: !!document.getElementById('nco-force-scroll-css'),
    };
  });

  console.log('Initial state:', JSON.stringify(initialState, null, 2));

  // Try mouse wheel scroll
  console.log('\\nAttempting mouse wheel scroll...');
  await page.mouse.move(720, 450);
  for (let i = 0; i < 5; i++) {
    await page.mouse.wheel(0, 200);
    await page.waitForTimeout(100);
  }
  await page.waitForTimeout(500);

  const afterWheel = await page.evaluate(() => window.scrollY);
  console.log('After mouse wheel:', afterWheel);

  // Try keyboard scroll
  console.log('\\nAttempting keyboard scroll...');
  await page.keyboard.press('PageDown');
  await page.waitForTimeout(300);
  await page.keyboard.press('PageDown');
  await page.waitForTimeout(300);

  const afterKeyboard = await page.evaluate(() => window.scrollY);
  console.log('After keyboard:', afterKeyboard);

  // Try programmatic scroll
  console.log('\\nAttempting programmatic scroll...');
  await page.evaluate(() => window.scrollTo(0, 1000));
  await page.waitForTimeout(300);

  const afterProgrammatic = await page.evaluate(() => window.scrollY);
  console.log('After programmatic:', afterProgrammatic);

  // Screenshot at current position
  await page.screenshot({ path: 'temp-ing/native-scroll-result.png' });

  // Final check
  const scrollWorked = afterWheel > 0 || afterKeyboard > 0 || afterProgrammatic > 0;
  console.log('\\n=== Results ===');
  console.log('Wheel scroll Y:', afterWheel);
  console.log('Keyboard scroll Y:', afterKeyboard);
  console.log('Programmatic scroll Y:', afterProgrammatic);
  console.log('Any scroll worked:', scrollWorked);
  console.log('Lenis disabled:', !initialState.hasLenisClass);
  console.log('Force scroll CSS applied:', initialState.hasForceScrollCSS);

  expect(scrollWorked).toBe(true);
  expect(afterProgrammatic).toBeGreaterThan(0);
});
