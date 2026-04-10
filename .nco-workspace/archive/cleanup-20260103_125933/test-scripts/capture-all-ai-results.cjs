const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });

  console.log('1. Capturing Tasks page with AI responses...');
  await page.goto('http://localhost:6260/tasks', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'temp-ing/all-ai-tasks.png', fullPage: false });
  console.log('Screenshot: all-ai-tasks.png');

  console.log('2. Capturing Monitoring page...');
  await page.goto('http://localhost:6260/monitoring', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(2000);

  // Click on Messages tab to see recent messages
  const messagesTab = page.locator('button:has-text("메시지"), button:has-text("Messages")').first();
  if (await messagesTab.isVisible().catch(() => false)) {
    await messagesTab.click();
    await page.waitForTimeout(1000);
  }
  await page.screenshot({ path: 'temp-ing/monitoring-messages.png', fullPage: false });
  console.log('Screenshot: monitoring-messages.png');

  console.log('3. Capturing Dashboard with updated stats...');
  await page.goto('http://localhost:6260/', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'temp-ing/dashboard-updated.png', fullPage: false });
  console.log('Screenshot: dashboard-updated.png');

  // Full page
  await page.screenshot({ path: 'temp-ing/dashboard-full.png', fullPage: true });
  console.log('Screenshot: dashboard-full.png');

  await browser.close();
  console.log('Done!');
})();
