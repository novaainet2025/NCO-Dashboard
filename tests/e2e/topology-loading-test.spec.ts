/**
 * Topology Loading Test
 * Wait longer to see if EnhancedTopologyView loads
 */

import { test, expect } from '@playwright/test';

test('Enhanced topology loading check', async ({ page }) => {
  // Enable console logging
  page.on('console', msg => console.log('Browser:', msg.text()));
  page.on('pageerror', err => console.log('Page error:', err.message));

  await page.goto('http://localhost:6260/workspace-analyzer');
  await page.waitForTimeout(3000);

  // Click on System Topology tab
  const topoTab = page.locator('button:has-text("시스템 토폴로지")');
  await topoTab.click();

  // Wait longer for component to load
  console.log('Waiting for component to load...');
  await page.waitForTimeout(10000);

  // Take screenshot
  await page.screenshot({
    path: 'temp-ing/topology-loading-check.png',
    fullPage: true
  });

  // Check what's visible
  const hasGlobalBtn = await page.locator('button:has-text("Global")').isVisible().catch(() => false);
  const hasReactFlowNode = await page.locator('.react-flow__node').first().isVisible().catch(() => false);
  const hasLoadingSpinner = await page.locator('.animate-spin').isVisible().catch(() => false);

  console.log('Global button visible:', hasGlobalBtn);
  console.log('ReactFlow node visible:', hasReactFlowNode);
  console.log('Loading spinner visible:', hasLoadingSpinner);

  // Check for error messages
  const errorText = await page.locator('text=Error').isVisible().catch(() => false);
  console.log('Error text visible:', errorText);

  console.log('Test complete');
});
