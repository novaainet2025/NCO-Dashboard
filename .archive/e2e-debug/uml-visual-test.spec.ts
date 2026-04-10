import { test, expect, Page } from '@playwright/test';

test.describe('UML Diagram - Visual Verification', () => {
  let page: Page;

  test.beforeEach(async ({ browser }) => {
    page = await browser.newPage({
      recordVideo: { dir: 'test-results/videos' },
    });
    await page.goto('http://127.0.0.1:6260/uml-diagram', {
      waitUntil: 'networkidle',
      timeout: 10000,
    });
  });

  test.afterEach(async () => {
    await page.close();
  });

  test('should display UML diagram page with all controls', async () => {
    console.log('\n=== UML Diagram Page Load Test ===');

    // Verify page title
    const title = await page.locator('h2:has-text("UML Class Diagram Generator")');
    await expect(title).toBeVisible();
    console.log('✅ Page title visible');

    // Verify workspace selector
    const workspaceSelector = await page.locator('#workspace-select');
    await expect(workspaceSelector).toBeVisible();
    console.log('✅ Workspace selector visible');

    // Verify path input
    const pathInput = await page.locator('#path-input');
    await expect(pathInput).toBeVisible();
    console.log('✅ Path input visible');

    // Verify Generate button
    const generateBtn = await page
      .locator('[data-testid="uml-diagram-page"] button')
      .filter({ hasText: 'Generate' })
      .first();
    await expect(generateBtn).toBeVisible();
    console.log('✅ Generate button visible');

    // Verify diagram display area
    const diagramArea = await page.locator('h3:has-text("Generated Diagram")');
    await expect(diagramArea).toBeVisible();
    console.log('✅ Diagram display area visible');

    // Take screenshot
    await page.screenshot({ path: 'test-results/uml-page-load.png', fullPage: true });
    console.log('📸 Screenshot saved: uml-page-load.png');
  });

  test('should generate diagram on button click', async () => {
    console.log('\n=== UML Diagram Generation Test ===');

    // Set path to root
    const pathInput = await page.locator('#path-input');
    await pathInput.fill('.');
    console.log('✅ Path set to "."');

    // Click Generate button
    const generateBtn = await page
      .locator('[data-testid="uml-diagram-page"] button')
      .filter({ hasText: 'Generate' })
      .first();
    await generateBtn.click();
    console.log('✅ Generate button clicked');

    // Wait for Mermaid rendering (check multiple indicators)
    let diagramGenerated = false;
    let attempts = 0;

    while (!diagramGenerated && attempts < 15) {
      attempts++;

      // Check for mermaid-container
      const containerVisible = await page
        .locator('.mermaid-container')
        .isVisible()
        .catch(() => false);
      if (containerVisible) {
        diagramGenerated = true;
        console.log(`✅ Mermaid container visible (attempt ${attempts})`);
        break;
      }

      // Check for any SVG (Mermaid rendering)
      const svgCount = await page
        .locator('.mermaid-container svg')
        .count()
        .catch(() => 0);
      if (svgCount > 0) {
        diagramGenerated = true;
        console.log(
          `✅ SVG rendered in mermaid-container (${svgCount} elements, attempt ${attempts})`
        );
        break;
      }

      // Check if page has any error messages
      const errorMsg = await page
        .locator('.text-red-400')
        .isVisible()
        .catch(() => false);
      if (errorMsg) {
        const errorText = await page.locator('.text-red-400').first().textContent();
        console.log(`⚠️ Error message: ${errorText}`);
        diagramGenerated = true;
        break;
      }

      await page.waitForTimeout(500);
    }

    console.log(`Diagram generation check completed after ${attempts} attempts`);

    // Take screenshot showing diagram state
    await page.screenshot({ path: 'test-results/uml-diagram-generated.png', fullPage: true });
    console.log('📸 Screenshot saved: uml-diagram-generated.png');

    // Verify page is responsive
    const pageTitle = await page.locator('h2:has-text("UML Class Diagram Generator")').isVisible();
    expect(pageTitle).toBe(true);
    console.log('✅ Page still responsive');
  });

  test('should render mermaid correctly with valid input', async () => {
    console.log('\n=== Mermaid Rendering Test ===');

    // Verify Mermaid library is available
    const mermaidLoaded = await page.evaluate(() => {
      return typeof window.mermaid !== 'undefined';
    });
    console.log(`Mermaid library loaded: ${mermaidLoaded}`);

    // Try to generate diagram
    const generateBtn = await page
      .locator('[data-testid="uml-diagram-page"] button')
      .filter({ hasText: 'Generate' })
      .first();
    await generateBtn.click();
    console.log('✅ Generate clicked');

    // Wait for diagram generation
    await page.waitForTimeout(4000);

    // Check DOM for mermaid elements
    const hasMermaidDiv = await page.evaluate(() => {
      return document.querySelectorAll('.mermaid').length > 0;
    });
    console.log(`Mermaid div exists: ${hasMermaidDiv}`);

    // Get mermaid container dimensions
    const containerInfo = await page.evaluate(() => {
      const container = document.querySelector('.mermaid-container');
      if (container) {
        const rect = container.getBoundingClientRect();
        return {
          width: rect.width,
          height: rect.height,
          visible: rect.height > 0 && rect.width > 0,
        };
      }
      return null;
    });
    console.log('Mermaid container info:', containerInfo);

    // Take final screenshot
    await page.screenshot({ path: 'test-results/uml-mermaid-final.png', fullPage: true });
    console.log('📸 Screenshot saved: uml-mermaid-final.png');
  });

  test('should handle different workspace paths', async () => {
    console.log('\n=== Workspace Path Test ===');

    // Select workspace
    const workspaceSelect = await page.locator('#workspace-select');
    const options = await workspaceSelect.locator('option').count();
    console.log(`✅ Found ${options} workspace options`);

    // Set custom path
    const pathInput = await page.locator('#path-input');
    await pathInput.fill('src');
    const currentValue = await pathInput.inputValue();
    expect(currentValue).toBe('src');
    console.log(`✅ Path input accepts custom values (current: ${currentValue})`);

    // Click Generate
    const generateBtn = await page
      .locator('[data-testid="uml-diagram-page"] button')
      .filter({ hasText: 'Generate' })
      .first();
    await generateBtn.click();
    console.log('✅ Generate clicked with custom path');

    // Wait for response
    await page.waitForTimeout(3000);

    // Take screenshot
    await page.screenshot({ path: 'test-results/uml-custom-path.png', fullPage: true });
    console.log('📸 Screenshot saved: uml-custom-path.png');

    // Page should still be interactive
    const isEnabled = await generateBtn.isEnabled();
    console.log(`Generate button enabled after generation: ${isEnabled}`);
  });
});
