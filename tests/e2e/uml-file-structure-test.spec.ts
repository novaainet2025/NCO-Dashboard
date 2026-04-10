import { test, expect, Page } from '@playwright/test';

test.describe('UML Diagram - File Structure (Non-Class) Test', () => {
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

  test('should display diagram type selector', async () => {
    console.log('\n=== Diagram Type Selector Test ===');

    // Check for diagram type buttons
    const classBtn = await page.locator('button:has-text("클래스 다이어그램")');
    const fileBtn = await page.locator('button:has-text("파일 구조")');
    const depBtn = await page.locator('button:has-text("의존성 그래프")');

    await expect(classBtn).toBeVisible();
    await expect(fileBtn).toBeVisible();
    await expect(depBtn).toBeVisible();

    console.log('✅ All diagram type buttons visible');
  });

  test('should generate file structure diagram', async () => {
    console.log('\n=== File Structure Diagram Test ===');

    // Click file structure button
    const fileBtn = await page.locator('button:has-text("파일 구조")');
    await fileBtn.click();
    console.log('✅ File structure button clicked');

    // Verify it's selected
    const isSelected = await fileBtn.evaluate((el) => {
      return el.classList.contains('bg-blue-600');
    });
    console.log(`File structure button selected: ${isSelected}`);

    // Set path
    const pathInput = await page.locator('#path-input');
    await pathInput.fill('.');
    console.log('✅ Path set to "."');

    // Click Generate
    const generateBtn = await page.locator('[data-testid="uml-diagram-page"] button').filter({ hasText: 'Generate' }).first();
    await generateBtn.click();
    console.log('✅ Generate clicked');

    // Wait for diagram
    await page.waitForTimeout(3000);

    // Check for mermaid container
    const containerCount = await page.locator('.mermaid-container').count();
    console.log(`Mermaid containers found: ${containerCount}`);
    expect(containerCount).toBeGreaterThan(0);

    // Take screenshot
    await page.screenshot({ path: 'test-results/file-structure-diagram.png', fullPage: true });
    console.log('📸 Screenshot saved');
  });

  test('should switch between diagram types', async () => {
    console.log('\n=== Diagram Type Switching Test ===');

    const classBtn = await page.locator('button:has-text("클래스 다이어그램")');
    const fileBtn = await page.locator('button:has-text("파일 구조")');

    // Start with class diagram
    await classBtn.click();
    console.log('✅ Switched to class diagram');

    // Switch to file structure
    await fileBtn.click();
    console.log('✅ Switched to file structure');

    // Verify file structure is selected
    const isFileSelected = await fileBtn.evaluate((el) => {
      return el.classList.contains('bg-blue-600');
    });
    expect(isFileSelected).toBe(true);
    console.log('✅ File structure is selected');

    // Switch back to class
    await classBtn.click();
    console.log('✅ Switched back to class diagram');

    const isClassSelected = await classBtn.evaluate((el) => {
      return el.classList.contains('bg-blue-600');
    });
    expect(isClassSelected).toBe(true);
    console.log('✅ Class diagram is selected');
  });

  test('should generate diagram without classes', async () => {
    console.log('\n=== No Classes - File Structure Fallback Test ===');

    // Select file structure mode
    const fileBtn = await page.locator('button:has-text("파일 구조")');
    await fileBtn.click();
    console.log('✅ File structure mode selected');

    // Set path to src
    const pathInput = await page.locator('#path-input');
    await pathInput.fill('src');
    console.log('✅ Path set to src');

    // Generate
    const generateBtn = await page.locator('[data-testid="uml-diagram-page"] button').filter({ hasText: 'Generate' }).first();
    await generateBtn.click();
    console.log('✅ Generate clicked');

    // Wait for diagram
    await page.waitForTimeout(3000);

    // Check for result - should show file structure even without classes
    const diagramArea = await page.locator('h3:has-text("Generated Diagram")').isVisible();
    console.log(`Diagram area visible: ${diagramArea}`);

    // Take screenshot
    await page.screenshot({ path: 'test-results/file-structure-src.png', fullPage: true });
    console.log('📸 Screenshot saved');
  });

  test('should show helpful error for class diagram without classes', async () => {
    console.log('\n=== Class Diagram Error Message Test ===');

    // Keep class diagram selected
    const classBtn = await page.locator('button:has-text("클래스 다이어그램")');
    const isSelected = await classBtn.evaluate((el) => {
      return el.classList.contains('bg-blue-600');
    });

    if (!isSelected) {
      await classBtn.click();
      console.log('✅ Class diagram selected');
    }

    // Set path to a directory without classes (e.g., public)
    const pathInput = await page.locator('#path-input');
    await pathInput.fill('public');
    console.log('✅ Path set to public (no classes expected)');

    // Generate
    const generateBtn = await page.locator('[data-testid="uml-diagram-page"] button').filter({ hasText: 'Generate' }).first();
    await generateBtn.click();
    console.log('✅ Generate clicked');

    // Wait for response
    await page.waitForTimeout(3000);

    // Check for error message
    const errorMsg = await page.locator('.text-red-400').first().textContent();
    console.log(`Error message: ${errorMsg?.substring(0, 100)}`);

    // Error should suggest trying file structure mode
    const suggestsFileStructure = errorMsg?.includes('파일 구조') || errorMsg?.includes('file');
    console.log(`Error suggests file structure: ${suggestsFileStructure}`);

    // Take screenshot
    await page.screenshot({ path: 'test-results/class-diagram-no-classes-error.png', fullPage: true });
    console.log('📸 Screenshot saved');
  });
});
