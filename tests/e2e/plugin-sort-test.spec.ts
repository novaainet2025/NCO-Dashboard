/**
 * Plugin Sorting and Stars Display Test
 */
import { test, expect } from '@playwright/test';

test('plugin sorting and stars display', async ({ page }) => {
  test.setTimeout(90000);

  await page.goto('http://localhost:6260/settings');
  await page.waitForTimeout(2000);

  // Click Plugins tab
  await page.click('text=Plugins');
  await page.waitForTimeout(8000);

  // Screenshot default state (should be sorted by Most Popular)
  await page.screenshot({ path: 'temp-ing/sort-1-default-popular.png', fullPage: true });

  // Check for sort dropdown
  const sortDropdown = page.locator('select');
  const hasSort = await sortDropdown.isVisible().catch(() => false);
  console.log('Sort dropdown visible:', hasSort);

  if (hasSort) {
    // Get current sort value
    const currentSort = await sortDropdown.inputValue();
    console.log('Current sort:', currentSort);

    // Change to "Most Stars"
    await sortDropdown.selectOption('stars');
    await page.waitForTimeout(1000);
    await page.screenshot({ path: 'temp-ing/sort-2-by-stars.png', fullPage: true });

    // Change to "Most Downloads"
    await sortDropdown.selectOption('downloads');
    await page.waitForTimeout(1000);
    await page.screenshot({ path: 'temp-ing/sort-3-by-downloads.png', fullPage: true });
  }

  // Check for stars in page content
  const html = await page.content();
  console.log('=== Content Check ===');
  console.log('Has ⭐:', html.includes('⭐'));
  console.log('Has 📥:', html.includes('📥'));
  console.log('Has stars text:', html.includes('stars'));
  console.log('Has downloads text:', html.includes('downloads'));

  // Check card content
  const cards = await page.locator('.bg-card.border.rounded-lg.p-4').all();
  console.log('Plugin cards:', cards.length);

  if (cards.length > 0) {
    const firstCardText = await cards[0].textContent();
    console.log('First card preview:', firstCardText?.substring(0, 300));
  }
});
