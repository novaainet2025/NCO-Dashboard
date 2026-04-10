/**
 * Full Topology Visual Verification Test
 */
import { test, expect } from '@playwright/test';

test('full topology page visual verification', async ({ page }) => {
  // Navigate to topology page
  await page.goto('/topology', { waitUntil: 'domcontentloaded' });

  // Wait for React to render
  await page.waitForTimeout(3000);

  // Screenshot 1: Initial page load
  await page.screenshot({ path: 'topology-01-initial.png', fullPage: false });
  console.log('Screenshot 1: Initial page load - saved');

  // Check for page header
  const header = await page.locator('h1').first().textContent();
  console.log('Page header:', header);

  // Wait for ReactFlow diagram to load
  await page.waitForSelector('.react-flow', { timeout: 15000 }).catch(() => console.log('ReactFlow not found yet'));
  await page.waitForTimeout(2000);

  // Screenshot 2: After ReactFlow loads
  await page.screenshot({ path: 'topology-02-with-diagram.png', fullPage: false });
  console.log('Screenshot 2: With diagram - saved');

  // Count nodes and edges
  const nodeCount = await page.locator('.react-flow__node').count();
  const edgeCount = await page.locator('.react-flow__edge').count();
  console.log(`Diagram has ${nodeCount} nodes and ${edgeCount} edges`);

  // Check stats bar
  const statsBar = await page.locator('text=Services').first().isVisible().catch(() => false);
  console.log('Stats bar visible:', statsBar);

  // Check for controls
  const controls = await page.locator('.react-flow__controls').isVisible().catch(() => false);
  console.log('Controls visible:', controls);

  // Check for minimap
  const minimap = await page.locator('.react-flow__minimap').isVisible().catch(() => false);
  console.log('Minimap visible:', minimap);

  // Final screenshot
  await page.screenshot({ path: 'topology-final.png', fullPage: false });
  console.log('Final screenshot saved');

  // Basic assertions
  expect(header).toContain('System Topology');
});
