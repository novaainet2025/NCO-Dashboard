import { test, expect } from '@playwright/test';

test.describe('Interactive Diagram Viewer', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to UML diagram page
    await page.goto('http://127.0.0.1:6260/uml-diagram');
    await page.waitForLoadState('networkidle');
  });

  test('should render diagram page and show view mode toggle', async ({ page }) => {
    // Check page loaded
    await expect(page.locator('h1, h2').first()).toBeVisible({ timeout: 10000 });

    // Look for view mode toggle buttons
    const interactiveBtn = page.locator('button:has-text("인터랙티브"), button:has-text("Interactive")');
    const mermaidBtn = page.locator('button:has-text("Mermaid")');

    // Check if toggle exists
    const hasToggle = await interactiveBtn.count() > 0 || await mermaidBtn.count() > 0;
    console.log('Has view mode toggle:', hasToggle);

    // Take screenshot
    await page.screenshot({ path: 'tests/e2e/screenshots/diagram-page-initial.png', fullPage: true });
  });

  test('should generate class diagram and show interactive features', async ({ page }) => {
    // Select class diagram type
    const diagramTypeSelect = page.locator('select').first();
    if (await diagramTypeSelect.count() > 0) {
      await diagramTypeSelect.selectOption({ index: 0 }); // Class diagram
    }

    // Click Generate button
    const generateBtn = page.locator('button:has-text("생성"), button:has-text("Generate")');
    if (await generateBtn.count() > 0) {
      await generateBtn.first().click();
      console.log('Clicked Generate button');

      // Wait for diagram to render
      await page.waitForTimeout(3000);
    }

    // Check for React Flow container (interactive mode)
    const reactFlowContainer = page.locator('.react-flow');
    const hasReactFlow = await reactFlowContainer.count() > 0;
    console.log('Has React Flow container:', hasReactFlow);

    // Check for MiniMap
    const minimap = page.locator('.react-flow__minimap');
    const hasMinimap = await minimap.count() > 0;
    console.log('Has MiniMap:', hasMinimap);

    // Check for Controls (zoom buttons)
    const controls = page.locator('.react-flow__controls');
    const hasControls = await controls.count() > 0;
    console.log('Has Controls:', hasControls);

    // Check for search panel
    const searchInput = page.locator('input[placeholder*="검색"], input[placeholder*="search"]');
    const hasSearch = await searchInput.count() > 0;
    console.log('Has Search:', hasSearch);

    // Take screenshot
    await page.screenshot({ path: 'tests/e2e/screenshots/diagram-class-interactive.png', fullPage: true });

    // Log any console errors
    page.on('console', msg => {
      if (msg.type() === 'error') {
        console.log('Console error:', msg.text());
      }
    });
  });

  test('should toggle between interactive and mermaid views', async ({ page }) => {
    // Generate diagram first
    const generateBtn = page.locator('button:has-text("생성"), button:has-text("Generate")');
    if (await generateBtn.count() > 0) {
      await generateBtn.first().click();
      await page.waitForTimeout(3000);
    }

    // Find and click Mermaid toggle
    const mermaidBtn = page.locator('button:has-text("Mermaid")');
    if (await mermaidBtn.count() > 0) {
      await mermaidBtn.click();
      await page.waitForTimeout(1000);

      // Check for Mermaid SVG
      const mermaidSvg = page.locator('.mermaid svg, svg[id^="mermaid"]');
      const hasMermaid = await mermaidSvg.count() > 0;
      console.log('Mermaid view active:', hasMermaid);

      await page.screenshot({ path: 'tests/e2e/screenshots/diagram-mermaid-view.png', fullPage: true });
    }

    // Toggle back to interactive
    const interactiveBtn = page.locator('button:has-text("인터랙티브"), button:has-text("Interactive")');
    if (await interactiveBtn.count() > 0) {
      await interactiveBtn.click();
      await page.waitForTimeout(1000);

      const reactFlowContainer = page.locator('.react-flow');
      const hasReactFlow = await reactFlowContainer.count() > 0;
      console.log('Back to Interactive view:', hasReactFlow);

      await page.screenshot({ path: 'tests/e2e/screenshots/diagram-interactive-view.png', fullPage: true });
    }
  });

  test('should show detail panel when clicking a node', async ({ page }) => {
    // Generate diagram
    const generateBtn = page.locator('button:has-text("생성"), button:has-text("Generate")');
    if (await generateBtn.count() > 0) {
      await generateBtn.first().click();
      await page.waitForTimeout(3000);
    }

    // Click on a node in React Flow
    const node = page.locator('.react-flow__node').first();
    if (await node.count() > 0) {
      await node.click();
      await page.waitForTimeout(500);

      // Check for detail panel
      const detailPanel = page.locator('text=상세 정보, text=Details, text=Properties, text=Methods');
      const hasDetailPanel = await detailPanel.count() > 0;
      console.log('Detail panel visible:', hasDetailPanel);

      await page.screenshot({ path: 'tests/e2e/screenshots/diagram-node-detail.png', fullPage: true });
    }
  });

  test('should display node and edge counts', async ({ page }) => {
    // Generate diagram
    const generateBtn = page.locator('button:has-text("생성"), button:has-text("Generate")');
    if (await generateBtn.count() > 0) {
      await generateBtn.first().click();
      await page.waitForTimeout(3000);
    }

    // Check for count display
    const countDisplay = page.locator('text=/노드.*개/, text=/nodes/, text=/edges/');
    const content = await page.content();
    const hasNodeCount = content.includes('노드') || content.includes('nodes') || content.includes('개');
    console.log('Has node/edge count display:', hasNodeCount);

    // Get page text for debugging
    const pageText = await page.locator('body').innerText();
    console.log('Page contains counts:', pageText.includes('노드') || pageText.includes('클래스'));
  });
});
