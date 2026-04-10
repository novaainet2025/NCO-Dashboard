import { test, expect } from '@playwright/test';

test.describe('Complete Diagram Visualization Test', () => {
  test('should show full dependency graph', async ({ page }) => {
    await page.goto('http://localhost:6260/file-tree');
    await page.waitForLoadState('networkidle');

    // Wait for the page to fully load
    await page.waitForTimeout(3000);

    // Click on Diagram tab if not already visible
    const diagramButton = page.locator('button:has-text("Diagram")').first();
    if (await diagramButton.isVisible()) {
      await diagramButton.click();
    }

    // Wait for analysis to complete
    await page.waitForTimeout(5000);

    // Screenshot showing the diagram panel with data
    await page.screenshot({
      path: 'temp-ing/diagram-full-01-analysis.png',
      fullPage: true
    });

    // Wait for React Flow to render
    await page.waitForTimeout(2000);

    // Look for folder filter dropdown
    const folderFilter = page.locator('select').first();
    if (await folderFilter.isVisible()) {
      await page.screenshot({
        path: 'temp-ing/diagram-full-02-filters.png',
        fullPage: true
      });
    }

    // Look for the React Flow container
    const reactFlow = page.locator('.react-flow');
    if (await reactFlow.isVisible({ timeout: 5000 })) {
      await page.screenshot({
        path: 'temp-ing/diagram-full-03-graph.png',
        fullPage: true
      });
    }
  });
});
