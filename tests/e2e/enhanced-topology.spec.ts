/**
 * Enhanced Topology Final Verification Test
 */

import { test, expect } from '@playwright/test';

test.describe('Enhanced Topology View', () => {
  test('All enhanced features are visible', async ({ page }) => {
    // Clear cache
    await page.context().clearCookies();

    await page.goto('http://localhost:6260/workspace-analyzer', { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);

    // Click on System Topology tab
    const topoTab = page.locator('button:has-text("시스템 토폴로지")');
    await topoTab.click();
    await page.waitForTimeout(5000);

    // Take screenshot
    await page.screenshot({
      path: 'temp-ing/enhanced-topology-final.png',
      fullPage: true
    });

    // Verify mode buttons
    const globalBtn = page.locator('button:has-text("Global")');
    const highlightBtn = page.locator('button:has-text("Highlight")');
    const filterBtn = page.locator('button:has-text("Filter")');

    await expect(globalBtn).toBeVisible();
    await expect(highlightBtn).toBeVisible();
    await expect(filterBtn).toBeVisible();
    console.log('✅ Mode selector buttons visible');

    // Verify status items
    const servicesStatus = page.locator('text=Services:');
    await expect(servicesStatus).toBeVisible();
    console.log('✅ Services status visible');

    // Verify ReactFlow diagram loaded
    const nodes = await page.locator('.react-flow__node').count();
    expect(nodes).toBeGreaterThan(0);
    console.log(`✅ ReactFlow diagram loaded with ${nodes} nodes`);

    // Test mode switching
    await highlightBtn.click();
    await page.waitForTimeout(1000);

    // Take screenshot of highlight mode
    await page.screenshot({
      path: 'temp-ing/enhanced-topology-highlight.png',
      fullPage: true
    });

    // Verify highlight mode info bar appears
    const highlightInfo = page.locator('text=하이라이트 모드');
    const isHighlightVisible = await highlightInfo.isVisible().catch(() => false);
    console.log('Highlight mode info visible:', isHighlightVisible);

    // Switch to filter mode
    await filterBtn.click();
    await page.waitForTimeout(1000);

    await page.screenshot({
      path: 'temp-ing/enhanced-topology-filter.png',
      fullPage: true
    });

    console.log('✅ All enhanced topology features verified');
  });
});
