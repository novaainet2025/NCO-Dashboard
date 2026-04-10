/**
 * Final Stars/Downloads Display Test
 */
import { test, expect } from '@playwright/test';

test('verify stars and downloads display', async ({ page }) => {
  test.setTimeout(90000);

  await page.goto('http://localhost:6260/settings');
  await page.waitForTimeout(3000);

  // Click Plugins tab
  await page.locator('text=Plugins').first().click();
  await page.waitForTimeout(8000); // Wait for streaming to complete

  // Search for GitHub repos (they have stars)
  const searchInput = page.locator('input[placeholder*="Search"]').first();
  await searchInput.fill('lazygit');
  await page.waitForTimeout(6000);

  // Screenshot card view
  await page.screenshot({ path: 'temp-ing/stars-final-1-cards.png', fullPage: true });

  // Scroll down to see more results
  await page.evaluate(() => window.scrollBy(0, 500));
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'temp-ing/stars-final-2-scrolled.png', fullPage: true });

  // Switch to list view (terminal icon)
  const terminalBtn = page.locator('button').filter({ has: page.locator('svg') }).nth(4);
  await terminalBtn.click().catch(() => {});
  await page.waitForTimeout(3000);

  await page.screenshot({ path: 'temp-ing/stars-final-3-list.png', fullPage: true });

  // Check content
  const html = await page.content();
  console.log('=== Final Check ===');
  console.log('Contains ⭐:', html.includes('⭐'));
  console.log('Contains stars:', html.includes('stars'));
  console.log('Contains 📥:', html.includes('📥'));
  console.log('Contains downloads:', html.includes('downloads'));
  console.log('Contains lazygit:', html.includes('lazygit') || html.includes('Lazygit'));
});
