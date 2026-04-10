/**
 * System Topology Zoom Test
 * Specifically tests the zoom controls on the System Topology tab
 */

import { test, expect } from '@playwright/test';

test.describe('System Topology Zoom Controls', () => {
  test.setTimeout(90000);

  test('System Topology has zoom controls after diagram loads', async ({ page }) => {
    await page.context().clearCookies();

    // Navigate to workspace analyzer
    await page.goto('http://localhost:6260/workspace-analyzer', { waitUntil: 'load' });
    await page.waitForTimeout(2000);

    // Click on System Topology tab
    const topoTab = page.locator('button:has-text("시스템 토폴로지")').first();
    await expect(topoTab).toBeVisible();
    await topoTab.click();

    console.log('Clicked on System Topology tab, waiting for diagram to load...');

    // Wait for the diagram to actually load (not just the loading spinner)
    // The diagram is loaded when we can see ReactFlow nodes
    try {
      await page.waitForSelector('.react-flow__node', { timeout: 30000 });
      console.log('✅ ReactFlow nodes found - diagram loaded');
    } catch {
      console.log('⚠️ ReactFlow nodes not found after 30s, checking for Global button');
    }

    // Take screenshot
    await page.screenshot({
      path: 'temp-ing/system-topology-zoom-check.png',
      fullPage: true
    });

    // Now check for controls
    const results = {
      reactFlowControls: false,
      customZoomButtons: false,
      modeButtons: false,
      miniMap: false,
    };

    // Check ReactFlow controls
    const reactFlowControls = page.locator('.react-flow__controls');
    if (await reactFlowControls.isVisible().catch(() => false)) {
      results.reactFlowControls = true;
      console.log('✅ ReactFlow Controls visible');

      // Count buttons
      const buttonCount = await page.locator('.react-flow__controls-button').count();
      console.log(`   Found ${buttonCount} control buttons`);
    } else {
      console.log('⚠️ ReactFlow Controls not visible');
    }

    // Check MiniMap
    const miniMap = page.locator('.react-flow__minimap');
    if (await miniMap.isVisible().catch(() => false)) {
      results.miniMap = true;
      console.log('✅ MiniMap visible');
    } else {
      console.log('⚠️ MiniMap not visible');
    }

    // Check custom zoom buttons (floating panel)
    const zoomInBtn = page.locator('button[title*="확대"]').first();
    if (await zoomInBtn.isVisible().catch(() => false)) {
      results.customZoomButtons = true;
      console.log('✅ Custom Zoom In button visible');
    } else {
      console.log('⚠️ Custom Zoom In button not visible');
    }

    // Check mode buttons (Global/Highlight/Filter)
    const globalBtn = page.locator('button:has-text("Global")').first();
    if (await globalBtn.isVisible().catch(() => false)) {
      results.modeButtons = true;
      console.log('✅ Global mode button visible');
    } else {
      console.log('⚠️ Global mode button not visible');
    }

    // Check Fullscreen button in header
    const fullBtn = page.locator('button:has-text("Full")').first();
    if (await fullBtn.isVisible().catch(() => false)) {
      console.log('✅ Fullscreen button visible');
    } else {
      console.log('⚠️ Fullscreen button not visible');
    }

    // Summary
    console.log('\n=== Summary ===');
    console.log(`ReactFlow Controls: ${results.reactFlowControls ? '✅' : '❌'}`);
    console.log(`Custom Zoom Buttons: ${results.customZoomButtons ? '✅' : '❌'}`);
    console.log(`Mode Buttons: ${results.modeButtons ? '✅' : '❌'}`);
    console.log(`MiniMap: ${results.miniMap ? '✅' : '❌'}`);

    // At least one type of zoom control should be present
    const hasAnyZoomControl = results.reactFlowControls || results.customZoomButtons;
    expect(hasAnyZoomControl).toBe(true);
  });
});
