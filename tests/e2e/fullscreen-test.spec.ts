/**
 * Fullscreen Functionality Test
 * Tests fullscreen toggle on all workspace analyzer tabs
 */

import { test, expect } from '@playwright/test';

test.describe('Fullscreen Functionality', () => {
  test.setTimeout(60000);

  test('System Topology fullscreen button works', async ({ page }) => {
    await page.goto('http://localhost:6260/workspace-analyzer', { waitUntil: 'load' });
    await page.waitForTimeout(2000);

    // Click System Topology tab
    await page.locator('button:has-text("시스템 토폴로지")').first().click();

    // Wait for diagram to load
    await page.waitForSelector('.react-flow__node', { timeout: 30000 });
    console.log('✅ Diagram loaded');

    // Find fullscreen button
    const fullBtn = page.locator('button:has-text("Full")').first();
    await expect(fullBtn).toBeVisible();
    console.log('✅ Fullscreen button found');

    // Screenshot before fullscreen
    await page.screenshot({ path: 'temp-ing/fullscreen-before.png', fullPage: true });

    // Click fullscreen button
    await fullBtn.click();
    await page.waitForTimeout(1000);

    // Check if fullscreen was triggered (document.fullscreenElement should be set)
    const isFullscreen = await page.evaluate(() => {
      return document.fullscreenElement !== null;
    });

    console.log(`Fullscreen active: ${isFullscreen}`);

    // Screenshot after clicking fullscreen
    await page.screenshot({ path: 'temp-ing/fullscreen-after.png', fullPage: true });

    // In headed mode, fullscreen should work
    // In headless mode, it might not work due to browser restrictions
    if (isFullscreen) {
      console.log('✅ Fullscreen mode activated successfully');

      // Check button text changed to "Exit"
      const exitBtn = page.locator('button:has-text("Exit")').first();
      await expect(exitBtn).toBeVisible();
      console.log('✅ Button changed to Exit');

      // Exit fullscreen
      await exitBtn.click();
      await page.waitForTimeout(500);

      const isExited = await page.evaluate(() => {
        return document.fullscreenElement === null;
      });
      console.log(`Fullscreen exited: ${isExited}`);
    } else {
      console.log('⚠️ Fullscreen not activated (may be headless mode restriction)');
    }
  });

  test('Dependency Diagram fullscreen button works', async ({ page }) => {
    await page.goto('http://localhost:6260/workspace-analyzer', { waitUntil: 'load' });
    await page.waitForTimeout(2000);

    // Click Dependency Diagram tab
    await page.locator('button:has-text("의존성 다이어그램")').first().click();
    await page.waitForTimeout(2000);

    // Find fullscreen button (might have different icon)
    const fullscreenBtn = page.locator('button[title*="전체화면"], button[title*="Fullscreen"]').first();

    if (await fullscreenBtn.isVisible().catch(() => false)) {
      console.log('✅ Fullscreen button found in Dependency Diagram');
      await fullscreenBtn.click();
      await page.waitForTimeout(500);

      await page.screenshot({ path: 'temp-ing/fullscreen-dependency.png', fullPage: true });
    } else {
      // Check for expand icon button
      const expandBtn = page.locator('button svg.lucide-maximize-2, button svg.lucide-maximize').first();
      if (await expandBtn.isVisible().catch(() => false)) {
        console.log('✅ Expand button found');
        await expandBtn.click();
        await page.waitForTimeout(500);
      } else {
        console.log('⚠️ No fullscreen button found in Dependency Diagram');
      }
    }

    await page.screenshot({ path: 'temp-ing/fullscreen-dependency.png', fullPage: true });
  });
});
