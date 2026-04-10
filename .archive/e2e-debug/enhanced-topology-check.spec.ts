/**
 * Enhanced Topology Check
 * Look for unique text in EnhancedTopologyView
 */

import { test, expect } from '@playwright/test';

test('Check EnhancedTopologyView unique elements', async ({ page }) => {
  page.on('console', (msg) => {
    if (msg.type() === 'error') console.log('Browser ERROR:', msg.text());
  });
  page.on('pageerror', (err) => console.log('Page error:', err.message));

  await page.goto('http://localhost:6260/workspace-analyzer');
  await page.waitForTimeout(2000);

  // Click on System Topology tab
  const topoTab = page.locator('button:has-text("시스템 토폴로지")');
  await topoTab.click();
  await page.waitForTimeout(5000);

  // Take screenshot
  await page.screenshot({
    path: 'temp-ing/enhanced-check.png',
    fullPage: true,
  });

  // Look for unique EnhancedTopologyView elements
  const modeLabel = await page
    .locator('text=모드:')
    .isVisible()
    .catch(() => false);
  const autoRefreshLabel = await page
    .locator('text=자동 새로고침')
    .isVisible()
    .catch(() => false);
  const quickFiltersLabel = await page
    .locator('text=Quick Filters:')
    .isVisible()
    .catch(() => false);
  const spaceDragTip = await page
    .locator('text=Space+드래그')
    .isVisible()
    .catch(() => false);

  // Also check for OLD SystemTopologyDiagram elements
  const oldServicesLabel = await page
    .locator('text=Services:')
    .first()
    .isVisible()
    .catch(() => false);
  const oldNodeTypes = await page
    .locator('text=Node Types:')
    .isVisible()
    .catch(() => false);

  console.log('=== EnhancedTopologyView elements ===');
  console.log('모드: label visible:', modeLabel);
  console.log('자동 새로고침 label visible:', autoRefreshLabel);
  console.log('Quick Filters: label visible:', quickFiltersLabel);
  console.log('Space+드래그 tip visible:', spaceDragTip);

  console.log('=== OLD SystemTopologyDiagram elements ===');
  console.log('Services: label visible:', oldServicesLabel);
  console.log('Node Types: label visible:', oldNodeTypes);

  // Check the page HTML for debugging
  const bodyHTML = await page.locator('body').innerHTML();
  const hasEnhancedTopoClass =
    bodyHTML.includes('EnhancedTopology') || bodyHTML.includes('bg-gray-800/80');

  console.log('Has enhanced topology styling:', hasEnhancedTopoClass);
});
