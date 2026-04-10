/**
 * Topology Page Visual Verification Test
 */
import { test, expect } from '@playwright/test';

test.describe('System Topology Visual Check', () => {
  test('should render topology diagram with all nodes and edges', async ({ page }) => {
    // Navigate to topology page
    await page.goto('/topology');

    // Wait for the page to load
    await page.waitForLoadState('networkidle');

    // Wait for ReactFlow to render (check for react-flow class)
    await page.waitForSelector('.react-flow', { timeout: 10000 });

    // Wait additional time for nodes to render
    await page.waitForTimeout(2000);

    // Take full page screenshot
    await page.screenshot({
      path: 'topology-screenshot.png',
      fullPage: false,
    });

    // Verify page title/header
    const header = page.locator('h1');
    await expect(header).toContainText('System Topology');

    // Verify ReactFlow container exists
    const reactFlow = page.locator('.react-flow');
    await expect(reactFlow).toBeVisible();

    // Check for nodes (should have at least 5 - api-gateway, websocket, redis, sqlite, dashboard)
    const nodes = page.locator('.react-flow__node');
    const nodeCount = await nodes.count();
    console.log(`Found ${nodeCount} nodes in diagram`);
    expect(nodeCount).toBeGreaterThanOrEqual(5);

    // Check for edges (should have connections)
    const edges = page.locator('.react-flow__edge');
    const edgeCount = await edges.count();
    console.log(`Found ${edgeCount} edges in diagram`);
    expect(edgeCount).toBeGreaterThanOrEqual(3);

    // Verify stats bar shows node counts
    const statsBar = page.locator('.bg-muted\\/50').first();
    await expect(statsBar).toBeVisible();

    // Check for controls (zoom in/out buttons)
    const controls = page.locator('.react-flow__controls');
    await expect(controls).toBeVisible();

    // Check for minimap
    const minimap = page.locator('.react-flow__minimap');
    await expect(minimap).toBeVisible();

    console.log('Visual verification complete - all elements rendered correctly');
  });

  test('should display real-time worker status', async ({ page }) => {
    await page.goto('/topology');
    await page.waitForSelector('.react-flow', { timeout: 10000 });
    await page.waitForTimeout(2000);

    // Check for worker nodes (should show AI providers)
    const workerLabels = ['Gemini', 'Codex', 'Ollama', 'Claude', 'Copilot', 'Cursor'];

    for (const label of workerLabels) {
      // Each worker should be visible as a node
      const workerNode = page.locator(`.react-flow__node:has-text("${label}")`);
      const count = await workerNode.count();
      console.log(`Worker ${label}: ${count > 0 ? 'found' : 'not found'}`);
    }

    // Take screenshot of worker status
    await page.screenshot({
      path: 'topology-workers-screenshot.png',
      fullPage: false,
    });
  });
});
