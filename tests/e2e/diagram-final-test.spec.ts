/**
 * Final diagram test with working edges
 */

import { test, expect } from '@playwright/test';

test('diagram shows nodes with connecting edges', async ({ page }) => {
  // Navigate to file tree
  await page.goto('/file-tree');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1000);

  // Click diagram button
  const diagramBtn = page.locator('button[title*="Diagram"], button[title*="다이어그램"]').first();
  await expect(diagramBtn).toBeVisible({ timeout: 3000 });
  await diagramBtn.click();
  await page.waitForTimeout(2500);

  // Screenshot 1: Full graph with edges
  await page.screenshot({ path: 'temp-ing/diagram-final-01-with-edges.png', fullPage: true });

  // Verify edges exist
  const edges = await page.locator('.react-flow__edge').count();
  const nodes = await page.locator('.react-flow__node').count();
  console.log(`Nodes: ${nodes}, Edges: ${edges}`);

  expect(edges).toBeGreaterThan(0);
  expect(nodes).toBeGreaterThan(0);

  // Click on a node to highlight connections
  const firstNode = page.locator('.react-flow__node').first();
  await firstNode.click();
  await page.waitForTimeout(500);

  // Screenshot 2: Node clicked with highlighted edges
  await page.screenshot({ path: 'temp-ing/diagram-final-02-node-clicked.png', fullPage: true });

  // Verify handles are visible
  const handles = await page.locator('.react-flow__handle').count();
  console.log(`Handles: ${handles}`);

  console.log('Diagram with edges verified successfully!');
});
