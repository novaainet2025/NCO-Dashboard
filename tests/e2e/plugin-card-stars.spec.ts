/**
 * Plugin Card Stars Display Test
 */
import { test, expect } from '@playwright/test';

test('check stars in plugin cards', async ({ page }) => {
  test.setTimeout(90000);

  // Go directly to settings
  await page.goto('http://localhost:6260/settings');
  await page.waitForTimeout(2000);

  // Click Plugins tab
  await page.click('text=Plugins');
  await page.waitForTimeout(8000);

  // Screenshot initial state
  await page.screenshot({ path: 'temp-ing/card-stars-1-initial.png', fullPage: true });

  // Wait for plugins to load and scroll into view
  await page.waitForSelector('.bg-card', { timeout: 10000 }).catch(() => {});

  // Get all card elements and check for stars
  const cards = await page.locator('.bg-card.border.rounded-lg').all();
  console.log('Card count:', cards.length);

  // Check first few cards for stars
  for (let i = 0; i < Math.min(3, cards.length); i++) {
    const cardText = await cards[i].textContent();
    console.log(`Card ${i}:`, cardText?.substring(0, 200));
  }

  // Look for yellow text (stars indicator)
  const starsElements = await page.locator('.text-yellow-500').all();
  console.log('Yellow elements (stars):', starsElements.length);

  // Look for green text (downloads indicator)
  const downloadsElements = await page.locator('.text-green-500').all();
  console.log('Green elements (downloads):', downloadsElements.length);

  // Scroll down to see more cards
  await page.evaluate(() => {
    const container = document.querySelector('.grid');
    if (container) container.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  await page.waitForTimeout(1000);

  await page.screenshot({ path: 'temp-ing/card-stars-2-grid.png', fullPage: true });

  // Check page HTML for star emoji
  const html = await page.content();
  const starMatches = html.match(/⭐\s*[\d.]+K?/g) || [];
  console.log('Star patterns found:', starMatches.slice(0, 5));

  const downloadMatches = html.match(/📥\s*[\d.]+K?/g) || [];
  console.log('Download patterns found:', downloadMatches.slice(0, 5));
});
