import { test } from '@playwright/test';

test('check console errors', async ({ page }) => {
  const errors: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(msg.text());
    }
  });

  page.on('pageerror', (err) => {
    errors.push('PAGE ERROR: ' + err.message);
  });

  await page.goto('http://localhost:6260/dashboard');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(5000);

  // Scroll to bottom
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(2000);

  console.log('Total errors:', errors.length);
  errors.slice(0, 10).forEach((e, i) => console.log(`Error ${i + 1}:`, e.substring(0, 200)));
});
