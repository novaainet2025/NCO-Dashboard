/**
 * Debug Panel Drag Capture Test
 *
 * Tests the enhanced drag capture feature that shows
 * captured image info similar to Pick Element
 */

import { test, expect } from '@playwright/test';

test.describe('Debug Drag Capture', () => {
  test.setTimeout(60000);

  test('drag capture shows result in picker tab', async ({ page }) => {
    await page.goto('http://localhost:6260', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2000);

    // Open debug panel
    await page.click('button:has-text("Debug")');
    await page.waitForTimeout(500);

    // Take initial screenshot
    await page.screenshot({ path: 'temp-ing/drag-capture-1-initial.png', fullPage: true });

    // Click Drag Capture button (might be in header or picker tab)
    const dragCaptureBtn = page.locator('button:has-text("Drag Capture")').first();
    if (await dragCaptureBtn.isVisible()) {
      await dragCaptureBtn.click();
    } else {
      // Go to picker tab first
      await page.click('button:has-text("Picker")');
      await page.waitForTimeout(300);
      await page.click('button:has-text("Drag Capture")');
    }
    await page.waitForTimeout(500);

    // Take screenshot showing capture mode
    await page.screenshot({ path: 'temp-ing/drag-capture-2-mode-active.png', fullPage: true });

    // Perform drag capture
    await page.mouse.move(200, 200);
    await page.mouse.down();
    await page.mouse.move(600, 400, { steps: 10 });
    await page.mouse.up();

    // Wait for capture processing
    await page.waitForTimeout(2000);

    // Take screenshot showing result
    await page.screenshot({ path: 'temp-ing/drag-capture-3-result.png', fullPage: true });

    // Check if picker tab shows the result
    const pickerTab = page.locator('button:has-text("Picker")');
    if (await pickerTab.isVisible()) {
      // Panel should be open with picker tab active after capture
      const captureResult = page.locator('text=드래그 캡쳐 결과').first();
      const isResultVisible = await captureResult.isVisible().catch(() => false);
      console.log('Drag capture result visible:', isResultVisible);

      // Check for saved path
      const savedPath = page.locator('text=드래그 캡쳐 저장됨').first();
      const isSavedVisible = await savedPath.isVisible().catch(() => false);
      console.log('Saved path visible:', isSavedVisible);

      // Check for capture info
      const captureSize = page.locator('text=캡쳐 크기').first();
      const isSizeVisible = await captureSize.isVisible().catch(() => false);
      console.log('Capture size info visible:', isSizeVisible);
    }

    // Take final screenshot
    await page.screenshot({ path: 'temp-ing/drag-capture-4-final.png', fullPage: true });

    console.log('Drag capture test completed');
  });

  test('drag capture saves to temp-ing with copy buttons', async ({ page }) => {
    await page.goto('http://localhost:6260', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2000);

    // Open debug panel and go to picker tab
    await page.click('button:has-text("Debug")');
    await page.waitForTimeout(300);
    await page.click('button:has-text("Picker")');
    await page.waitForTimeout(300);

    // Screenshot initial state
    await page.screenshot({ path: 'temp-ing/drag-capture-5-picker-initial.png', fullPage: true });

    // Click Drag Capture
    const dragBtn = page.locator('button:has-text("Drag Capture")').first();
    if (await dragBtn.isVisible()) {
      await dragBtn.click();
      await page.waitForTimeout(500);

      // Perform capture
      await page.mouse.move(100, 150);
      await page.mouse.down();
      await page.mouse.move(500, 350, { steps: 10 });
      await page.mouse.up();

      await page.waitForTimeout(2000);

      // Screenshot result
      await page.screenshot({ path: 'temp-ing/drag-capture-6-with-paths.png', fullPage: true });

      // Check for copy buttons
      const copyButtons = page.locator('button:has-text("📋")');
      const copyCount = await copyButtons.count();
      console.log('Number of copy buttons:', copyCount);

      // Check for path displays
      const windowsPath = page.locator('text=Windows:').first();
      const wslPath = page.locator('text=WSL:').first();

      console.log('Windows path visible:', await windowsPath.isVisible().catch(() => false));
      console.log('WSL path visible:', await wslPath.isVisible().catch(() => false));
    }

    console.log('Drag capture path test completed');
  });
});
