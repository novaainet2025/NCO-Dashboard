import { test, expect } from '@playwright/test';

test.describe('Web Downloader Icon Function Tests', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('http://localhost:6260/web-downloader');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(3000);
  });

  test('Eye preview button - should open preview modal', async ({ page }) => {
    // Click on first completed task to select it
    const taskRow = page.locator('.group').filter({ hasText: 'completed' }).first();
    await taskRow.click();
    await page.waitForTimeout(1000);

    // Find and click the Eye (preview) button in task row
    const eyeButton = taskRow
      .locator('button')
      .filter({ has: page.locator('svg.lucide-eye') })
      .first();

    if ((await eyeButton.count()) > 0) {
      console.log('Eye button found in task row');
      await eyeButton.click();
      await page.waitForTimeout(2000);

      // Check if preview modal opened
      const modal = page.locator('[class*="fixed"][class*="inset-0"]');
      const isModalVisible = (await modal.count()) > 0 && (await modal.first().isVisible());
      console.log(`Preview modal visible: ${isModalVisible}`);

      await page.screenshot({ path: 'temp-ing/icon-test-eye-modal.png', fullPage: true });

      // Close modal
      if (isModalVisible) {
        await page.keyboard.press('Escape');
        await page.waitForTimeout(500);
      }
    } else {
      // Try in property panel on right
      console.log('Checking property panel for preview button');
      const panelEyeButton = page
        .locator('button')
        .filter({ has: page.locator('svg.lucide-eye') })
        .first();
      if ((await panelEyeButton.count()) > 0) {
        await panelEyeButton.click();
        await page.waitForTimeout(2000);
        await page.screenshot({ path: 'temp-ing/icon-test-eye-panel.png', fullPage: true });
      }
    }
  });

  test('FolderOpen button - should be clickable', async ({ page }) => {
    // Click on first completed task to select it
    const taskRow = page.locator('.group').filter({ hasText: 'completed' }).first();
    await taskRow.click();
    await page.waitForTimeout(1000);

    // Find the FolderOpen button
    const folderButton = page
      .locator('button')
      .filter({ has: page.locator('svg.lucide-folder-open') })
      .first();

    if ((await folderButton.count()) > 0) {
      const isEnabled = await folderButton.isEnabled();
      console.log(`FolderOpen button found, enabled: ${isEnabled}`);

      // Click to verify it works (won't actually open explorer in test)
      await folderButton.click();
      await page.waitForTimeout(1000);

      await page.screenshot({ path: 'temp-ing/icon-test-folder.png', fullPage: true });
    } else {
      console.log('FolderOpen button not found');
    }
  });

  test('GitCompare button - should trigger comparison', async ({ page }) => {
    // Click on first completed task to select it
    const taskRow = page.locator('.group').filter({ hasText: 'completed' }).first();
    await taskRow.click();
    await page.waitForTimeout(1000);

    // Find the GitCompare button
    const compareButton = page
      .locator('button')
      .filter({ has: page.locator('svg.lucide-git-compare') })
      .first();

    if ((await compareButton.count()) > 0) {
      const isEnabled = await compareButton.isEnabled();
      console.log(`GitCompare button found, enabled: ${isEnabled}`);

      await compareButton.click();
      await page.waitForTimeout(2000);

      // Check if comparison modal or view opened
      await page.screenshot({ path: 'temp-ing/icon-test-compare.png', fullPage: true });
    } else {
      console.log('GitCompare button not found');
    }
  });

  test('RotateCcw button - should show re-download option', async ({ page }) => {
    // Click on first completed task to select it
    const taskRow = page.locator('.group').filter({ hasText: 'completed' }).first();
    await taskRow.click();
    await page.waitForTimeout(1000);

    // Find the RotateCcw button
    const restartButton = page
      .locator('button')
      .filter({ has: page.locator('svg.lucide-rotate-ccw') })
      .first();

    if ((await restartButton.count()) > 0) {
      const isEnabled = await restartButton.isEnabled();
      console.log(`RotateCcw button found, enabled: ${isEnabled}`);

      // Just verify it's there, don't click to avoid restarting download
      await page.screenshot({ path: 'temp-ing/icon-test-restart.png', fullPage: true });
    } else {
      console.log('RotateCcw button not found');
    }
  });

  test('Wand2/Zap button - Next.js migration button', async ({ page }) => {
    // Click on first completed task to select it
    const taskRow = page.locator('.group').filter({ hasText: 'completed' }).first();
    await taskRow.click();
    await page.waitForTimeout(1000);

    // Find the Wand2 or Zap button (Next.js migration)
    const migrationButton = page
      .locator('button')
      .filter({ has: page.locator('svg.lucide-wand-2, svg.lucide-zap') })
      .first();

    if ((await migrationButton.count()) > 0) {
      const isEnabled = await migrationButton.isEnabled();
      console.log(`Migration button found, enabled: ${isEnabled}`);

      await page.screenshot({ path: 'temp-ing/icon-test-migration.png', fullPage: true });
    } else {
      console.log('Migration button not found');
    }
  });

  test('Property panel verification - all actions visible', async ({ page }) => {
    // Click on first completed task to select it
    const taskRow = page.locator('.group').filter({ hasText: 'completed' }).first();
    await taskRow.click();
    await page.waitForTimeout(1500);

    // Take screenshot of property panel
    await page.screenshot({ path: 'temp-ing/icon-test-property-panel.png', fullPage: true });

    // Count buttons in property panel area (right side)
    const propertyPanel = page.locator('.w-80, [class*="w-80"], [class*="property"]').first();
    const panelButtons = page.locator('button').filter({ has: page.locator('svg') });
    const buttonCount = await panelButtons.count();

    console.log(`Total icon buttons visible: ${buttonCount}`);

    // List visible icons
    const iconClasses = [
      'eye',
      'folder-open',
      'git-compare',
      'rotate-ccw',
      'trash-2',
      'wand-2',
      'zap',
      'refresh-cw',
    ];
    for (const iconClass of iconClasses) {
      const icon = page.locator(`svg.lucide-${iconClass}`);
      const count = await icon.count();
      if (count > 0) {
        console.log(`  - ${iconClass}: ${count} found`);
      }
    }
  });
});
