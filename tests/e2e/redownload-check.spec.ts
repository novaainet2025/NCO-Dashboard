import { test } from '@playwright/test';

test('check redownload button', async ({ page }) => {
  await page.goto('http://localhost:6260/web-downloader');

  // Wait for task cards to load
  await page.waitForSelector('.bg-card.rounded-lg.border.cursor-pointer', { timeout: 15000 });
  await page.waitForTimeout(2000);

  // Count buttons
  const redownloadBtns = await page.locator('button[title="다시 다운로드"]').count();
  console.log(`다시 다운로드 buttons: ${redownloadBtns}`);

  // Get all quick action button titles
  const quickBtns = await page.locator('.border-t.border-gray-700\\/50 button[title]').all();
  console.log(`Quick action buttons per card:`);
  for (const btn of quickBtns.slice(0, 7)) {
    const title = await btn.getAttribute('title');
    console.log(`  - ${title}`);
  }

  await page.screenshot({ path: 'temp-ing/quick-action-check.png' });
});
