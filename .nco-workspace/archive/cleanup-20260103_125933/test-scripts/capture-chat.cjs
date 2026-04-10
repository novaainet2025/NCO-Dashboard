const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });

  // Chat page screenshot
  await page.goto('http://localhost:6260/chat', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'temp-ing/chat-page-overview.png', fullPage: false });
  console.log('Captured: chat-page-overview.png');

  // Check tasks/monitoring page
  await page.goto('http://localhost:6260/monitoring', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'temp-ing/monitoring-tasks.png', fullPage: false });
  console.log('Captured: monitoring-tasks.png');

  // Dashboard overview
  await page.goto('http://localhost:6260/', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'temp-ing/dashboard-overview.png', fullPage: false });
  console.log('Captured: dashboard-overview.png');

  await browser.close();
  console.log('Done!');
})();
