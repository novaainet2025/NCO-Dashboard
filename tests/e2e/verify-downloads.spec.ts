import { test } from '@playwright/test';

test('verify download tasks completed', async ({ page }) => {
  await page.goto('http://localhost:6260/');
  await page.waitForTimeout(2000);

  // Click Get Started to enter the app
  await page.click('text=Get Started');
  await page.waitForTimeout(2000);

  // Scroll down sidebar to find Web Downloader
  const sidebar = page.locator('nav, [role="navigation"], aside').first();
  await sidebar.evaluate((el) => (el.scrollTop = el.scrollHeight));
  await page.waitForTimeout(500);

  // Look for Download icon or text
  const downloadItem = page.locator('text=Web Downloader').first();
  if (await downloadItem.isVisible()) {
    await downloadItem.click();
  } else {
    // Try scrolling the sidebar element
    await page.evaluate(() => {
      const navItems = document.querySelectorAll('nav li, aside li, [role="menuitem"]');
      navItems.forEach((item) => {
        if (item.textContent?.includes('Download') || item.textContent?.includes('Downloader')) {
          (item as HTMLElement).click();
        }
      });
    });
  }

  await page.waitForTimeout(3000);

  // Take screenshot
  await page.screenshot({ path: 'temp-ing/downloads-verified.png', fullPage: true });
  console.log('Screenshot saved');

  await page.waitForTimeout(5000);
});
