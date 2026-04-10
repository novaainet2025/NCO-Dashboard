import { chromium } from 'playwright';

async function verifyNextjsButton() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });

  try {
    await page.goto('http://localhost:6260/web-downloader', { waitUntil: 'load', timeout: 60000 });
    await page.waitForTimeout(3000);

    // Click on a task to see the detail panel
    const taskCard = await page.$('text=https://');
    if (taskCard) {
      await taskCard.click();
      await page.waitForTimeout(2000);
    }

    // Take screenshot
    await page.screenshot({
      path: './temp-ing/nextjs-migration-btn.png',
      fullPage: false
    });
    console.log('✅ Captured: nextjs-migration-btn.png');

    // Check for buttons
    const nextjsBtn = await page.$('button:has-text("Next.js")');
    const linkRepairBtn = await page.$('button:has-text("링크 수정")');
    const redownloadBtn = await page.$('button:has-text("다시 다운로드")');

    console.log(nextjsBtn ? '✅ Next.js button found' : '❌ Next.js button not found');
    console.log(linkRepairBtn ? '✅ Link repair button found' : '❌ Link repair button not found');
    console.log(redownloadBtn ? '✅ Redownload button found' : '❌ Redownload button not found');

    console.log('✅ Done!');
  } catch (error) {
    console.error('Error:', error);
    await page.screenshot({ path: './temp-ing/verify-error.png' });
  } finally {
    await browser.close();
  }
}

verifyNextjsButton();
