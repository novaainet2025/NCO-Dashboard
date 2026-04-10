import { test } from '@playwright/test';

test('find actual JS URLs', async ({ page }) => {
  const jsRequests: string[] = [];

  page.on('request', (req) => {
    if (req.url().endsWith('.mjs')) {
      jsRequests.push(req.url());
    }
  });

  await page.goto('https://wallettemplate.framer.website/', { timeout: 30000 });
  await page.waitForTimeout(5000);

  console.log('=== JS Module URLs ===');
  jsRequests.forEach((url) => console.log(url));
});
