import { test } from '@playwright/test';

test('Check Next.js tab for buttons', async ({ page }) => {
  await page.goto('http://localhost:6260');
  await page.waitForLoadState('networkidle');

  // Navigate to Web Downloader
  await page.locator('a[href="/web-downloader"]').first().click();
  await page.waitForTimeout(2000);

  // Select a completed task
  await page.waitForSelector('text=/https?:\\/\\//', { timeout: 10000 });
  await page.screenshot({ path: 'temp-ing/nextjs-check-1-tasks.png', fullPage: true });

  const completedTask = page.locator('div:has-text("https://"):has-text("completed")').first();
  await completedTask.click();
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'temp-ing/nextjs-check-2-selected.png', fullPage: true });

  // Click Next.js tab
  const nextjsTab = page.locator('button:has-text("Next.js"), div[role="tab"]:has-text("Next.js")').first();
  if (await nextjsTab.count() > 0) {
    console.log('Found Next.js tab, clicking...');
    await nextjsTab.click();
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'temp-ing/nextjs-check-3-tab.png', fullPage: true });

    // Look for all buttons in the main content area
    const allButtons = page.locator('button');
    const buttonCount = await allButtons.count();
    console.log('Found ' + buttonCount + ' buttons total');

    for (let i = 0; i < buttonCount && i < 50; i++) {
      const text = await allButtons.nth(i).textContent();
      const trimmed = text ? text.trim() : '';
      if (trimmed) {
        console.log('Button ' + i + ': ' + trimmed);
      }
    }
  }

  await page.screenshot({ path: 'temp-ing/nextjs-check-4-final.png', fullPage: true });
});
