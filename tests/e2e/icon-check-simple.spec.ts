import { test, expect } from '@playwright/test';

test('Web Downloader icon feature check', async ({ page }) => {
  await page.goto('http://localhost:6260/web-downloader');
  await page.waitForLoadState('domcontentloaded');
  await page.waitForTimeout(3000);

  // Take initial screenshot
  await page.screenshot({ path: 'temp-ing/icon-check-1-initial.png', fullPage: true });

  // Check for task list items
  const taskList = page.locator('.space-y-3, [class*="task"]');
  await page.waitForTimeout(1000);

  // Find all group elements (task rows)
  const taskRows = page.locator('.group');
  const rowCount = await taskRows.count();
  console.log(`Found ${rowCount} task rows`);

  if (rowCount > 0) {
    // Click on first task to select it
    await taskRows.first().click();
    await page.waitForTimeout(1000);
    await page.screenshot({ path: 'temp-ing/icon-check-2-selected.png', fullPage: true });

    // Check for icons in the selected state
    const allButtons = page.locator('button');
    const buttonCount = await allButtons.count();
    console.log(`Total buttons on page: ${buttonCount}`);

    // Check for specific icon buttons by SVG content
    const eyeIcon = page.locator('svg.lucide-eye').first();
    const folderIcon = page.locator('svg.lucide-folder-open, svg.lucide-folder').first();
    const trashIcon = page.locator('svg.lucide-trash-2').first();
    const compareIcon = page.locator('svg.lucide-git-compare').first();
    const refreshIcon = page.locator('svg.lucide-rotate-ccw, svg.lucide-refresh-cw').first();

    console.log(`Eye icon visible: ${await eyeIcon.isVisible()}`);
    console.log(`Folder icon visible: ${await folderIcon.isVisible()}`);
    console.log(`Trash icon visible: ${await trashIcon.isVisible()}`);
    console.log(`Compare icon visible: ${await compareIcon.isVisible()}`);
    console.log(`Refresh icon visible: ${await refreshIcon.isVisible()}`);

    // Check thumbnails
    const thumbnails = page.locator('img[alt="Page preview"]');
    const thumbCount = await thumbnails.count();
    console.log(`Thumbnails with images: ${thumbCount}`);

    const placeholders = page.locator('svg.lucide-globe, svg.lucide-image-off');
    const placeholderCount = await placeholders.count();
    console.log(`Placeholder icons: ${placeholderCount}`);

    // List task URLs if visible
    const taskUrls = page.locator('[class*="text-sm"][class*="truncate"]');
    const urlCount = await taskUrls.count();
    for (let i = 0; i < Math.min(urlCount, 5); i++) {
      const text = await taskUrls.nth(i).textContent();
      console.log(`Task ${i + 1}: ${text}`);
    }
  }

  // Check if property panel is visible on right side
  const propertyPanel = page
    .locator('[class*="PropertyPanel"], [class*="w-80"], [class*="border-l"]')
    .first();
  const hasPropPanel = await propertyPanel.isVisible().catch(() => false);
  console.log(`Property panel visible: ${hasPropPanel}`);

  await page.screenshot({ path: 'temp-ing/icon-check-3-final.png', fullPage: true });
});
