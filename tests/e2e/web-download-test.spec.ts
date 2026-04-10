import { test, expect } from '@playwright/test';

test('Web Downloader - Oxbridge Download Test', async ({ page }) => {
  // NCO Computer Use 대시보드 접속
  await page.goto('http://localhost:6280/web/index.html');
  await page.waitForTimeout(2000);

  // 스크린샷 1: 초기 화면
  await page.screenshot({
    path: 'temp-ing/web-downloader-1-initial.png',
    fullPage: true
  });
  console.log('Screenshot 1: Initial page');

  // URL 입력 필드 찾기
  const urlInput = page.locator('input[type="text"], input[type="url"], input[placeholder*="URL"], input[placeholder*="url"]').first();

  if (await urlInput.isVisible()) {
    await urlInput.fill('https://oxbridge-template.webflow.io/');
    await page.waitForTimeout(1000);

    // 스크린샷 2: URL 입력 후
    await page.screenshot({
      path: 'temp-ing/web-downloader-2-url-entered.png',
      fullPage: true
    });
    console.log('Screenshot 2: URL entered');

    // 다운로드 버튼 클릭
    const downloadBtn = page.locator('button:has-text("Download"), button:has-text("다운로드"), button:has-text("Start")').first();
    if (await downloadBtn.isVisible()) {
      await downloadBtn.click();
      await page.waitForTimeout(5000);

      // 스크린샷 3: 다운로드 시작 후
      await page.screenshot({
        path: 'temp-ing/web-downloader-3-downloading.png',
        fullPage: true
      });
      console.log('Screenshot 3: Download started');
    }
  } else {
    console.log('URL input not found, taking full page screenshot');
    await page.screenshot({
      path: 'temp-ing/web-downloader-full.png',
      fullPage: true
    });
  }

  // 페이지 대기
  await page.waitForTimeout(3000);
});
