import { test } from '@playwright/test';

test('wallettemplate hero verify', async ({ page }) => {
  const localUrl = 'http://localhost:6260/api/downloader/preview?taskId=dl-1766645024572-7vnxg3n';

  await page.goto(localUrl, { timeout: 30000 });
  await page.waitForTimeout(3000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(1000);

  const heroH1 = await page.locator('h1:has-text("Reimagine")').first();
  const isVisible = await heroH1.isVisible().catch(() => false);
  console.log('Hero H1 visible:', isVisible);

  const hiddenJqs = await page.locator('.hidden-jqs9bc').first();
  const displayStyle = await hiddenJqs
    .evaluate((el) => getComputedStyle(el).display)
    .catch(() => 'error');
  console.log('hidden-jqs9bc display at 1440px:', displayStyle);

  const pageText = await page.textContent('body');
  console.log('Reimagine in page:', pageText?.includes('Reimagine'));

  await page.screenshot({ path: 'temp-ing/wallettemplate-hero-verify.png', fullPage: false });
});
