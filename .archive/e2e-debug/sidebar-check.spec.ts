import { test } from '@playwright/test';
test('sidebar verify', async ({ page }) => {
  await page.goto('http://localhost:6260', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);

  // Scroll sidebar to bottom
  const sidebar = page.locator('aside').first();
  await sidebar.evaluate((el) => (el.scrollTop = el.scrollHeight));
  await page.waitForTimeout(500);

  await page.screenshot({ path: 'temp-ing/sidebar-verify.png', fullPage: true });

  // Check if UML Generator exists
  const umlMenu = page.locator('text=UML Generator');
  const exists = await umlMenu.count();
  console.log(`UML Generator menu count: ${exists}`);

  // List all menu items in Advanced section
  const advancedItems = await page.locator('span.truncate').allTextContents();
  console.log('Menu items:', advancedItems.join(', '));
});
