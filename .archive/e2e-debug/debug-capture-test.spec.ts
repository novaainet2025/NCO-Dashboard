/**
 * Debug Panel Capture Test
 *
 * Tests:
 * 1. Drag Capture button click response
 * 2. Capture overlay appears
 * 3. Drag selection works
 * 4. Screenshot is saved
 */

import { test, expect } from '@playwright/test';

test.describe('Debug Panel Capture', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('http://localhost:6260');
    await page.waitForLoadState('networkidle');

    // Wait for page to load
    await page.waitForTimeout(1000);
  });

  test('1. Dashboard - Drag Capture button click', async ({ page }) => {
    // Find and click Debug button
    const debugBtn = page.locator('button:has-text("Debug")');
    await expect(debugBtn).toBeVisible();
    await debugBtn.click();

    // Wait for Debug panel to open
    await page.waitForTimeout(500);

    // Take screenshot of debug panel open
    await page.screenshot({ path: 'temp-ing/capture-test-1-panel-open.png' });

    // Find Drag Capture button
    const dragCaptureBtn = page.locator('button:has-text("Drag Capture")');
    const isDragCaptureVisible = await dragCaptureBtn.isVisible();

    console.log(`Drag Capture button visible: ${isDragCaptureVisible}`);

    if (isDragCaptureVisible) {
      // Click Drag Capture
      await dragCaptureBtn.click();
      await page.waitForTimeout(500);

      // Check if overlay appears
      const overlay = page.locator('[data-drag-capture-overlay="background"]');
      const overlayVisible = await overlay.isVisible();
      console.log(`Capture overlay visible: ${overlayVisible}`);

      await page.screenshot({ path: 'temp-ing/capture-test-2-overlay.png' });

      // Try to drag
      if (overlayVisible) {
        await page.mouse.move(200, 200);
        await page.mouse.down();
        await page.mouse.move(500, 400);
        await page.waitForTimeout(100);
        await page.screenshot({ path: 'temp-ing/capture-test-3-dragging.png' });
        await page.mouse.up();

        await page.waitForTimeout(1000);
        await page.screenshot({ path: 'temp-ing/capture-test-4-after-capture.png' });
      }
    } else {
      console.log('Drag Capture button NOT visible - checking panel state');
      await page.screenshot({ path: 'temp-ing/capture-test-error-no-btn.png' });
    }
  });

  test('2. WebDownloader - Drag Capture in Next.js Editor', async ({ page }) => {
    // Navigate to Web Downloader
    const webDownloaderLink = page.locator(
      'a[href="/web-downloader"], button:has-text("Web Downloader")'
    );
    if ((await webDownloaderLink.count()) > 0) {
      await webDownloaderLink.first().click();
      await page.waitForTimeout(1000);
    } else {
      // Try sidebar navigation
      await page.goto('http://localhost:6260/web-downloader');
      await page.waitForTimeout(1000);
    }

    await page.screenshot({ path: 'temp-ing/capture-test-5-webdownloader.png' });

    // Try to click on Next.js tab if available
    const nextjsTab = page.locator('button:has-text("Next.js"), [role="tab"]:has-text("Next.js")');
    if ((await nextjsTab.count()) > 0) {
      await nextjsTab.first().click();
      await page.waitForTimeout(500);
    }

    await page.screenshot({ path: 'temp-ing/capture-test-6-nextjs-tab.png' });

    // Find Debug button
    const debugBtn = page.locator('button:has-text("Debug")');
    if (await debugBtn.isVisible()) {
      await debugBtn.click();
      await page.waitForTimeout(500);

      // Find Drag Capture button
      const dragCaptureBtn = page.locator('button:has-text("Drag Capture")');
      const isVisible = await dragCaptureBtn.isVisible();
      console.log(`[NextJS Editor] Drag Capture button visible: ${isVisible}`);

      await page.screenshot({ path: 'temp-ing/capture-test-7-debug-panel.png' });

      if (isVisible) {
        await dragCaptureBtn.click();
        await page.waitForTimeout(500);

        const overlay = page.locator('[data-drag-capture-overlay="background"]');
        const overlayVisible = await overlay.isVisible();
        console.log(`[NextJS Editor] Overlay visible: ${overlayVisible}`);

        await page.screenshot({ path: 'temp-ing/capture-test-8-overlay.png' });

        // Test drag
        if (overlayVisible) {
          await page.mouse.move(300, 200);
          await page.mouse.down();
          await page.mouse.move(600, 400);
          await page.waitForTimeout(200);
          await page.screenshot({ path: 'temp-ing/capture-test-9-dragging.png' });
          await page.mouse.up();

          await page.waitForTimeout(1500);
          await page.screenshot({ path: 'temp-ing/capture-test-10-result.png' });
        }
      }
    }
  });

  test('3. Check button click handler', async ({ page }) => {
    // Add console logging
    page.on('console', (msg) => {
      console.log(`[Browser] ${msg.type()}: ${msg.text()}`);
    });

    // Find Debug button
    const debugBtn = page.locator('button:has-text("Debug")');
    await expect(debugBtn).toBeVisible();
    await debugBtn.click();
    await page.waitForTimeout(500);

    // Check for Drag Capture button
    const dragCaptureBtn = page.locator('button:has-text("Drag Capture")');

    // Get button info
    const btnBoundingBox = await dragCaptureBtn.boundingBox();
    console.log('Drag Capture button bounding box:', btnBoundingBox);

    // Check if button is clickable
    const isEnabled = await dragCaptureBtn.isEnabled();
    const isVisible = await dragCaptureBtn.isVisible();
    console.log(`Button enabled: ${isEnabled}, visible: ${isVisible}`);

    if (btnBoundingBox && isEnabled && isVisible) {
      // Force click at center
      await page.mouse.click(
        btnBoundingBox.x + btnBoundingBox.width / 2,
        btnBoundingBox.y + btnBoundingBox.height / 2
      );

      await page.waitForTimeout(500);

      // Check for overlay
      const overlayCount = await page.locator('[data-drag-capture-overlay]').count();
      console.log(`Overlay elements count: ${overlayCount}`);

      await page.screenshot({ path: 'temp-ing/capture-test-click-check.png' });
    }
  });
});
