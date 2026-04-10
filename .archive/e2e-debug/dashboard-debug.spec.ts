import { test } from '@playwright/test';

test('debug dashboard', async ({ page }) => {
  const errors: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(msg.text());
    }
  });

  page.on('pageerror', (error) => {
    errors.push('PAGE ERROR: ' + error.message);
  });

  await page.goto('http://localhost:6260/dashboard');
  await page.waitForTimeout(5000);

  await page.screenshot({ path: 'temp-ing/dashboard-debug-now.png', fullPage: true });

  console.log('Errors found:', errors.length);
  errors.forEach((e, i) => console.log(`Error ${i + 1}:`, e.substring(0, 300)));

  // Check if main content is visible
  const bodyText = await page.locator('body').innerText();
  console.log('Body text length:', bodyText.length);
  console.log('First 500 chars:', bodyText.substring(0, 500));
});
