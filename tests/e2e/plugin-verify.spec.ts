/**
 * Final verification of plugin stars/downloads display
 */
import { test, expect } from '@playwright/test';

test('verify stars and downloads in cards after sort', async ({ page }) => {
  test.setTimeout(90000);

  await page.goto('http://localhost:6260/settings');
  await page.waitForTimeout(2000);

  await page.click('text=Plugins');
  await page.waitForTimeout(8000);

  // Select "Most Stars" sort
  const sortSelect = page.locator('select');
  await sortSelect.selectOption('stars');
  await page.waitForTimeout(2000);

  // Scroll down to see cards
  await page.evaluate(() => window.scrollBy(0, 400));
  await page.waitForTimeout(1000);

  await page.screenshot({ path: 'temp-ing/verify-final-1-stars-sort.png', fullPage: true });

  // Check for stars in card elements
  const yellowText = await page.locator('.text-yellow-500').count();
  const greenText = await page.locator('.text-green-500').count();

  console.log('=== Final Verification ===');
  console.log('Yellow elements (stars):', yellowText);
  console.log('Green elements (downloads):', greenText);

  // Get content of first visible card
  const cards = await page.locator('.bg-card.border.rounded-lg.p-4').all();
  if (cards.length > 0) {
    const cardHtml = await cards[0].innerHTML();
    console.log('First card HTML contains ⭐:', cardHtml.includes('⭐'));
    console.log('First card HTML contains text-yellow:', cardHtml.includes('text-yellow'));
  }

  // Take final screenshot showing sort by stars
  await page.screenshot({ path: 'temp-ing/verify-final-2-scroll.png', fullPage: true });
});
