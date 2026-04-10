import { test, expect } from '@playwright/test';

test('Download neura.framer.ai and analyze', async ({ page }) => {
  test.setTimeout(180000);

  // Go to web downloader page
  await page.goto('http://localhost:6260/web-downloader');
  await page.waitForLoadState('networkidle');

  // Take initial screenshot
  await page.screenshot({ path: 'temp-ing/framer-download-1-initial.png', fullPage: true });

  // Find the URL input and enter the Framer URL
  const urlInput = page.locator('input[placeholder*="URL"], input[type="url"], input[placeholder*="http"]').first();
  await urlInput.waitFor({ state: 'visible', timeout: 10000 });
  await urlInput.fill('https://neura.framer.ai/');

  await page.screenshot({ path: 'temp-ing/framer-download-2-url-entered.png', fullPage: true });

  // Click download button
  const downloadBtn = page.locator('button:has-text("Download"), button:has-text("다운로드"), button:has-text("Start")').first();
  await downloadBtn.click();

  // Wait for download to start/complete (with longer timeout for external site)
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'temp-ing/framer-download-3-downloading.png', fullPage: true });

  // Wait for download completion (up to 60 seconds)
  try {
    await page.waitForSelector('[data-status="completed"], .download-complete, text=/완료|Complete|Success/i', { timeout: 60000 });
  } catch {
    console.log('Waiting longer for download...');
    await page.waitForTimeout(30000);
  }

  await page.screenshot({ path: 'temp-ing/framer-download-4-complete.png', fullPage: true });

  // Check task list for the downloaded item
  const taskList = page.locator('.task-list, [class*="task"], [class*="download-item"]');
  if (await taskList.count() > 0) {
    await page.screenshot({ path: 'temp-ing/framer-download-5-task-list.png', fullPage: true });
  }

  // Click on the downloaded task to see details
  const taskItem = page.locator('[class*="task"]:has-text("neura"), [class*="item"]:has-text("framer")').first();
  if (await taskItem.isVisible()) {
    await taskItem.click();
    await page.waitForTimeout(1000);
    await page.screenshot({ path: 'temp-ing/framer-download-6-task-detail.png', fullPage: true });
  }

  console.log('Download test completed');
});
