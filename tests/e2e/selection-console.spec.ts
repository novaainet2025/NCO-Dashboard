/**
 * Console Log Capture Test - Verify handleNodeClick is being called
 */
import { test, expect } from '@playwright/test';

test.describe('Selection Console Test', () => {
  test.setTimeout(60000);

  test('capture console logs on node click', async ({ page }) => {
    // Capture console messages
    const consoleLogs: string[] = [];
    page.on('console', (msg) => {
      if (msg.text().includes('[Selection]')) {
        consoleLogs.push(msg.text());
      }
    });

    await page.goto('http://localhost:6260/workspace-analyzer');
    await page.waitForSelector('.react-flow', { timeout: 30000 });
    await page.waitForTimeout(2000);

    // Zoom in significantly
    const zoomInBtn = page.locator('button[title="확대"]');
    for (let i = 0; i < 5; i++) {
      await zoomInBtn.click();
      await page.waitForTimeout(200);
    }

    // Find nodes and click
    const nodes = page.locator('.react-flow__node');
    const nodeCount = await nodes.count();
    console.log(`Found ${nodeCount} nodes`);

    // Get first node's bounding box
    const firstNode = nodes.first();
    const box = await firstNode.boundingBox();
    console.log('First node box:', box);

    if (box && box.width > 5 && box.height > 5) {
      // Click on the node
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await page.waitForTimeout(1000);
    }

    // Print captured console logs
    console.log('Captured [Selection] logs:', consoleLogs);

    // Take screenshot
    await page.screenshot({ path: 'test-results/selection-console-test.png' });

    // Check if handleNodeClick was called
    const wasHandlerCalled = consoleLogs.some(log => log.includes('Node clicked'));
    console.log('handleNodeClick was called:', wasHandlerCalled);

    // Check for selection panel
    const panel = page.locator('[data-testid="selection-info-panel"]');
    const isVisible = await panel.isVisible().catch(() => false);
    console.log('Selection panel visible:', isVisible);

    // If handler was called but panel not visible, there's a state issue
    if (wasHandlerCalled && !isVisible) {
      console.log('WARNING: Handler called but panel not visible - state update issue');
    }
  });

  test('try clicking directly on node element', async ({ page }) => {
    const consoleLogs: string[] = [];
    page.on('console', (msg) => {
      if (msg.text().includes('[Selection]')) {
        consoleLogs.push(msg.text());
      }
    });

    await page.goto('http://localhost:6260/workspace-analyzer');
    await page.waitForSelector('.react-flow', { timeout: 30000 });
    await page.waitForTimeout(2000);

    // Zoom in a lot
    for (let i = 0; i < 8; i++) {
      await page.locator('button[title="확대"]').click();
      await page.waitForTimeout(150);
    }
    await page.waitForTimeout(500);

    // Now try clicking on a node using Playwright's locator click
    const nodes = page.locator('.react-flow__node');
    const node = nodes.first();

    // Use locator.click() which should properly dispatch events
    try {
      await node.click({ timeout: 5000 });
      console.log('Locator click succeeded');
    } catch (e) {
      console.log('Locator click failed, trying mouse.click');
      const box = await node.boundingBox();
      if (box) {
        await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      }
    }

    await page.waitForTimeout(1000);
    console.log('Console logs:', consoleLogs);

    await page.screenshot({ path: 'test-results/selection-direct-click.png' });
  });
});
