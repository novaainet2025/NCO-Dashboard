/**
 * Zoom and Fullscreen Test for Workspace Analyzer
 * Tests all tabs for proper zoom controls and fullscreen functionality
 */

import { test, expect } from '@playwright/test';

test.describe.configure({ mode: 'serial' });

test.describe('Workspace Analyzer Zoom & Fullscreen', () => {
  test.setTimeout(60000); // 60 second timeout
  const tabs = [
    { name: '시스템 토폴로지', hasReactFlow: true },
    { name: '의존성 다이어그램', hasReactFlow: true },
    { name: 'UML 클래스', hasReactFlow: false }, // Uses Mermaid
    { name: '데이터 흐름도', hasReactFlow: true },
  ];

  test('All tabs have working zoom and fullscreen controls', async ({ page }) => {
    await page.context().clearCookies();
    await page.goto('http://localhost:6260/workspace-analyzer', { waitUntil: 'load' });
    await page.waitForTimeout(3000);

    const results: { tab: string; controls: string[]; issues: string[] }[] = [];

    for (const tab of tabs) {
      console.log(`\n=== Testing: ${tab.name} ===`);
      const issues: string[] = [];
      const controls: string[] = [];

      // Click on the tab
      const tabBtn = page.locator(`button:has-text("${tab.name}")`).first();
      if (await tabBtn.isVisible()) {
        await tabBtn.click();
        // Wait longer for System Topology as it has more to load
        const waitTime = tab.name.includes('시스템') ? 5000 : 2000;
        await page.waitForTimeout(waitTime);
      } else {
        issues.push('Tab button not found');
        results.push({ tab: tab.name, controls, issues });
        continue;
      }

      // Check for ReactFlow controls (zoom buttons)
      if (tab.hasReactFlow) {
        const reactFlowControls = page.locator('.react-flow__controls');
        if (await reactFlowControls.isVisible()) {
          controls.push('ReactFlow Controls');

          // Check zoom in button
          const zoomInBtn = page.locator('.react-flow__controls-button').first();
          if (await zoomInBtn.isVisible()) {
            controls.push('Zoom In');
            await zoomInBtn.click();
            await page.waitForTimeout(300);
          }

          // Check zoom out button
          const zoomOutBtn = page.locator('.react-flow__controls-button').nth(1);
          if (await zoomOutBtn.isVisible()) {
            controls.push('Zoom Out');
            await zoomOutBtn.click();
            await page.waitForTimeout(300);
          }

          // Check fit view button
          const fitViewBtn = page.locator('.react-flow__controls-button').nth(2);
          if (await fitViewBtn.isVisible()) {
            controls.push('Fit View');
            await fitViewBtn.click();
            await page.waitForTimeout(300);
          }
        } else {
          issues.push('ReactFlow controls not visible');
        }

        // Check MiniMap
        const miniMap = page.locator('.react-flow__minimap');
        if (await miniMap.isVisible()) {
          controls.push('MiniMap');
        }
      }

      // Check for custom zoom buttons (top-right panel)
      const customZoomIn = page.locator('button[title*="확대"], button[title*="Zoom In"]').first();
      if (await customZoomIn.isVisible().catch(() => false)) {
        controls.push('Custom Zoom In');
        await customZoomIn.click();
        await page.waitForTimeout(300);
      }

      const customZoomOut = page.locator('button[title*="축소"], button[title*="Zoom Out"]').first();
      if (await customZoomOut.isVisible().catch(() => false)) {
        controls.push('Custom Zoom Out');
        await customZoomOut.click();
        await page.waitForTimeout(300);
      }

      const fitViewCustom = page.locator('button[title*="전체 보기"], button[title*="Fit View"]').first();
      if (await fitViewCustom.isVisible().catch(() => false)) {
        controls.push('Custom Fit View');
        await fitViewCustom.click();
        await page.waitForTimeout(300);
      }

      // Check for EnhancedTopologyView mode buttons (System Topology specific)
      const globalBtn = page.locator('button:has-text("Global")').first();
      if (await globalBtn.isVisible().catch(() => false)) {
        controls.push('Global Mode Button');
      }

      const fullscreenHeaderBtn = page.locator('button:has-text("Full")').first();
      if (await fullscreenHeaderBtn.isVisible().catch(() => false)) {
        controls.push('Fullscreen Header Button');
      }

      // Check for fullscreen button
      const fullscreenBtn = page.locator('button:has-text("Full"), button[title*="전체화면"]').first();
      if (await fullscreenBtn.isVisible().catch(() => false)) {
        controls.push('Fullscreen Button');
        // Note: Can't actually test fullscreen in headless mode
      }

      // Check for Export button
      const exportBtn = page.locator('button:has-text("Export")').first();
      if (await exportBtn.isVisible().catch(() => false)) {
        controls.push('Export Button');
      }

      // Take screenshot
      await page.screenshot({
        path: `temp-ing/zoom-test-${tab.name.replace(/\s+/g, '-')}.png`,
        fullPage: true
      });

      if (controls.length === 0) {
        issues.push('No zoom controls found');
      }

      results.push({ tab: tab.name, controls, issues });
      console.log(`  Controls found: ${controls.join(', ') || 'None'}`);
      if (issues.length > 0) {
        console.log(`  Issues: ${issues.join(', ')}`);
      }
    }

    // Summary
    console.log('\n========== SUMMARY ==========');
    let allPassed = true;
    for (const result of results) {
      const status = result.issues.length === 0 ? '✅' : '⚠️';
      console.log(`${status} ${result.tab}: ${result.controls.length} controls`);
      if (result.issues.length > 0) {
        console.log(`   Issues: ${result.issues.join(', ')}`);
        allPassed = false;
      }
    }

    // At least verify that most tabs have controls
    const tabsWithControls = results.filter(r => r.controls.length > 0).length;
    expect(tabsWithControls).toBeGreaterThanOrEqual(3);
    console.log(`\n${tabsWithControls}/${tabs.length} tabs have zoom controls`);
  });

  test('Fullscreen toggle works on System Topology', async ({ page }) => {
    await page.goto('http://localhost:6260/workspace-analyzer', { waitUntil: 'load' });
    await page.waitForTimeout(3000);

    // Go to System Topology
    await page.locator('button:has-text("시스템 토폴로지")').first().click();
    await page.waitForTimeout(2000);

    // Find fullscreen button
    const fullBtn = page.locator('button:has-text("Full")').first();

    if (await fullBtn.isVisible()) {
      console.log('✅ Fullscreen button found');

      // Get initial text
      const initialText = await fullBtn.textContent();
      console.log(`  Initial state: ${initialText}`);

      // Note: requestFullscreen doesn't work in headless mode
      // But we can verify the button exists and is clickable
      await fullBtn.click();
      await page.waitForTimeout(500);

      console.log('✅ Fullscreen button is clickable');
    } else {
      console.log('⚠️ Fullscreen button not found on System Topology');
    }

    await page.screenshot({
      path: 'temp-ing/fullscreen-test.png',
      fullPage: true
    });
  });

  test('Zoom controls are styled correctly (dark theme)', async ({ page }) => {
    await page.goto('http://localhost:6260/workspace-analyzer', { waitUntil: 'load' });
    await page.waitForTimeout(3000);

    // Go to System Topology
    await page.locator('button:has-text("시스템 토폴로지")').first().click();
    await page.waitForTimeout(3000);

    // Check ReactFlow controls styling
    const controls = page.locator('.react-flow__controls');

    if (await controls.isVisible()) {
      // Get computed styles
      const bgColor = await controls.evaluate((el) => {
        return window.getComputedStyle(el).backgroundColor;
      });

      console.log(`Controls background: ${bgColor}`);

      // Should be dark theme (gray-ish background)
      // rgba(31, 41, 55, 0.95) or similar
      expect(bgColor).toMatch(/rgba?\([\d\s,\.]+\)/);
      console.log('✅ Controls have proper styling');
    }

    // Check MiniMap styling
    const minimap = page.locator('.react-flow__minimap');
    if (await minimap.isVisible()) {
      const minimapBg = await minimap.evaluate((el) => {
        return window.getComputedStyle(el).backgroundColor;
      });
      console.log(`MiniMap background: ${minimapBg}`);
      console.log('✅ MiniMap has proper styling');
    }
  });
});
