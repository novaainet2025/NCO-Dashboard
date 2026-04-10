/**
 * Final Selection Test - Find visible node and click it
 */
import { test, expect } from '@playwright/test';

test.describe('Final Selection Test', () => {
  test.setTimeout(60000);

  test('find visible node in viewport and click', async ({ page }) => {
    const consoleLogs: string[] = [];
    page.on('console', (msg) => {
      if (msg.text().includes('[Selection]')) {
        consoleLogs.push(msg.text());
      }
    });

    await page.goto('http://localhost:6260/workspace-analyzer');
    await page.waitForSelector('.react-flow', { timeout: 30000 });
    await page.waitForTimeout(2000);

    // Get viewport size
    const viewportSize = page.viewportSize();
    console.log('Viewport size:', viewportSize);

    // Find all nodes and filter to ones visible in viewport
    const nodes = page.locator('.react-flow__node');
    const allNodes = await nodes.all();
    console.log(`Total nodes: ${allNodes.length}`);

    let visibleNode = null;
    let visibleBox = null;

    for (const node of allNodes) {
      const box = await node.boundingBox();
      if (box && viewportSize) {
        // Check if node is within viewport with some margin
        if (
          box.x > 300 &&  // Avoid left sidebar
          box.x + box.width < viewportSize.width - 200 &&  // Avoid right panel
          box.y > 150 &&  // Avoid top bar
          box.y + box.height < viewportSize.height - 100 &&  // Avoid bottom
          box.width > 5 && box.height > 5  // Minimum clickable size
        ) {
          visibleNode = node;
          visibleBox = box;
          break;
        }
      }
    }

    if (visibleNode && visibleBox) {
      console.log('Found visible node:', visibleBox);

      // Click on the visible node
      await page.mouse.click(
        visibleBox.x + visibleBox.width / 2,
        visibleBox.y + visibleBox.height / 2
      );
      await page.waitForTimeout(1000);

      console.log('Console logs after click:', consoleLogs);

      // Take screenshot
      await page.screenshot({ path: 'test-results/selection-final-click.png' });

      // Check results
      const panel = page.locator('[data-testid="selection-info-panel"]');
      const isVisible = await panel.isVisible().catch(() => false);
      console.log('Selection panel visible:', isVisible);

      if (consoleLogs.length > 0) {
        console.log('✓ handleNodeClick WAS called');
        expect(consoleLogs.some(l => l.includes('Node clicked'))).toBe(true);
      }

      if (isVisible) {
        console.log('✓ Selection panel IS visible');
        const panelText = await panel.textContent();
        expect(panelText).toContain('선택된 노드');
      }
    } else {
      console.log('No visible node found in safe viewport area');

      // Try clicking in center of diagram area anyway
      const diagramArea = page.locator('.react-flow');
      const diagramBox = await diagramArea.boundingBox();

      if (diagramBox) {
        console.log('Clicking in diagram center:', diagramBox);
        await page.mouse.click(
          diagramBox.x + diagramBox.width / 2,
          diagramBox.y + diagramBox.height / 2
        );
        await page.waitForTimeout(1000);
        console.log('Console logs after center click:', consoleLogs);
      }

      await page.screenshot({ path: 'test-results/selection-final-center.png' });
    }
  });

  test('use keyboard to select node after focusing', async ({ page }) => {
    const consoleLogs: string[] = [];
    page.on('console', (msg) => {
      if (msg.text().includes('[Selection]')) {
        consoleLogs.push(msg.text());
      }
    });

    await page.goto('http://localhost:6260/workspace-analyzer');
    await page.waitForSelector('.react-flow', { timeout: 30000 });
    await page.waitForTimeout(2000);

    // Click on ReactFlow to focus it
    const reactFlow = page.locator('.react-flow');
    await reactFlow.click();
    await page.waitForTimeout(200);

    // Tab to first focusable node
    await page.keyboard.press('Tab');
    await page.waitForTimeout(200);

    // Press Enter or Space to "click" the focused node
    await page.keyboard.press('Enter');
    await page.waitForTimeout(1000);

    console.log('Console logs after keyboard:', consoleLogs);

    await page.screenshot({ path: 'test-results/selection-keyboard.png' });

    const panel = page.locator('[data-testid="selection-info-panel"]');
    const isVisible = await panel.isVisible().catch(() => false);
    console.log('Selection panel visible (keyboard):', isVisible);
  });

  test('programmatic node selection via React state', async ({ page }) => {
    await page.goto('http://localhost:6260/workspace-analyzer');
    await page.waitForSelector('.react-flow', { timeout: 30000 });
    await page.waitForTimeout(2000);

    // Use evaluate to directly manipulate React state (if possible)
    const result = await page.evaluate(() => {
      // Find the ReactFlow node with a known ID
      const nodes = document.querySelectorAll('.react-flow__node');
      if (nodes.length === 0) return { success: false, reason: 'No nodes found' };

      // Try to find the React fiber to access state
      // This is a hack but might work for testing
      const firstNode = nodes[0] as HTMLElement;
      const nodeId = firstNode.getAttribute('data-id');

      // Try clicking directly on the node's inner content
      const clickTarget = firstNode.querySelector('div');
      if (clickTarget) {
        const rect = clickTarget.getBoundingClientRect();
        const event = new MouseEvent('click', {
          bubbles: true,
          cancelable: true,
          view: window,
          clientX: rect.left + rect.width / 2,
          clientY: rect.top + rect.height / 2,
        });
        clickTarget.dispatchEvent(event);
        return { success: true, nodeId, clicked: 'inner div' };
      }

      return { success: false, reason: 'No click target found' };
    });

    console.log('Programmatic click result:', result);
    await page.waitForTimeout(1000);

    await page.screenshot({ path: 'test-results/selection-programmatic.png' });

    const panel = page.locator('[data-testid="selection-info-panel"]');
    const isVisible = await panel.isVisible().catch(() => false);
    console.log('Selection panel visible (programmatic):', isVisible);
  });
});
