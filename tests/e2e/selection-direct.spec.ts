/**
 * Direct Selection Test - Uses JavaScript to verify selection functionality
 */
import { test, expect } from '@playwright/test';

test.describe('Direct Selection Test', () => {
  test.setTimeout(60000);

  test('click on diagram center area to select node', async ({ page }) => {
    await page.goto('http://localhost:6260/workspace-analyzer');
    await page.waitForSelector('.react-flow', { timeout: 30000 });
    await page.waitForTimeout(2000);

    // Get the ReactFlow viewport bounds
    const viewport = await page.locator('.react-flow__viewport').boundingBox();
    console.log('Viewport bounds:', viewport);

    if (viewport) {
      // Click in the center of the viewport where nodes should be visible
      const centerX = viewport.x + viewport.width / 2;
      const centerY = viewport.y + viewport.height / 2;

      console.log(`Clicking at center: (${centerX}, ${centerY})`);

      // First click to focus, then click on a node
      await page.mouse.click(centerX, centerY);
      await page.waitForTimeout(500);

      // Take screenshot
      await page.screenshot({ path: 'test-results/direct-center-click.png' });
    }

    // Check for selection panel
    const panel = page.locator('[data-testid="selection-info-panel"]');
    const isVisible = await panel.isVisible().catch(() => false);
    console.log(`Selection panel visible after center click: ${isVisible}`);
  });

  test('zoom in and click on visible node', async ({ page }) => {
    await page.goto('http://localhost:6260/workspace-analyzer');
    await page.waitForSelector('.react-flow', { timeout: 30000 });
    await page.waitForTimeout(2000);

    // Click zoom in button multiple times
    const zoomInBtn = page.locator('button[title="확대"]');
    for (let i = 0; i < 3; i++) {
      await zoomInBtn.click();
      await page.waitForTimeout(300);
    }

    // Now find a visible node and click on it
    const nodes = page.locator('.react-flow__node');
    const visibleNode = nodes.first();

    // Get node's bounding box
    const box = await visibleNode.boundingBox();
    console.log('First node bounds:', box);

    if (box) {
      // Click in the center of the node
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await page.waitForTimeout(1000);
    }

    // Take screenshot
    await page.screenshot({ path: 'test-results/direct-zoomed-click.png' });

    // Check for selection
    const panel = page.locator('[data-testid="selection-info-panel"]');
    const isVisible = await panel.isVisible().catch(() => false);
    console.log(`Selection panel visible after zoomed click: ${isVisible}`);

    // Also check if detail panel on right side appeared (as an alternative indicator)
    const rightPanel = page.locator('.text-white.font-bold');
    const rightPanelTexts = await rightPanel.allTextContents();
    console.log('Right panel texts:', rightPanelTexts.slice(0, 3));
  });

  test('use dispatchEvent to trigger node click', async ({ page }) => {
    await page.goto('http://localhost:6260/workspace-analyzer');
    await page.waitForSelector('.react-flow', { timeout: 30000 });
    await page.waitForTimeout(2000);

    // Use page.evaluate to directly trigger a click on the first node
    const result = await page.evaluate(() => {
      const node = document.querySelector('.react-flow__node');
      if (node) {
        // Create and dispatch a click event
        const clickEvent = new MouseEvent('click', {
          view: window,
          bubbles: true,
          cancelable: true,
          clientX: 100,
          clientY: 100,
        });
        node.dispatchEvent(clickEvent);
        return { success: true, nodeId: node.getAttribute('data-id') };
      }
      return { success: false, nodeId: null };
    });

    console.log('dispatchEvent result:', result);
    await page.waitForTimeout(500);

    // Check for selection panel
    const panel = page.locator('[data-testid="selection-info-panel"]');
    const isVisible = await panel.isVisible().catch(() => false);
    console.log(`Selection panel visible after dispatchEvent: ${isVisible}`);

    // Take screenshot
    await page.screenshot({ path: 'test-results/direct-dispatch-click.png' });
  });

  test('verify selection works in headed mode', async ({ page }) => {
    await page.goto('http://localhost:6260/workspace-analyzer');
    await page.waitForSelector('.react-flow', { timeout: 30000 });
    await page.waitForTimeout(2000);

    // Get all nodes and find one that's clearly visible (not at the edge)
    const allNodes = await page.locator('.react-flow__node').all();
    console.log(`Found ${allNodes.length} nodes`);

    // Try clicking on node at index 10 (to avoid edge nodes)
    if (allNodes.length > 10) {
      const targetNode = allNodes[10];
      const box = await targetNode.boundingBox();

      if (box) {
        console.log(`Node 10 bounds: x=${box.x}, y=${box.y}, w=${box.width}, h=${box.height}`);

        // Check if it's within visible viewport
        const viewportSize = page.viewportSize();
        if (viewportSize && box.x > 0 && box.x < viewportSize.width && box.y > 0 && box.y < viewportSize.height) {
          console.log('Node is in viewport, clicking...');
          await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
          await page.waitForTimeout(1000);
        } else {
          console.log('Node is outside viewport');
        }
      }
    }

    // Take screenshot
    await page.screenshot({ path: 'test-results/direct-node10-click.png' });

    // Final check
    const panel = page.locator('[data-testid="selection-info-panel"]');
    const isVisible = await panel.isVisible().catch(() => false);
    console.log(`Final: Selection panel visible: ${isVisible}`);

    // Check DOM state
    const domState = await page.evaluate(() => {
      const panel = document.querySelector('[data-testid="selection-info-panel"]');
      const nodes = document.querySelectorAll('.react-flow__node');
      const dimmed = Array.from(nodes).filter(n => (n as HTMLElement).style.opacity === '0.2').length;

      return {
        panelExists: !!panel,
        totalNodes: nodes.length,
        dimmedNodes: dimmed,
      };
    });

    console.log('Final DOM state:', domState);
  });
});
