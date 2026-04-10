import { test, expect } from '@playwright/test';

test('Debug n8n iframe', async ({ page }) => {
  // Capture ALL console messages
  page.on('console', (msg) => {
    console.log(`[${msg.type().toUpperCase()}]`, msg.text());
  });

  // Capture page errors
  page.on('pageerror', (error) => {
    console.log('[PAGE ERROR]', error.message);
  });

  // Capture request failures
  page.on('requestfailed', (request) => {
    console.log('[REQUEST FAILED]', request.url(), request.failure()?.errorText);
  });

  // Navigate to workflow editor
  await page.goto('/workflow-editor');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);

  console.log('=== Clicking n8n tab ===');
  await page.locator('button:has-text("n8n 고급")').click();

  // Wait and capture what happens
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'temp-ing/n8n-debug-1.png' });

  // Check if iframe exists in DOM
  const iframeLocator = page.locator('iframe');
  const iframeCount = await iframeLocator.count();
  console.log('Iframe count in DOM:', iframeCount);

  if (iframeCount > 0) {
    const iframeSrc = await iframeLocator.first().getAttribute('src');
    console.log('Iframe src:', iframeSrc);
  }

  // Wait more for iframe to load
  await page.waitForTimeout(10000);
  await page.screenshot({ path: 'temp-ing/n8n-debug-2.png' });

  // Check what's visible
  const blockedVisible = await page
    .locator('text=iframe 임베딩이 차단')
    .isVisible()
    .catch(() => false);
  console.log('Blocked message visible:', blockedVisible);

  const loadingVisible = await page
    .locator('.animate-spin')
    .isVisible()
    .catch(() => false);
  console.log('Loading spinner visible:', loadingVisible);

  console.log('=== Test complete ===');
});
