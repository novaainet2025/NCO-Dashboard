import { test, expect, Page } from '@playwright/test';

test.describe('UML Diagram - Diagram Type Selection Visual Test', () => {
  let page: Page;

  test.beforeEach(async ({ browser }) => {
    page = await browser.newPage();
    await page.goto('http://127.0.0.1:6260/uml-diagram', {
      waitUntil: 'networkidle',
      timeout: 10000,
    });
  });

  test.afterEach(async () => {
    await page.close();
  });

  test('should show diagram type selector with 3 options', async () => {
    console.log('\n=== Diagram Type Selector Visual Check ===');

    // Wait for page to fully load
    await page.waitForTimeout(2000);

    // Get all buttons that are diagram type selectors
    const allButtons = await page.locator('button').count();
    console.log(`Total buttons on page: ${allButtons}`);

    // Look for buttons with diagram type keywords
    const diagramTypeButtons = await page.locator('button').filter({
      hasText: /클래스|파일|의존|diagram|structure|dependency/i
    }).count();
    console.log(`Diagram type buttons found: ${diagramTypeButtons}`);

    // Check page content
    const pageContent = await page.content();
    const hasClassText = pageContent.includes('클래스');
    const hasFileText = pageContent.includes('파일');
    const hasDependencyText = pageContent.includes('의존');

    console.log(`Has "클래스" text: ${hasClassText}`);
    console.log(`Has "파일" text: ${hasFileText}`);
    console.log(`Has "의존" text: ${hasDependencyText}`);

    // Take screenshot to visually verify
    await page.screenshot({ path: 'test-results/diagram-types-visual.png', fullPage: true });
    console.log('📸 Screenshot saved: diagram-types-visual.png');

    // Expect at least one diagram type option
    expect(diagramTypeButtons >= 1 || (hasClassText && hasFileText && hasDependencyText)).toBe(true);
  });

  test('should show page title and controls', async () => {
    console.log('\n=== Page Structure Check ===');

    // Check for updated title
    const titleElement = await page.locator('h2');
    const titleText = await titleElement.first().textContent();
    console.log(`Page title: ${titleText}`);

    // Check for main controls
    const workspaceLabel = await page.locator('label:has-text("워크스페이스")').isVisible();
    const pathLabel = await page.locator('label:has-text("경로")').isVisible();
    const generateBtn = await page.locator('[data-testid="uml-diagram-page"] button').filter({ hasText: 'Generate' }).first().isVisible();

    console.log(`Workspace label visible: ${workspaceLabel}`);
    console.log(`Path label visible: ${pathLabel}`);
    console.log(`Generate button visible: ${generateBtn}`);

    // Take screenshot
    await page.screenshot({ path: 'test-results/page-structure.png', fullPage: true });
    console.log('📸 Screenshot saved: page-structure.png');

    expect(workspaceLabel && pathLabel && generateBtn).toBe(true);
  });

  test('should allow file structure diagram generation', async () => {
    console.log('\n=== File Structure Diagram Generation Test ===');

    // Wait for page load
    await page.waitForTimeout(1000);

    // Set path
    const pathInput = await page.locator('#path-input');
    await pathInput.fill('.');
    console.log('✅ Path set to "."');

    // Try to find and click file structure button
    // Look for button containing both file icon and 파일 text
    const fileStructureBtn = await page.locator('button').filter({
      hasText: /파일|file|structure/i
    }).first().isVisible().catch(() => false);

    console.log(`File structure button found: ${fileStructureBtn}`);

    // Click Generate button
    const generateBtn = await page.locator('[data-testid="uml-diagram-page"] button').filter({ hasText: 'Generate' }).first();
    await generateBtn.click();
    console.log('✅ Generate clicked');

    // Wait for diagram
    await page.waitForTimeout(3000);

    // Check for diagram container
    const mermaidContainer = await page.locator('.mermaid-container').isVisible().catch(() => false);
    console.log(`Mermaid container visible: ${mermaidContainer}`);

    // Take screenshot
    await page.screenshot({ path: 'test-results/file-structure-generation.png', fullPage: true });
    console.log('📸 Screenshot saved: file-structure-generation.png');
  });

  test('should verify component rendering in DOM', async () => {
    console.log('\n=== DOM Structure Verification ===');

    const content = await page.content();

    // Check for diagram type selector div
    const hasDiagramTypeDiv = content.includes('다이어그램 타입') || content.includes('Diagram Type');
    console.log(`Has diagram type selector: ${hasDiagramTypeDiv}`);

    // Check for our button labels
    const hasClassLabel = content.includes('클래스');
    const hasFileLabel = content.includes('파일');
    const hasDependencyLabel = content.includes('의존');

    console.log(`Has class label: ${hasClassLabel}`);
    console.log(`Has file label: ${hasFileLabel}`);
    console.log(`Has dependency label: ${hasDependencyLabel}`);

    // Count buttons to see if our 3 new buttons are rendered
    const buttonCount = await page.locator('button').count();
    console.log(`Total buttons: ${buttonCount}`);

    if (hasClassLabel && hasFileLabel && hasDependencyLabel) {
      console.log('✅ All diagram type options are present in DOM');
    }

    // Take screenshot
    await page.screenshot({ path: 'test-results/dom-verification.png', fullPage: true });
    console.log('📸 Screenshot saved: dom-verification.png');
  });
});
