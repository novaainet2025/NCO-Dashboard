import { test, expect } from '@playwright/test';

test('UML Diagram Page - Full Diagnostic', async ({ page, context }) => {
  // Collect console messages
  const consoleLogs = {
    log: [],
    error: [],
    warn: [],
    info: []
  };

  page.on('console', msg => {
    consoleLogs[msg.type()]?.push({
      text: msg.text(),
      location: msg.location(),
      args: msg.args().length
    });
  });

  // Collect network requests
  const networkLog = [];
  page.on('response', async response => {
    networkLog.push({
      url: response.url(),
      status: response.status(),
      statusText: response.statusText()
    });
  });

  // Navigate to UML diagram
  console.log('Navigating to UML diagram page...');
  await page.goto('http://127.0.0.1:6260/uml-diagram', { waitUntil: 'networkidle' });

  // Wait a bit for any dynamic content
  await page.waitForTimeout(2000);

  // 1. Check page title
  const title = await page.title();
  console.log(`Page Title: ${title}`);

  // 2. Check if main content loaded
  const bodyContent = await page.innerHTML('body');
  console.log(`Body HTML length: ${bodyContent.length}`);

  // 3. Look for UML diagram container
  const diagramContainers = await page.locator('[class*="diagram"], [id*="diagram"], svg').count();
  console.log(`Found ${diagramContainers} diagram-related elements`);

  // 4. Check for specific elements
  const canvas = await page.locator('canvas').count();
  const svg = await page.locator('svg').count();
  console.log(`Canvas elements: ${canvas}, SVG elements: ${svg}`);

  // 5. Take screenshot
  await page.screenshot({ path: '/tmp/uml-diagram.png', fullPage: true });
  console.log('Screenshot saved');

  // 6. Get page metrics
  const metrics = await page.evaluate(() => ({
    documentReady: document.readyState,
    scrollHeight: document.documentElement.scrollHeight,
    scrollWidth: document.documentElement.scrollWidth
  }));
  console.log('Page Metrics:', metrics);

  // 7. Check for errors
  console.log(`Console Errors Found: ${consoleLogs.error.length}`);
  if (consoleLogs.error.length > 0) {
    console.log('Errors:', JSON.stringify(consoleLogs.error, null, 2));
  }

  // 8. List network requests
  console.log(`Network Requests: ${networkLog.length} total`);
  networkLog.slice(0, 15).forEach(req => {
    console.log(`  ${req.status} ${req.url}`);
  });

  expect(true).toBe(true);
});
