import { chromium } from 'playwright';

async function capturePreviewEditor() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });

  try {
    // Navigate to Web Downloader page
    await page.goto('http://localhost:6260/web-downloader', { waitUntil: 'domcontentloaded', timeout: 15000 });
    await page.waitForTimeout(3000);

    // Click on first task card to open preview
    const taskCard = await page.$('.cursor-pointer, [class*="task-card"], div[class*="rounded"][class*="bg-"]');
    if (taskCard) {
      await taskCard.click();
      await page.waitForTimeout(2000);

      // Take screenshot after clicking task
      await page.screenshot({
        path: './temp-ing/preview-editor-1.png',
        fullPage: false
      });
      console.log('✅ Captured after task click: preview-editor-1.png');
    }

    // Look for preview button or link
    const previewBtn = await page.$('button:has-text("미리보기"), button:has-text("Preview"), a:has-text("Preview")');
    if (previewBtn) {
      await previewBtn.click();
      await page.waitForTimeout(3000);

      await page.screenshot({
        path: './temp-ing/preview-editor-2.png',
        fullPage: false
      });
      console.log('✅ Captured preview editor: preview-editor-2.png');
    }

    // Try clicking on task URL directly
    const taskUrl = await page.$('text=https://styler-webflow-template.webflow.io');
    if (taskUrl) {
      await taskUrl.click();
      await page.waitForTimeout(2000);

      await page.screenshot({
        path: './temp-ing/preview-editor-task.png',
        fullPage: false
      });
      console.log('✅ Captured task preview: preview-editor-task.png');
    }

    console.log('✅ All screenshots saved to temp-ing/');
  } catch (error) {
    console.error('Error:', error);
    await page.screenshot({
      path: './temp-ing/preview-error.png',
      fullPage: false
    });
  } finally {
    await browser.close();
  }
}

capturePreviewEditor();
