import { test } from '@playwright/test';

test('final redownload check', async ({ page }) => {
  // Clear cache and navigate
  await page.context().clearCookies();
  await page.goto('http://localhost:6260/web-downloader?t=' + Date.now());
  await page.waitForTimeout(3000);

  // Check for redownload button
  const redownloadBtns = await page.locator('button[title="다시 다운로드"]').count();
  console.log(`다시 다운로드 buttons found: ${redownloadBtns}`);

  // Screenshot
  await page.screenshot({ path: 'temp-ing/quick-action-final.png' });
  console.log('✅ Done');
});
