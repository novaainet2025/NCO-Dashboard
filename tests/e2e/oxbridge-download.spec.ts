import { test } from '@playwright/test';

test('Web Downloader - Oxbridge', async ({ page }) => {
  // Web Downloader 페이지
  await page.goto('http://localhost:6260/web-downloader');
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'temp-ing/oxbridge-dl-1-page.png', fullPage: true });

  // URL 입력
  const urlInput = page.locator('input[type="url"], input[type="text"], input[placeholder*="URL"]').first();
  await urlInput.fill('https://oxbridge-template.webflow.io/');
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'temp-ing/oxbridge-dl-2-url.png' });

  // 다운로드 버튼
  const downloadBtn = page.locator('button:has-text("Download"), button:has-text("다운로드"), button:has-text("Start")').first();
  if (await downloadBtn.isVisible()) {
    await downloadBtn.click();
    await page.waitForTimeout(5000);
    await page.screenshot({ path: 'temp-ing/oxbridge-dl-3-started.png', fullPage: true });
  }

  console.log('Done');
});
