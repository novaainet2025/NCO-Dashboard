/**
 * DOM Check for Selection Panel
 */
import { test, expect } from '@playwright/test';

test.describe('Selection DOM Check', () => {
  test.setTimeout(60000);

  test('check if selection panel exists in DOM after click', async ({ page }) => {
    await page.goto('http://localhost:6260/workspace-analyzer');
    await page.waitForSelector('.react-flow', { timeout: 30000 });
    await page.waitForTimeout(2000);

    // Filter to get fewer nodes
    const searchInput = page.locator('input[placeholder*="노드"]');
    await searchInput.fill('MainLayout');
    await page.waitForTimeout(1000);

    // Get state before click
    const beforeClick = await page.evaluate(() => {
      return {
        selectionPanels: document.querySelectorAll('[data-testid="selection-info-panel"]').length,
        yellowPanels: document.querySelectorAll('.bg-yellow-900').length,
        allPanels: document.querySelectorAll('.react-flow__panel').length,
      };
    });
    console.log('Before click:', beforeClick);

    // Click on the node using page.evaluate for direct interaction
    const clicked = await page.evaluate(() => {
      const node = document.querySelector('.react-flow__node');
      if (!node) return { clicked: false, reason: 'No node found' };

      // Get the node ID
      const nodeId = node.getAttribute('data-id');

      // Try to click directly
      (node as HTMLElement).click();

      return { clicked: true, nodeId };
    });
    console.log('Click result:', clicked);

    await page.waitForTimeout(1000);

    // Get state after click
    const afterClick = await page.evaluate(() => {
      return {
        selectionPanels: document.querySelectorAll('[data-testid="selection-info-panel"]').length,
        yellowPanels: document.querySelectorAll('.bg-yellow-900').length,
        allPanels: document.querySelectorAll('.react-flow__panel').length,
        // Check for any element containing "선택된 노드"
        hasSelectionText: document.body.innerText.includes('선택된 노드'),
        // Get all panel content
        panelContents: Array.from(document.querySelectorAll('.react-flow__panel')).map((p) =>
          p.textContent?.substring(0, 100)
        ),
      };
    });
    console.log('After click:', afterClick);

    await page.screenshot({ path: 'test-results/selection-dom-check.png' });

    // Also check if the DetailPanel modal appeared (which we saw in screenshots)
    const detailPanel = page.locator('text=Lines of Code');
    const hasDetailPanel = await detailPanel.isVisible().catch(() => false);
    console.log('Detail panel visible:', hasDetailPanel);
  });

  test('manually trigger handleNodeClick via React DevTools', async ({ page }) => {
    await page.goto('http://localhost:6260/workspace-analyzer');
    await page.waitForSelector('.react-flow', { timeout: 30000 });
    await page.waitForTimeout(2000);

    // Filter first
    const searchInput = page.locator('input[placeholder*="노드"]');
    await searchInput.fill('App');
    await page.waitForTimeout(1000);

    // Try using Playwright's locator click which handles event dispatch properly
    const node = page.locator('.react-flow__node').first();

    // Get the node's position and ensure it's visible
    await node.scrollIntoViewIfNeeded();

    // Use dispatchEvent with proper options
    await page.evaluate(() => {
      const node = document.querySelector('.react-flow__node') as HTMLElement;
      if (!node) return;

      // Create a proper MouseEvent
      const rect = node.getBoundingClientRect();
      const event = new MouseEvent('click', {
        view: window,
        bubbles: true,
        cancelable: true,
        clientX: rect.left + rect.width / 2,
        clientY: rect.top + rect.height / 2,
        button: 0,
        buttons: 1,
      });

      // Dispatch to the node
      node.dispatchEvent(event);
    });

    await page.waitForTimeout(1000);

    // Check for selection panel
    const hasPanel = await page.evaluate(() => {
      return document.querySelector('[data-testid="selection-info-panel"]') !== null;
    });
    console.log('Has selection panel after dispatchEvent:', hasPanel);

    await page.screenshot({ path: 'test-results/selection-dispatch-check.png' });
  });
});
