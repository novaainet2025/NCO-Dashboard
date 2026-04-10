import { test } from '@playwright/test';

test('verify redownload icon added', async ({ page }) => {
  await page.goto('http://localhost:6260/web-downloader');
  await page.waitForTimeout(2000);

  // Check for redownload button
  const redownloadBtns = await page.locator('button[title="다시 다운로드"]').count();
  console.log(`다시 다운로드 buttons: ${redownloadBtns}`);

  // Screenshot
  await page.screenshot({
    path: 'temp-ing/quick-action-redownload.png',
    fullPage: false,
  });

  console.log('✅ Screenshot saved');
});
