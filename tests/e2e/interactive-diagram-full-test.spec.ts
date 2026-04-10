import { test, expect } from '@playwright/test';

test.describe('Interactive Diagram Full Test', () => {
  test('should generate class diagram and show interactive viewer', async ({ page }) => {
    // Enable console logging
    page.on('console', msg => {
      if (msg.type() === 'log' || msg.type() === 'error') {
        console.log(`[${msg.type()}] ${msg.text()}`);
      }
    });

    // Navigate to UML diagram page
    await page.goto('http://127.0.0.1:6260/uml-diagram');
    await page.waitForLoadState('networkidle');
    console.log('Page loaded');

    // Wait for page to fully render
    await page.waitForTimeout(2000);

    // Take initial screenshot
    await page.screenshot({ path: 'tests/e2e/screenshots/01-initial.png', fullPage: true });

    // Click Generate button (the one with nco-button-primary class in UML page)
    const generateBtn = page.getByTestId('uml-diagram-page').getByRole('button', { name: 'Generate' });
    await expect(generateBtn).toBeVisible({ timeout: 5000 });
    await generateBtn.click();
    console.log('Clicked Generate button');

    // Wait for diagram generation
    await page.waitForTimeout(5000);
    console.log('Waited for diagram generation');

    // Take screenshot after generation
    await page.screenshot({ path: 'tests/e2e/screenshots/02-after-generate.png', fullPage: true });

    // Check for interactive viewer components
    const reactFlowViewport = page.locator('.react-flow__viewport');
    const reactFlowContainer = page.locator('.react-flow');
    const minimap = page.locator('.react-flow__minimap');
    const controls = page.locator('.react-flow__controls');
    const background = page.locator('.react-flow__background');
    const searchPanel = page.locator('input[placeholder*="Search"], input[placeholder*="search"]');

    // Check component visibility
    console.log('React Flow container count:', await reactFlowContainer.count());
    console.log('React Flow viewport count:', await reactFlowViewport.count());
    console.log('MiniMap count:', await minimap.count());
    console.log('Controls count:', await controls.count());
    console.log('Background count:', await background.count());
    console.log('Search panel count:', await searchPanel.count());

    // Check for any error messages on the page
    const errorDiv = page.locator('.text-red-400');
    const errorCount = await errorDiv.count();
    if (errorCount > 0) {
      const errorText = await errorDiv.first().textContent();
      console.log('Error found:', errorText);
    }

    // Check if Mermaid diagram is shown instead
    const mermaidDiagram = page.locator('.mermaid svg, svg[id^="mermaid"]');
    console.log('Mermaid diagram count:', await mermaidDiagram.count());

    // Check view mode buttons
    const interactiveBtn = page.locator('button:has-text("인터랙티브")');
    const mermaidBtn = page.locator('button:has-text("Mermaid")');
    console.log('Interactive button count:', await interactiveBtn.count());
    console.log('Mermaid button count:', await mermaidBtn.count());

    // If interactive button is visible, check if it's active (has blue background)
    if (await interactiveBtn.count() > 0) {
      const interactiveBtnClasses = await interactiveBtn.getAttribute('class');
      console.log('Interactive button classes:', interactiveBtnClasses);
    }

    // Check nodes info display
    const nodesInfo = page.locator('text=/노드.*개/');
    console.log('Nodes info count:', await nodesInfo.count());

    // Check page content for debugging
    const bodyText = await page.locator('body').innerText();
    if (bodyText.includes('노드')) {
      console.log('Page contains "노드" - data loaded');
    }
    if (bodyText.includes('Loading') || bodyText.includes('로딩')) {
      console.log('Page shows loading state');
    }

    // Final screenshot
    await page.screenshot({ path: 'tests/e2e/screenshots/03-final-state.png', fullPage: true });
  });
});
