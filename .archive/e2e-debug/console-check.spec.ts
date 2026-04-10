import { test, expect } from '@playwright/test';

test('Check console errors', async ({ page }) => {
  const consoleMessages: string[] = [];
  const consoleErrors: string[] = [];

  page.on('console', (msg) => {
    consoleMessages.push('[' + msg.type() + '] ' + msg.text());
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });

  page.on('pageerror', (error) => {
    consoleErrors.push('PAGE ERROR: ' + error.message);
  });

  await page.goto('http://localhost:6260/workspace-analyzer', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(5000);

  console.log('\n=== Console Messages ===');
  consoleMessages.forEach((m) => console.log(m));

  console.log('\n=== Console Errors ===');
  consoleErrors.forEach((e) => console.log(e));

  // Take screenshot
  await page.screenshot({ path: '/tmp/console-check.png', fullPage: true });

  // Check page content
  const bodyText = await page.textContent('body');
  console.log('\n=== Body Text Length ===');
  console.log(bodyText?.length || 0);
});
