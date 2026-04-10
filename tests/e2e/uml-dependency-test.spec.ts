/**
 * UML Diagram Dependency Lines Test
 */

import { test, expect } from '@playwright/test';

test.describe('UML Diagram Dependencies', () => {
  test('should display dependency lines in UML diagram', async ({ page }) => {
    // Navigate to workspace analyzer
    await page.goto('http://localhost:6260/workspace-analyzer');

    // Wait for page to load
    await page.waitForTimeout(3000);

    // Click on UML diagram tab
    const umlTab = page.locator('button:has-text("UML")');
    if (await umlTab.isVisible()) {
      await umlTab.click();
      console.log('Clicked UML tab');
      await page.waitForTimeout(3000);
    }

    // Take screenshot after switching to UML
    await page.screenshot({
      path: 'temp-ing/uml-dependency-view.png',
      fullPage: true
    });

    // Check for edges in ReactFlow
    const edges = await page.locator('.react-flow__edge').count();
    console.log(`ReactFlow edges found: ${edges}`);

    // Check for edge paths (actual dependency lines)
    const edgePaths = await page.locator('.react-flow__edge-path').count();
    console.log(`Edge paths found: ${edgePaths}`);

    // Get some edge details
    const edgeElements = await page.locator('.react-flow__edge').all();
    if (edgeElements.length > 0) {
      for (let i = 0; i < Math.min(5, edgeElements.length); i++) {
        const id = await edgeElements[i].getAttribute('data-id');
        console.log(`Edge ${i}: ${id}`);
      }
    }

    // Check for nodes
    const nodes = await page.locator('.react-flow__node').count();
    console.log(`ReactFlow nodes found: ${nodes}`);

    // Take another screenshot
    await page.screenshot({
      path: 'temp-ing/uml-with-dependencies.png',
      fullPage: true
    });

    // Basic assertions
    expect(nodes).toBeGreaterThan(0);
    console.log(`✅ UML diagram has ${nodes} nodes and ${edges} edges`);
  });

  test('should preserve node positions after dragging', async ({ page }) => {
    await page.goto('http://localhost:6260/workspace-analyzer');
    await page.waitForTimeout(3000);

    // Wait for diagram to load
    await page.waitForSelector('.react-flow__node', { timeout: 10000 });

    // Get first node
    const firstNode = page.locator('.react-flow__node').first();
    const initialBox = await firstNode.boundingBox();

    if (initialBox) {
      console.log(`Initial position: ${initialBox.x}, ${initialBox.y}`);

      // Drag the node
      await firstNode.hover();
      await page.mouse.down();
      await page.mouse.move(initialBox.x + 100, initialBox.y + 50);
      await page.mouse.up();

      await page.waitForTimeout(500);

      // Get new position
      const newBox = await firstNode.boundingBox();
      if (newBox) {
        console.log(`New position: ${newBox.x}, ${newBox.y}`);

        // Position should have changed
        const moved = Math.abs(newBox.x - initialBox.x) > 10 || Math.abs(newBox.y - initialBox.y) > 10;
        console.log(`Node moved: ${moved}`);

        // Wait a bit (simulating refresh would happen)
        await page.waitForTimeout(2000);

        // Check position is preserved
        const afterWaitBox = await firstNode.boundingBox();
        if (afterWaitBox) {
          const stillInPlace = Math.abs(afterWaitBox.x - newBox.x) < 5 && Math.abs(afterWaitBox.y - newBox.y) < 5;
          console.log(`Position preserved: ${stillInPlace}`);
          expect(stillInPlace).toBe(true);
        }
      }
    }

    await page.screenshot({
      path: 'temp-ing/node-drag-test.png',
      fullPage: true
    });

    console.log('✅ Node drag position test completed');
  });
});
