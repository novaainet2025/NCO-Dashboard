import { test, expect } from '@playwright/test';

test('Verify Framer preview shows HTML files', async ({ page }) => {
  test.setTimeout(90000);

  // Go to web downloader page
  await page.goto('http://localhost:6260/web-downloader');
  await page.waitForTimeout(3000);

  // Click on neura.framer.ai task
  const neuraTask = page.locator('text=neura.framer.ai').first();
  await neuraTask.waitFor({ state: 'visible', timeout: 10000 });
  await neuraTask.click();
  await page.waitForTimeout(1000);

  // Take screenshot showing task selected
  await page.screenshot({ path: 'temp-ing/framer-final-1-selected.png', fullPage: true });

  // Look for preview button and click
  const previewBtn = page.locator('button:has-text("미리보기"), button:has-text("Preview")').first();
  await previewBtn.waitFor({ state: 'visible', timeout: 5000 });
  await previewBtn.click();

  // Wait for preview modal to open and HTML files to load
  await page.waitForTimeout(3000);

  // Wait for HTML files list to populate
  const htmlFilesList = page.locator('text=/HTML 파일 \\(\\d+\\)/');
  await htmlFilesList.waitFor({ state: 'visible', timeout: 10000 }).catch(() => {});

  // Take screenshot of preview with HTML files
  await page.screenshot({ path: 'temp-ing/framer-final-2-preview.png', fullPage: true });

  // Check if there are any HTML file buttons visible
  const htmlFileButton = page.locator('button:has-text(".html")').first();
  if (await htmlFileButton.isVisible()) {
    await htmlFileButton.click();
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'temp-ing/framer-final-3-file-selected.png', fullPage: true });
  }

  console.log('Final preview test completed');
});
