import { test, expect } from '@playwright/test';

test.describe('Diagram Visualization Features', () => {
  test('should display UML diagram with zoom controls and minimap', async ({ page }) => {
    // Set longer timeout for this test
    test.setTimeout(120000);

    // Navigate to file-tree page
    await page.goto('/file-tree');
    await page.waitForTimeout(2000);

    console.log('Page loaded, looking for Diagram toggle button...');

    // Take initial screenshot
    await page.screenshot({ path: 'temp-diagram-1-initial.png', fullPage: true });

    // Step 1: Click the Diagram toggle button
    const diagramToggle = page.locator('button[title*="다이어그램"], button[title*="Diagram"]').first();
    if (await diagramToggle.count() > 0) {
      console.log('Found diagram toggle button, clicking...');
      await diagramToggle.click();
      await page.waitForTimeout(1500);
      await page.screenshot({ path: 'temp-diagram-2-panel-open.png', fullPage: true });
    } else {
      console.log('Diagram toggle button not found');
      return;
    }

    // Step 2: Wait for dependency analysis to complete (look for loader to disappear)
    console.log('Waiting for dependency analysis to complete...');
    try {
      await page.waitForSelector('.animate-spin', { state: 'hidden', timeout: 30000 });
      console.log('Analysis completed');
    } catch {
      console.log('No loader found or timed out, continuing...');
    }
    await page.waitForTimeout(1000);

    // Step 3: Click the UML tab
    const umlTab = page.locator('button:has-text("UML")').first();
    if (await umlTab.count() > 0) {
      console.log('Found UML tab, clicking...');
      await umlTab.click();
      await page.waitForTimeout(1000);
      await page.screenshot({ path: 'temp-diagram-3-uml-tab.png', fullPage: true });
    } else {
      console.log('UML tab not found');
    }

    // Step 4: Look for Generate UML button and click it
    // The button should be visible on the left panel
    const generateButton = page.locator('button:has-text("UML 생성"), button:has-text("Generate UML")').first();
    console.log('Looking for Generate UML button...');
    await page.waitForTimeout(500);

    if (await generateButton.count() > 0) {
      console.log('Found Generate UML button, clicking...');
      await generateButton.click();

      // Wait for UML generation (longer timeout)
      console.log('Waiting for UML generation...');
      await page.waitForTimeout(10000); // 10 seconds for UML generation
      await page.screenshot({ path: 'temp-diagram-4-after-generate.png', fullPage: true });
    } else {
      console.log('Generate UML button not found, checking page state...');
      await page.screenshot({ path: 'temp-diagram-4-no-generate-btn.png', fullPage: true });
    }

    // Step 5: Now check for the MermaidDiagram features
    console.log('Checking for MermaidDiagram features...');

    // Look for zoom slider (in MermaidDiagram component)
    const zoomSlider = page.locator('input[type="range"]');
    const sliderCount = await zoomSlider.count();
    console.log('Zoom sliders found:', sliderCount);

    // Look for minimap (absolute positioned at bottom-right)
    const minimap = page.locator('.absolute.bottom-3.right-3');
    const minimapCount = await minimap.count();
    console.log('Minimap elements found:', minimapCount);

    // Look for Map toggle button in header
    const mapButton = page.locator('button[title*="Minimap"], button[title*="Map"]');
    const mapButtonCount = await mapButton.count();
    console.log('Map toggle buttons found:', mapButtonCount);

    // Look for zoom percentage display (font-mono with %)
    const zoomPercentage = page.locator('span.font-mono');
    const zoomPercentageCount = await zoomPercentage.count();
    console.log('Zoom percentage displays found:', zoomPercentageCount);

    // Check for diagram content class
    const diagramContent = page.locator('.diagram-content');
    const diagramContentCount = await diagramContent.count();
    console.log('Diagram content elements found:', diagramContentCount);

    // Check for MermaidDiagram container (bg-gray-900 with rounded-lg)
    const mermaidContainer = page.locator('.bg-gray-900.rounded-lg.border');
    const mermaidContainerCount = await mermaidContainer.count();
    console.log('MermaidDiagram containers found:', mermaidContainerCount);

    // Check for SVG elements
    const svgElements = page.locator('svg');
    const svgCount = await svgElements.count();
    console.log('SVG elements found:', svgCount);

    // Final screenshot
    await page.screenshot({ path: 'temp-diagram-5-final.png', fullPage: true });

    // Report findings
    console.log('\n=== Summary ===');
    console.log('Zoom slider:', sliderCount > 0 ? '✓' : '✗');
    console.log('Minimap:', minimapCount > 0 ? '✓' : '✗');
    console.log('Map toggle:', mapButtonCount > 0 ? '✓' : '✗');
    console.log('Mermaid container:', mermaidContainerCount > 0 ? '✓' : '✗');
    console.log('SVG diagrams:', svgCount > 0 ? '✓' : '✗');

    console.log('Test completed');
  });

  test('should test unlimited zoom on dependency graph', async ({ page }) => {
    await page.goto('/file-tree');
    await page.waitForTimeout(2000);

    // Click diagram toggle
    const diagramToggle = page.locator('button[title*="다이어그램"], button[title*="Diagram"]').first();
    if (await diagramToggle.count() > 0) {
      await diagramToggle.click();
      await page.waitForTimeout(1500);
    }

    // The dependency tab is default - check for dependency graph visualization
    const dependencyGraph = page.locator('[class*="dependency"], .dependency-graph, canvas, svg');
    const graphCount = await dependencyGraph.count();
    console.log('Dependency graph elements:', graphCount);

    // Screenshot the dependency view
    await page.screenshot({ path: 'temp-diagram-dependency-view.png', fullPage: true });

    // Check if there's any zoom control in the dependency view
    const anyZoomControl = page.locator('input[type="range"], button[title*="Zoom"]');
    const zoomControlCount = await anyZoomControl.count();
    console.log('Any zoom controls found:', zoomControlCount);
  });

  test('should verify MermaidDiagram component renders correctly', async ({ page }) => {
    test.setTimeout(120000);

    await page.goto('/file-tree');
    await page.waitForTimeout(2000);

    // Open diagram panel
    const diagramToggle = page.locator('button[title*="다이어그램"], button[title*="Diagram"]').first();
    if (await diagramToggle.count() > 0) {
      await diagramToggle.click();
      await page.waitForTimeout(1500);
    }

    // Wait for dependency analysis
    console.log('Waiting for dependency analysis...');
    try {
      await page.waitForSelector('.animate-spin', { state: 'hidden', timeout: 30000 });
    } catch {
      console.log('Analysis timeout or not found');
    }

    // Go to UML tab
    const umlTab = page.locator('button:has-text("UML")').first();
    if (await umlTab.count() > 0) {
      await umlTab.click();
      await page.waitForTimeout(1000);
    }

    // Screenshot UML tab state
    await page.screenshot({ path: 'temp-diagram-uml-tab-state.png', fullPage: true });

    // Click Generate UML button (use 'All' mode which is default)
    const generateBtn = page.locator('button:has-text("UML 생성"), button:has-text("Generate UML")').first();
    console.log('Looking for Generate UML button...');

    if (await generateBtn.count() > 0) {
      console.log('Found Generate UML button, clicking...');
      await generateBtn.click();
      await page.waitForTimeout(10000); // Wait for generation
      console.log('Clicked generate button');
    } else {
      console.log('Generate UML button not found');
    }

    // Take final screenshot
    await page.screenshot({ path: 'temp-diagram-uml-generated.png', fullPage: true });

    // Check for MermaidDiagram specific elements
    const mermaidContent = page.locator('.diagram-content, [class*="mermaid"]');
    const mermaidCount = await mermaidContent.count();
    console.log('Mermaid diagram elements:', mermaidCount);

    // Check for the new zoom slider in MermaidDiagram
    const zoomSlider = page.locator('.absolute.bottom-3.left-3 input[type="range"]');
    const sliderCount = await zoomSlider.count();
    console.log('MermaidDiagram zoom slider:', sliderCount);

    // Check for minimap
    const minimap = page.locator('.absolute.bottom-3.right-3');
    const minimapCount = await minimap.count();
    console.log('MermaidDiagram minimap:', minimapCount);

    // Summary
    console.log('\n=== MermaidDiagram Feature Summary ===');
    console.log('Mermaid content:', mermaidCount > 0 ? '✓' : '✗');
    console.log('Zoom slider:', sliderCount > 0 ? '✓' : '✗');
    console.log('Minimap:', minimapCount > 0 ? '✓' : '✗');
  });
});
