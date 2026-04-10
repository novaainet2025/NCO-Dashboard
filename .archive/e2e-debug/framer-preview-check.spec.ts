import { test, expect } from '@playwright/test';

test('Check Framer preview after HTML generation', async ({ page }) => {
  test.setTimeout(60000);

  // Go to web downloader page
  await page.goto('http://localhost:6260/web-downloader');
  await page.waitForTimeout(3000);

  // Take screenshot of task list
  await page.screenshot({ path: 'temp-ing/framer-preview-1-tasklist.png', fullPage: true });

  // Click on neura.framer.ai task
  const neuraTask = page.locator('text=neura.framer.ai').first();
  if (await neuraTask.isVisible()) {
    await neuraTask.click();
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'temp-ing/framer-preview-2-selected.png', fullPage: true });
  }

  // Look for preview button
  const previewBtn = page
    .locator('button:has-text("미리보기"), button:has-text("Preview")')
    .first();
  if (await previewBtn.isVisible()) {
    await previewBtn.click();
    await page.waitForTimeout(3000);
    await page.screenshot({ path: 'temp-ing/framer-preview-3-preview-open.png', fullPage: true });
  }

  console.log('Preview check completed');
});
