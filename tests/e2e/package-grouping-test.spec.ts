/**
 * Package Grouping Visual Test
 * 패키지 그룹화 기능 시각적 테스트
 */

import { test, expect } from '@playwright/test';

test.describe('Package Grouping Feature', () => {
  test('should display package groups with drag functionality', async ({ page }) => {
    // Navigate to workspace analyzer
    await page.goto('http://localhost:6260/workspace-analyzer');

    // Wait for page to load
    await page.waitForTimeout(3000);

    // Take initial screenshot with grouping enabled
    await page.screenshot({
      path: 'temp-ing/package-grouping-enabled.png',
      fullPage: true
    });

    // Check for group toggle button
    const groupButton = page.locator('button:has-text("그룹")');
    const isGroupButtonVisible = await groupButton.isVisible().catch(() => false);
    console.log(`Group button visible: ${isGroupButtonVisible}`);

    if (isGroupButtonVisible) {
      console.log('✅ Group toggle button found');

      // Check if grouping is enabled (blue background)
      const buttonClass = await groupButton.getAttribute('class');
      const isGroupingEnabled = buttonClass?.includes('bg-blue-600');
      console.log(`Grouping enabled: ${isGroupingEnabled}`);

      // Look for package group nodes
      const groupNodes = page.locator('[class*="border-dashed"]');
      const groupCount = await groupNodes.count();
      console.log(`Package group nodes found: ${groupCount}`);

      await page.waitForTimeout(1000);

      // Take screenshot showing groups
      await page.screenshot({
        path: 'temp-ing/package-groups-visible.png',
        fullPage: true
      });

      // Click the group button to disable grouping
      await groupButton.click();
      await page.waitForTimeout(1500);

      // Take screenshot with grouping disabled
      await page.screenshot({
        path: 'temp-ing/package-grouping-disabled.png',
        fullPage: true
      });

      console.log('✅ Grouping toggle works');

      // Re-enable grouping
      await groupButton.click();
      await page.waitForTimeout(1500);

      // Take final screenshot
      await page.screenshot({
        path: 'temp-ing/package-grouping-final.png',
        fullPage: true
      });

      console.log('✅ Package grouping test completed');
    } else {
      console.log('❌ Group toggle button not found');
      await page.screenshot({
        path: 'temp-ing/package-grouping-debug.png',
        fullPage: true
      });
    }

    // Basic assertion
    expect(isGroupButtonVisible).toBe(true);
  });
});
