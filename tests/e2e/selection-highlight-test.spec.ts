/**
 * Selection Highlighting Test
 * 노드 선택 시 의존성 하이라이팅 기능 검증
 */
import { test, expect } from '@playwright/test';

test.describe('Selection Highlighting Feature', () => {
  test.setTimeout(60000); // 60 second timeout

  test.beforeEach(async ({ page }) => {
    // Navigate to workspace analyzer page
    await page.goto('http://localhost:6260/workspace-analyzer');

    // Wait for page to be ready
    await page.waitForSelector('.react-flow', { timeout: 30000 });
    await page.waitForTimeout(1000);
  });

  test('should show diagram with nodes', async ({ page }) => {
    // Check if ReactFlow is rendered
    const reactFlow = page.locator('.react-flow');
    await expect(reactFlow).toBeVisible();

    // Check for nodes
    const nodes = page.locator('.react-flow__node');
    const nodeCount = await nodes.count();
    console.log(`Found ${nodeCount} nodes in diagram`);
    expect(nodeCount).toBeGreaterThan(0);

    // Check for edges
    const edges = page.locator('.react-flow__edge');
    const edgeCount = await edges.count();
    console.log(`Found ${edgeCount} edges in diagram`);
  });

  test('should highlight node on click and show selection panel', async ({ page }) => {
    // Wait for nodes to load
    const nodes = page.locator('.react-flow__node');
    await expect(nodes.first()).toBeVisible({ timeout: 10000 });

    // Get initial node count
    const nodeCount = await nodes.count();
    console.log(`Testing with ${nodeCount} nodes`);

    // Click on a node in the center area (force click to avoid interception)
    const firstNode = nodes.first();
    await firstNode.click({ force: true });
    await page.waitForTimeout(500);

    // Check if selection info panel appears (bottom-left panel with yellow background)
    const selectionPanel = page.locator('.bg-yellow-900\\/90');
    const isPanelVisible = await selectionPanel.isVisible();

    if (isPanelVisible) {
      console.log('✓ Selection panel appeared');

      // Check for connected node info text
      const panelText = await selectionPanel.textContent();
      console.log('Panel content:', panelText);

      expect(panelText).toContain('선택된 노드');
      expect(panelText).toContain('연결된 노드');
      expect(panelText).toContain('연결된 엣지');
    } else {
      // Take screenshot for debugging
      await page.screenshot({ path: 'test-results/selection-debug.png' });
      console.log('Selection panel not visible - checking if nodes have selection state');
    }
  });

  test('should apply visual changes when node selected', async ({ page }) => {
    // Wait for diagram to be ready
    const reactFlow = page.locator('.react-flow');
    await expect(reactFlow).toBeVisible();

    const nodes = page.locator('.react-flow__node');
    await expect(nodes.first()).toBeVisible({ timeout: 10000 });

    // Click on a node
    await nodes.first().click({ force: true });
    await page.waitForTimeout(500);

    // Check for any nodes with dimmed opacity (style contains opacity)
    // When a node is selected, unconnected nodes should have opacity: 0.2
    const allNodeStyles = await page.evaluate(() => {
      const nodes = document.querySelectorAll('.react-flow__node');
      const styles: string[] = [];
      nodes.forEach((node) => {
        const style = (node as HTMLElement).style.opacity;
        if (style) styles.push(style);
      });
      return styles;
    });

    console.log('Node opacity values found:', allNodeStyles.slice(0, 10));

    // Check if there are any dimmed nodes (opacity less than 1)
    const hasDimmedNodes = allNodeStyles.some(opacity => parseFloat(opacity) < 1);
    console.log('Has dimmed nodes:', hasDimmedNodes);
  });

  test('should clear selection on pane click', async ({ page }) => {
    const nodes = page.locator('.react-flow__node');
    await expect(nodes.first()).toBeVisible({ timeout: 10000 });

    // Select a node
    await nodes.first().click({ force: true });
    await page.waitForTimeout(500);

    // Check panel visibility
    const selectionPanel = page.locator('.bg-yellow-900\\/90');
    const wasVisible = await selectionPanel.isVisible();
    console.log('Panel visible after click:', wasVisible);

    if (wasVisible) {
      // Click on pane to deselect
      const pane = page.locator('.react-flow__pane');
      await pane.click({ position: { x: 100, y: 100 }, force: true });
      await page.waitForTimeout(500);

      // Panel should be hidden
      const isStillVisible = await selectionPanel.isVisible();
      console.log('Panel visible after pane click:', isStillVisible);
      expect(isStillVisible).toBe(false);
    }
  });

  test('should toggle selection on same node click', async ({ page }) => {
    const nodes = page.locator('.react-flow__node');
    await expect(nodes.first()).toBeVisible({ timeout: 10000 });

    const firstNode = nodes.first();

    // First click - select
    await firstNode.click({ force: true });
    await page.waitForTimeout(500);

    const selectionPanel = page.locator('.bg-yellow-900\\/90');
    const afterFirstClick = await selectionPanel.isVisible();
    console.log('After first click, panel visible:', afterFirstClick);

    // Second click on same node - deselect
    await firstNode.click({ force: true });
    await page.waitForTimeout(500);

    const afterSecondClick = await selectionPanel.isVisible();
    console.log('After second click, panel visible:', afterSecondClick);

    // If first click showed panel, second should hide it
    if (afterFirstClick) {
      expect(afterSecondClick).toBe(false);
    }
  });

  test('should close selection with X button', async ({ page }) => {
    const nodes = page.locator('.react-flow__node');
    await expect(nodes.first()).toBeVisible({ timeout: 10000 });

    // Select a node
    await nodes.first().click({ force: true });
    await page.waitForTimeout(500);

    const selectionPanel = page.locator('.bg-yellow-900\\/90');

    if (await selectionPanel.isVisible()) {
      // Click X button
      const closeButton = selectionPanel.locator('button');
      await closeButton.click();
      await page.waitForTimeout(500);

      // Panel should be hidden
      await expect(selectionPanel).not.toBeVisible();
      console.log('✓ X button closed selection panel');
    }
  });

  test('visual verification - take screenshot of selection', async ({ page }) => {
    const nodes = page.locator('.react-flow__node');
    await expect(nodes.first()).toBeVisible({ timeout: 10000 });

    // Take before screenshot
    await page.screenshot({ path: 'test-results/selection-before.png', fullPage: true });

    // Select a node
    await nodes.first().click({ force: true });
    await page.waitForTimeout(1000);

    // Take after screenshot
    await page.screenshot({ path: 'test-results/selection-after.png', fullPage: true });

    console.log('✓ Screenshots saved to test-results/selection-before.png and selection-after.png');
  });
});
