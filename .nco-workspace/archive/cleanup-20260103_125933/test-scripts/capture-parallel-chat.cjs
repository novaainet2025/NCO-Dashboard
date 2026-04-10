const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });

  console.log('1. Navigating to chat page...');
  await page.goto('http://localhost:6260/chat', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(2000);

  // Look for mode selector tabs
  console.log('2. Looking for Parallel mode tab...');

  // Try to find and click the Parallel tab
  const parallelTab = page.locator('button:has-text("Parallel"), button:has-text("병렬")');
  const tabCount = await parallelTab.count();
  console.log(`Found ${tabCount} parallel tab(s)`);

  if (tabCount > 0) {
    await parallelTab.first().click();
    await page.waitForTimeout(1000);
    console.log('Clicked Parallel tab');
  }

  await page.screenshot({ path: 'temp-ing/parallel-mode-initial.png', fullPage: false });
  console.log('Screenshot: parallel-mode-initial.png');

  // Find the textarea and type a message
  console.log('3. Typing message...');
  const textarea = page.locator('textarea').first();
  if (await textarea.isVisible()) {
    await textarea.fill('Hello! Please introduce yourself briefly.');
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'temp-ing/parallel-mode-typed.png', fullPage: false });
    console.log('Screenshot: parallel-mode-typed.png');

    // Find and click send button
    console.log('4. Sending message...');
    const sendButton = page.locator('button[type="submit"], button:has(svg[class*="Send"]), button:has-text("Send"), button:has-text("전송")').first();
    if (await sendButton.isVisible()) {
      await sendButton.click();
      console.log('Clicked send button');

      // Wait for responses
      await page.waitForTimeout(15000);
      await page.screenshot({ path: 'temp-ing/parallel-mode-response.png', fullPage: false });
      console.log('Screenshot: parallel-mode-response.png');
    } else {
      // Try pressing Enter
      await textarea.press('Enter');
      await page.waitForTimeout(15000);
      await page.screenshot({ path: 'temp-ing/parallel-mode-response.png', fullPage: false });
      console.log('Screenshot: parallel-mode-response.png (via Enter)');
    }
  }

  // Take full page screenshot
  await page.screenshot({ path: 'temp-ing/parallel-mode-full.png', fullPage: true });
  console.log('Screenshot: parallel-mode-full.png');

  await browser.close();
  console.log('Done!');
})();
