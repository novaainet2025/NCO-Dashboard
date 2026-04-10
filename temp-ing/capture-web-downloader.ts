import { chromium } from 'playwright';

async function captureWebDownloader() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });

  try {
    // Navigate to Web Downloader page
    await page.goto('http://localhost:6260/web-downloader', { waitUntil: 'domcontentloaded', timeout: 15000 });
    await page.waitForTimeout(3000);

    // Take screenshot of the page
    await page.screenshot({
      path: './temp-ing/web-downloader-overview.png',
      fullPage: false
    });
    console.log('✅ Captured: web-downloader-overview.png');

    // Try to click on a task to open preview editor (if any task exists)
    const taskButton = await page.$('[data-testid="preview-button"], button:has-text("미리보기"), button:has-text("Preview")');
    if (taskButton) {
      await taskButton.click();
      await page.waitForTimeout(2000);
      await page.screenshot({
        path: './temp-ing/web-downloader-preview.png',
        fullPage: false
      });
      console.log('✅ Captured: web-downloader-preview.png');
    }

    console.log('✅ Screenshots saved to temp-ing/');
  } catch (error) {
    console.error('Error:', error);
    await page.screenshot({
      path: './temp-ing/web-downloader-error.png',
      fullPage: false
    });
  } finally {
    await browser.close();
  }
}

captureWebDownloader();
