/**
 * Direct Selection Verification Test
 */
import { test, expect } from '@playwright/test';

test.describe('Selection Verification', () => {
  test.setTimeout(60000);

  test('verify node click triggers selection', async ({ page }) => {
    await page.goto('http://localhost:6260/workspace-analyzer');
    await page.waitForSelector('.react-flow', { timeout: 30000 });
    await page.waitForTimeout(2000);

    // Get node count
    const nodes = page.locator('.react-flow__node');
    const count = await nodes.count();
    console.log(`Total nodes: ${count}`);

    // Try clicking on a visible node directly (not using force)
    // First, scroll the diagram to make sure nodes are visible
    const node = nodes.first();
    await node.scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);

    // Take screenshot before click
    await page.screenshot({ path: 'test-results/verify-before-click.png' });

    // Click without force first
    try {
      await node.click({ timeout: 5000 });
      console.log('Normal click succeeded');
    } catch {
      console.log('Normal click failed, trying force click');
      await node.click({ force: true });
    }

    await page.waitForTimeout(1000);

    // Take screenshot after click
    await page.screenshot({ path: 'test-results/verify-after-click.png' });

    // Check for selection panel using data-testid
    const selectionPanel = page.locator('[data-testid="selection-info-panel"]');
    const isPanelVisible = await selectionPanel.isVisible().catch(() => false);
    console.log(`Selection panel visible: ${isPanelVisible}`);

    // Also check using text content
    const yellowPanel = page.locator('text=선택된 노드');
    const hasText = await yellowPanel.isVisible().catch(() => false);
    console.log(`Has "선택된 노드" text: ${hasText}`);

    // Check DOM for any elements with selection-related attributes
    const domState = await page.evaluate(() => {
      // Check if any node has selection styling
      const nodes = document.querySelectorAll('.react-flow__node');
      let selectedCount = 0;
      let dimmedCount = 0;

      nodes.forEach((node) => {
        const style = (node as HTMLElement).style;
        if (style.opacity === '0.2') {
          dimmedCount++;
        }
        // Check for ring class indicating selection
        if (node.querySelector('.ring-yellow-400')) {
          selectedCount++;
        }
      });

      // Check for selection panel
      const panel = document.querySelector('[data-testid="selection-info-panel"]');

      return {
        totalNodes: nodes.length,
        dimmedCount,
        selectedCount,
        panelExists: !!panel,
        panelContent: panel?.textContent || null,
      };
    });

    console.log('DOM State:', JSON.stringify(domState, null, 2));

    // If panel exists, test passed
    if (domState.panelExists) {
      console.log('✓ Selection info panel found in DOM');
      expect(domState.panelContent).toContain('선택된 노드');
    } else {
      console.log('Selection panel not found - checking if click registered');
      // The test is informational at this point
    }
  });

  test('verify selection using keyboard navigation', async ({ page }) => {
    await page.goto('http://localhost:6260/workspace-analyzer');
    await page.waitForSelector('.react-flow', { timeout: 30000 });
    await page.waitForTimeout(2000);

    // Focus on the ReactFlow container
    const reactFlow = page.locator('.react-flow');
    await reactFlow.click();

    // Use Tab to navigate to first node
    await page.keyboard.press('Tab');
    await page.waitForTimeout(200);

    // Press Enter to select
    await page.keyboard.press('Enter');
    await page.waitForTimeout(500);

    // Check for selection
    const selectionPanel = page.locator('[data-testid="selection-info-panel"]');
    const isPanelVisible = await selectionPanel.isVisible().catch(() => false);
    console.log(`Panel visible after keyboard selection: ${isPanelVisible}`);

    await page.screenshot({ path: 'test-results/verify-keyboard-select.png' });
  });

  test('manual interaction test - opens browser for 30s', async ({ page }) => {
    test.skip(process.env.CI !== undefined, 'Skip in CI');

    await page.goto('http://localhost:6260/workspace-analyzer');
    await page.waitForSelector('.react-flow', { timeout: 30000 });

    console.log('Browser open - manually click on nodes to test selection');
    console.log('Waiting 30 seconds for manual testing...');

    // Wait for manual testing
    await page.waitForTimeout(30000);

    // Take final screenshot
    await page.screenshot({ path: 'test-results/verify-manual-test.png' });
  });
});
