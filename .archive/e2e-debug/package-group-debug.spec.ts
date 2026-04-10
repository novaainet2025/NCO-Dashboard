/**
 * Package Grouping Debug Test
 */

import { test, expect } from '@playwright/test';

test.describe('Package Grouping Debug', () => {
  test('debug package grouping state', async ({ page }) => {
    // Navigate to workspace analyzer
    await page.goto('http://localhost:6260/workspace-analyzer');

    // Wait for page to fully load
    await page.waitForTimeout(5000);

    // Take initial screenshot
    await page.screenshot({
      path: 'temp-ing/package-debug-initial.png',
      fullPage: true,
    });

    // Check console logs for grouping
    page.on('console', (msg) => {
      if (msg.text().includes('grouping') || msg.text().includes('Selection')) {
        console.log(`[Console] ${msg.text()}`);
      }
    });

    // Wait for diagram to load
    await page.waitForSelector('.react-flow', { timeout: 10000 }).catch(() => {
      console.log('ReactFlow not found');
    });

    await page.waitForTimeout(2000);

    // Check for the group toggle button
    const groupButton = page.locator('button:has-text("그룹")');
    const buttonVisible = await groupButton.isVisible().catch(() => false);
    console.log(`Group button visible: ${buttonVisible}`);

    if (buttonVisible) {
      const buttonClass = await groupButton.getAttribute('class');
      console.log(`Group button classes: ${buttonClass}`);
    }

    // Look for package group nodes with different selectors
    const selectors = [
      '[class*="border-dashed"]',
      '[class*="packageGroup"]',
      '[data-id^="group-"]',
      '.react-flow__node[data-id^="group-"]',
    ];

    for (const selector of selectors) {
      const count = await page.locator(selector).count();
      console.log(`Selector "${selector}": ${count} elements`);
    }

    // Get all ReactFlow nodes
    const allNodes = await page.locator('.react-flow__node').count();
    console.log(`Total ReactFlow nodes: ${allNodes}`);

    // Get node IDs to see if any start with "group-"
    const nodeIds = await page.evaluate(() => {
      const nodes = document.querySelectorAll('.react-flow__node');
      return Array.from(nodes)
        .map((n) => n.getAttribute('data-id'))
        .slice(0, 20);
    });
    console.log('First 20 node IDs:', nodeIds);

    // Take screenshot after checking
    await page.screenshot({
      path: 'temp-ing/package-debug-after.png',
      fullPage: true,
    });

    // Check if group nodes exist
    const groupNodes = nodeIds.filter((id) => id?.startsWith('group-'));
    console.log(`Group nodes found: ${groupNodes.length}`);
    console.log('Group node IDs:', groupNodes);

    expect(allNodes).toBeGreaterThan(0);
  });
});
