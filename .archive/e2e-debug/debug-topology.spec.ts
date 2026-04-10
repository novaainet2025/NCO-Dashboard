/**
 * Debug Topology Loading
 */

import { test, expect } from '@playwright/test';

test('Debug topology component loading', async ({ page }) => {
  const errors: string[] = [];
  const warnings: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(msg.text());
      console.log('ERROR:', msg.text());
    }
    if (msg.type() === 'warning') {
      warnings.push(msg.text());
    }
  });

  page.on('pageerror', (err) => {
    errors.push(err.message);
    console.log('PAGE ERROR:', err.message);
  });

  // Clear cache
  await page.context().clearCookies();

  await page.goto('http://localhost:6260/workspace-analyzer', { waitUntil: 'networkidle' });
  await page.waitForTimeout(3000);

  // Click on System Topology tab
  const topoTab = page.locator('button:has-text("시스템 토폴로지")');
  await topoTab.click();

  // Wait for content
  await page.waitForTimeout(8000);

  // Take screenshot
  await page.screenshot({
    path: 'temp-ing/debug-topology.png',
    fullPage: true,
  });

  // Log all errors found
  console.log('=== Total Errors Found ===');
  console.log('Error count:', errors.length);
  errors.forEach((e, i) => console.log(`Error ${i + 1}:`, e.substring(0, 200)));

  // Check page content
  const pageContent = await page.content();
  const hasEnhancedTopology =
    pageContent.includes('EnhancedTopologyView') || pageContent.includes('모드:');
  console.log('Has EnhancedTopologyView content:', hasEnhancedTopology);

  // Check for specific elements
  const reactFlowNodes = await page.locator('.react-flow__node').count();
  console.log('ReactFlow nodes:', reactFlowNodes);
});
