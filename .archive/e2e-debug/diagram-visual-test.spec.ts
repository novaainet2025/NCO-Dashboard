import { test, expect } from '@playwright/test';

test.describe('Diagram Visualization Test', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('http://localhost:6260/file-tree');
    await page.waitForLoadState('networkidle');
  });

  test('should open diagram panel', async ({ page }) => {
    // Find and click the diagram button
    const diagramButton = page
      .locator(
        'button:has-text("Diagram"), button:has-text("다이어그램"), [data-testid="diagram-btn"]'
      )
      .first();

    if (await diagramButton.isVisible()) {
      await diagramButton.click();
      await page.waitForTimeout(2000);

      // Screenshot of diagram panel
      await page.screenshot({
        path: 'temp-ing/diagram-panel-01-opened.png',
        fullPage: true,
      });
    }
  });

  test('should display folder filter options', async ({ page }) => {
    // Look for diagram panel toggle
    const diagramToggle = page.locator('[class*="diagram"], [class*="Diagram"]').first();

    // Screenshot of initial state
    await page.screenshot({
      path: 'temp-ing/diagram-panel-02-initial.png',
      fullPage: true,
    });
  });

  test('should show dependency graph with all files', async ({ page }) => {
    // Wait for page to load
    await page.waitForTimeout(1000);

    // Try to find React Flow canvas
    const reactFlowCanvas = page.locator('.react-flow');

    if (await reactFlowCanvas.isVisible({ timeout: 5000 })) {
      // Screenshot showing the graph
      await page.screenshot({
        path: 'temp-ing/diagram-panel-03-graph.png',
        fullPage: true,
      });
    }
  });
});
