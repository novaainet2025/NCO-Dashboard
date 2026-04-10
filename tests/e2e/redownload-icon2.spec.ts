import { test } from '@playwright/test';

test('verify redownload icon with hard refresh', async ({ page }) => {
  // Force hard refresh with cache bypass
  await page.goto('http://localhost:6260/web-downloader', { waitUntil: 'networkidle' });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(3000);

  // Check all quick action buttons
  const allButtons = await page.locator('.mt-3.pt-3.border-t button').count();
  console.log(`Total quick action buttons per card: ${allButtons}`);

  // Check specifically for RotateCcw icon (the new redownload button)
  const redownloadBtns = await page.locator('button[title="다시 다운로드"]').count();
  console.log(`다시 다운로드 buttons: ${redownloadBtns}`);

  // List all button titles in first card
  const firstCardButtons = page
    .locator('.bg-card.rounded-lg.border.cursor-pointer')
    .first()
    .locator('button');
  const count = await firstCardButtons.count();
  console.log(`First card has ${count} buttons`);

  for (let i = 0; i < count; i++) {
    const title = await firstCardButtons.nth(i).getAttribute('title');
    console.log(`  Button ${i}: ${title}`);
  }

  // Screenshot
  await page.screenshot({
    path: 'temp-ing/quick-action-redownload2.png',
    fullPage: false,
  });

  console.log('✅ Screenshot saved');
});
