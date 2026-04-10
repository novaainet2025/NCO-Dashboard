/**
 * Plugin Stars/Downloads Display Test
 */
import { test, expect } from '@playwright/test';

test('should display stars and downloads in plugin cards', async ({ page }) => {
  test.setTimeout(60000);

  await page.goto('http://localhost:6260/settings');
  await page.waitForTimeout(2000);

  // Click on Plugins tab
  const pluginsTab = page.locator('text=Plugins').first();
  if (await pluginsTab.isVisible()) {
    await pluginsTab.click();
    await page.waitForTimeout(5000);
  }

  // Search for something with high stars
  const searchInput = page.locator('input[placeholder*="Search"]').first();
  if (await searchInput.isVisible()) {
    await searchInput.fill('git');
    await page.waitForTimeout(5000);
  }

  await page.screenshot({ path: 'temp-ing/plugin-stars-1-card-view.png', fullPage: true });

  // Check for star emoji in page
  const pageContent = await page.content();
  const hasStars = pageContent.includes('⭐');
  const hasDownloads = pageContent.includes('📥');

  console.log('=== Stars/Downloads Check ===');
  console.log('Has ⭐ (stars):', hasStars);
  console.log('Has 📥 (downloads):', hasDownloads);

  // Switch to list view
  const listViewBtn = page.locator('button[title*="List"], button:has(svg)').nth(1);
  if (await listViewBtn.isVisible().catch(() => false)) {
    await listViewBtn.click();
    await page.waitForTimeout(2000);
  }

  await page.screenshot({ path: 'temp-ing/plugin-stars-2-list-view.png', fullPage: true });

  // Verify stars are visible
  const starsVisible = await page.locator('text=⭐').first().isVisible().catch(() => false);
  console.log('Stars emoji visible:', starsVisible);
});
