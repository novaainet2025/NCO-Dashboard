import { test } from '@playwright/test';

test('check console errors', async ({ page }) => {
  const consoleMessages: string[] = [];
  
  page.on('console', msg => {
    if (msg.type() === 'error') {
      consoleMessages.push(msg.text());
    }
  });
  
  page.on('pageerror', error => {
    consoleMessages.push('Page error: ' + error.message);
  });

  await page.goto('http://localhost:6260/dashboard');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(3000);

  console.log('Console errors:', consoleMessages.length);
  consoleMessages.forEach(msg => console.log(' -', msg.substring(0, 200)));
});
