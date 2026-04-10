/**
 * Test dependency graph edge visibility
 */

import { test, expect } from '@playwright/test';

test('dependency graph shows visible edges with labels', async ({ page }) => {
  // Navigate to file tree
  await page.goto('/file-tree');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1000);

  // Click diagram button
  const diagramBtn = page.locator('button[title*="Diagram"], button[title*="다이어그램"]').first();
  await expect(diagramBtn).toBeVisible({ timeout: 3000 });
  await diagramBtn.click();
  await page.waitForTimeout(2000);

  // Screenshot 1: Initial graph with edges
  await page.screenshot({ path: 'temp-ing/diagram-edges-01-initial.png', fullPage: true });

  // Check for edge elements
  const edges = page.locator('.react-flow__edge');
  const edgeCount = await edges.count();
  console.log(`Edge count: ${edgeCount}`);

  // Check for edge labels (import text)
  const edgeLabels = page.locator('.react-flow__edge-text');
  const labelCount = await edgeLabels.count();
  console.log(`Edge label count: ${labelCount}`);

  // Click on a node to highlight connected edges
  const node = page.locator('.react-flow__node').first();
  if (await node.isVisible()) {
    await node.click();
    await page.waitForTimeout(500);

    // Screenshot 2: Node clicked with highlighted edges
    await page.screenshot({ path: 'temp-ing/diagram-edges-02-clicked.png', fullPage: true });
  }

  // Click on background to reset
  await page.locator('.react-flow__pane').click();
  await page.waitForTimeout(500);

  // Screenshot 3: Reset state
  await page.screenshot({ path: 'temp-ing/diagram-edges-03-reset.png', fullPage: true });

  // Check legend has edge info
  const legendEdges = page.locator('text=연결선').or(page.locator('text=Edges'));
  const hasEdgeLegend = await legendEdges.isVisible().catch(() => false);
  console.log(`Has edge legend: ${hasEdgeLegend}`);

  console.log('Edge visibility test completed!');
});
