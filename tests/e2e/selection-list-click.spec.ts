/**
 * Selection via Node List Click Test
 */
import { test, expect } from '@playwright/test';

test.describe('Selection via List Click', () => {
  test.setTimeout(60000);

  test('click on node in right panel list', async ({ page }) => {
    const consoleLogs: string[] = [];
    page.on('console', (msg) => {
      if (msg.text().includes('[Selection]')) {
        consoleLogs.push(msg.text());
      }
    });

    await page.goto('http://localhost:6260/workspace-analyzer');
    await page.waitForSelector('.react-flow', { timeout: 30000 });
    await page.waitForTimeout(2000);

    // Find node list items in the right panel
    // Looking for items like "components/AIAssistantChat.tsx"
    const nodeListItems = page.locator('text=AIAssistantChat.tsx');
    const count = await nodeListItems.count();
    console.log(`Found ${count} items matching AIAssistantChat.tsx`);

    if (count > 0) {
      // Click on the first matching item
      await nodeListItems.first().click();
      await page.waitForTimeout(1000);

      console.log('Console logs after list click:', consoleLogs);
    }

    // Take screenshot
    await page.screenshot({ path: 'test-results/selection-list-click.png' });

    // Check if selection panel appeared
    const panel = page.locator('[data-testid="selection-info-panel"]');
    const isVisible = await panel.isVisible().catch(() => false);
    console.log('Selection panel visible:', isVisible);
  });

  test('search and click filtered result', async ({ page }) => {
    const consoleLogs: string[] = [];
    page.on('console', (msg) => {
      if (msg.text().includes('[Selection]')) {
        consoleLogs.push(msg.text());
      }
    });

    await page.goto('http://localhost:6260/workspace-analyzer');
    await page.waitForSelector('.react-flow', { timeout: 30000 });
    await page.waitForTimeout(2000);

    // Find the search input in the diagram controls
    const searchInput = page.locator('input[placeholder*="검색"]').first();
    const hasSearch = await searchInput.isVisible().catch(() => false);

    if (hasSearch) {
      // Type to filter nodes
      await searchInput.fill('App');
      await page.waitForTimeout(500);

      // Now there should be fewer nodes visible
      const nodes = page.locator('.react-flow__node');
      const filteredCount = await nodes.count();
      console.log(`Filtered nodes: ${filteredCount}`);

      // Try clicking on a filtered node
      if (filteredCount > 0 && filteredCount < 20) {
        const firstNode = nodes.first();
        const box = await firstNode.boundingBox();

        if (box && box.width > 10) {
          console.log('Clicking on filtered node:', box);
          await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
          await page.waitForTimeout(1000);

          console.log('Console logs:', consoleLogs);
        }
      }
    }

    await page.screenshot({ path: 'test-results/selection-filtered.png' });

    const panel = page.locator('[data-testid="selection-info-panel"]');
    const isVisible = await panel.isVisible().catch(() => false);
    console.log('Selection panel visible:', isVisible);
  });

  test('use search to narrow down and click', async ({ page }) => {
    const consoleLogs: string[] = [];
    page.on('console', (msg) => {
      if (msg.text().includes('[Selection]')) {
        consoleLogs.push(msg.text());
      }
    });

    await page.goto('http://localhost:6260/workspace-analyzer');
    await page.waitForSelector('.react-flow', { timeout: 30000 });
    await page.waitForTimeout(2000);

    // Look for the search input that filters diagram nodes
    const searchInputs = page.locator('input[type="text"]');
    const inputCount = await searchInputs.count();
    console.log(`Found ${inputCount} text inputs`);

    // Try to find the one in the diagram area (노드 검색...)
    const diagramSearch = page.locator('input[placeholder*="노드"]');
    if (await diagramSearch.isVisible().catch(() => false)) {
      await diagramSearch.fill('MainLayout');
      await page.waitForTimeout(1000);

      const nodes = page.locator('.react-flow__node');
      const count = await nodes.count();
      console.log(`Nodes after filter: ${count}`);

      if (count > 0 && count < 10) {
        // Now nodes should be larger and clickable
        const targetNode = nodes.first();
        await targetNode.click({ timeout: 5000 }).catch(async () => {
          console.log('Direct click failed, trying mouse click');
          const box = await targetNode.boundingBox();
          if (box) {
            await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
          }
        });

        await page.waitForTimeout(1000);
        console.log('Console logs:', consoleLogs);
      }
    }

    await page.screenshot({ path: 'test-results/selection-search-filter.png' });

    const panel = page.locator('[data-testid="selection-info-panel"]');
    const isVisible = await panel.isVisible().catch(() => false);
    console.log('Selection panel visible:', isVisible);

    // If we got selection logs but panel not visible, log for debugging
    if (consoleLogs.length > 0) {
      console.log('✓ Selection handler was triggered');
      if (!isVisible) {
        console.log('⚠ But panel is not visible - possible render issue');
      }
    }
  });
});
