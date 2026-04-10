import { chromium } from 'playwright';

async function captureFullEditor() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });

  try {
    await page.goto('http://localhost:6260/web-downloader', { waitUntil: 'load', timeout: 60000 });
    await page.waitForTimeout(3000);

    // Click on first task
    await page.click('text=https://styler-webflow-template.webflow.io');
    await page.waitForTimeout(1500);

    // Click 편집 button
    await page.click('button:has-text("편집")');
    await page.waitForTimeout(5000);  // Wait longer for iframe to load

    // Check for iframe content
    const iframe = await page.$('iframe');
    if (iframe) {
      console.log('✅ iframe found');

      // Wait for iframe to have content
      await page.waitForTimeout(3000);
    }

    await page.screenshot({
      path: './temp-ing/editor-with-content.png',
      fullPage: false
    });
    console.log('✅ Captured editor with content');

    // Now click on the link repair button to see what happens
    const linkBtn = await page.$('button:has-text("링크 검사")');
    if (linkBtn) {
      await linkBtn.click();
      await page.waitForTimeout(3000);

      await page.screenshot({
        path: './temp-ing/editor-after-link-scan.png',
        fullPage: false
      });
      console.log('✅ Captured after link scan button click');
    }

    console.log('✅ Done!');
  } catch (error) {
    console.error('Error:', error);
    await page.screenshot({
      path: './temp-ing/capture-full-error.png',
      fullPage: false
    });
  } finally {
    await browser.close();
  }
}

captureFullEditor();
