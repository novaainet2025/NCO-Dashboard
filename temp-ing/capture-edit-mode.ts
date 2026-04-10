import { chromium } from 'playwright';

async function captureEditMode() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });

  try {
    // Navigate to Web Downloader page
    await page.goto('http://localhost:6260/web-downloader', { waitUntil: 'load', timeout: 60000 });
    await page.waitForTimeout(3000);

    // Click on first task
    const taskUrl = await page.$('text=https://styler-webflow-template.webflow.io');
    if (taskUrl) {
      await taskUrl.click();
      await page.waitForTimeout(1500);
    }

    // Click on 편집 (Edit) button
    const editBtn = await page.$('button:has-text("편집")');
    if (editBtn) {
      console.log('Found 편집 button, clicking...');
      await editBtn.click();
      await page.waitForTimeout(3000);

      await page.screenshot({
        path: './temp-ing/preview-editor-edit-mode.png',
        fullPage: false
      });
      console.log('✅ Captured edit mode: preview-editor-edit-mode.png');

      // Look for the link repair button
      const linkBtn = await page.$('button:has-text("링크 검사"), button:has-text("Link")');
      if (linkBtn) {
        console.log('✅ Found link repair button!');

        // Highlight and capture
        await linkBtn.evaluate((el: HTMLElement) => {
          el.style.border = '3px solid red';
          el.style.boxShadow = '0 0 10px red';
        });

        await page.screenshot({
          path: './temp-ing/preview-editor-link-btn-highlighted.png',
          fullPage: false
        });
        console.log('✅ Captured with link button highlighted');
      } else {
        console.log('❌ Link repair button not found');
      }
    } else {
      console.log('❌ 편집 button not found');
      // Try clicking 미리보기 instead
      const previewBtn = await page.$('button:has-text("미리보기")');
      if (previewBtn) {
        await previewBtn.click();
        await page.waitForTimeout(3000);
        await page.screenshot({
          path: './temp-ing/preview-mode.png',
          fullPage: false
        });
        console.log('✅ Captured preview mode');
      }
    }

    console.log('✅ Done!');
  } catch (error) {
    console.error('Error:', error);
    await page.screenshot({
      path: './temp-ing/capture-error.png',
      fullPage: false
    });
  } finally {
    await browser.close();
  }
}

captureEditMode();
