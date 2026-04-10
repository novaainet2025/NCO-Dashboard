/**
 * Plugin Installation Test
 */
import { test, expect } from '@playwright/test';

test('install plugin from marketplace', async ({ page }) => {
  test.setTimeout(90000);

  // Collect console errors
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(err.message));
  page.on('console', msg => {
    if (msg.type() === 'error') {
      errors.push(msg.text());
    }
  });

  await page.goto('http://localhost:6260/settings');
  await page.waitForTimeout(2000);

  // Click Plugins tab
  await page.click('text=Plugins');
  await page.waitForTimeout(5000);

  // Screenshot initial state
  await page.screenshot({ path: 'temp-ing/install-test-1-initial.png', fullPage: true });

  // Search for a plugin to install
  const searchInput = page.locator('input[placeholder*="Search"]').first();
  await searchInput.fill('mcp');
  await page.waitForTimeout(5000);

  await page.screenshot({ path: 'temp-ing/install-test-2-search.png', fullPage: true });

  // Find an Install button and click it
  const installBtn = page.locator('button:has-text("Install")').first();
  if (await installBtn.isVisible().catch(() => false)) {
    console.log('Found Install button, clicking...');
    await installBtn.click();
    await page.waitForTimeout(3000);

    await page.screenshot({ path: 'temp-ing/install-test-3-after-click.png', fullPage: true });
  } else {
    console.log('No Install button found');
  }

  // Check for errors
  console.log('=== Console Errors ===');
  errors.filter(e => e.includes('install') || e.includes('Install') || e.includes('fetch'))
    .slice(0, 10)
    .forEach(e => console.log(e));

  // Final screenshot
  await page.screenshot({ path: 'temp-ing/install-test-4-final.png', fullPage: true });
});
