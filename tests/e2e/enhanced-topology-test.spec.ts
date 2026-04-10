/**
 * Enhanced Topology View Test
 * Verify /topology features integrated into /workspace-analyzer
 */

import { test, expect } from '@playwright/test';

test.describe('Enhanced Topology View', () => {
  test('System topology in workspace-analyzer has enhanced features', async ({ page }) => {
    await page.goto('http://localhost:6260/workspace-analyzer');
    await page.waitForTimeout(2000);

    // Click on System Topology tab
    const topoTab = page.locator('button:has-text("시스템 토폴로지")');
    await expect(topoTab).toBeVisible();
    await topoTab.click();
    await page.waitForTimeout(3000);

    // Take screenshot
    await page.screenshot({
      path: 'temp-ing/enhanced-topology-view.png',
      fullPage: true
    });

    // Verify mode selector buttons exist
    const globalBtn = page.locator('button:has-text("Global")');
    const highlightBtn = page.locator('button:has-text("Highlight")');
    const filterBtn = page.locator('button:has-text("Filter")');

    await expect(globalBtn).toBeVisible();
    await expect(highlightBtn).toBeVisible();
    await expect(filterBtn).toBeVisible();
    console.log('✅ Mode selector buttons visible');

    // Verify auto-refresh checkbox exists
    const autoRefreshCheckbox = page.locator('input[type="checkbox"]').first();
    await expect(autoRefreshCheckbox).toBeVisible();
    console.log('✅ Auto-refresh checkbox visible');

    // Verify Export and Full buttons exist
    const exportBtn = page.locator('button:has-text("Export")');
    const fullBtn = page.locator('button:has-text("Full")');
    await expect(exportBtn).toBeVisible();
    await expect(fullBtn).toBeVisible();
    console.log('✅ Export and Fullscreen buttons visible');

    // Verify legend section exists
    const nodeTypesLabel = page.locator('text=Node Types:');
    const edgeTypesLabel = page.locator('text=Edge Types:');
    await expect(nodeTypesLabel).toBeVisible();
    await expect(edgeTypesLabel).toBeVisible();
    console.log('✅ Legend sections visible');

    // Verify tip text exists
    const tipText = page.locator('text=Tip:');
    await expect(tipText).toBeVisible();
    console.log('✅ Tip text visible');

    // Verify Quick Filters section
    const quickFiltersLabel = page.locator('text=Quick Filters:');
    await expect(quickFiltersLabel).toBeVisible();
    console.log('✅ Quick Filters section visible');

    // Test mode switching
    await highlightBtn.click();
    await page.waitForTimeout(500);

    // Take screenshot with highlight mode
    await page.screenshot({
      path: 'temp-ing/enhanced-topology-highlight-mode.png',
      fullPage: true
    });

    // Verify highlight mode info bar appears
    const highlightModeInfo = page.locator('text=하이라이트 모드');
    await expect(highlightModeInfo).toBeVisible();
    console.log('✅ Highlight mode info bar visible');

    console.log('✅ All enhanced topology features verified');
  });

  test('Compare with standalone /topology page', async ({ page }) => {
    // First, capture standalone /topology
    await page.goto('http://localhost:6260/topology');
    await page.waitForSelector('.react-flow__node', { timeout: 30000 });
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'temp-ing/standalone-topology-final.png', fullPage: true });
    console.log('✅ Standalone /topology captured');

    // Then, capture workspace-analyzer topology
    await page.goto('http://localhost:6260/workspace-analyzer');
    await page.waitForTimeout(2000);
    const topoTab = page.locator('button:has-text("시스템 토폴로지")');
    await topoTab.click();
    await page.waitForSelector('.react-flow__node', { timeout: 30000 });
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'temp-ing/analyzer-topology-final.png', fullPage: true });
    console.log('✅ Workspace analyzer topology captured');

    console.log('✅ Both screenshots captured for comparison');
  });
});
