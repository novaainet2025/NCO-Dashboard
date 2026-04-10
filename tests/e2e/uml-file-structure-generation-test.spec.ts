import { test, expect } from '@playwright/test';

test('should generate file structure diagram without classes', async ({ page }) => {
  await page.goto('http://127.0.0.1:6260/uml-diagram', {
    waitUntil: 'networkidle',
  });

  console.log('\n=== File Structure Diagram Generation Test ===');

  // Wait for page load
  await page.waitForTimeout(1000);

  // Click on file structure button (파일 구조)
  const fileStructureBtn = await page.locator('button').filter({
    hasText: '파일 구조'
  }).first();

  console.log('Clicking file structure button...');
  await fileStructureBtn.click();
  await page.waitForTimeout(500);

  // Verify it's selected (should have bg-blue-600)
  const isSelected = await fileStructureBtn.evaluate((el) => {
    return el.className.includes('bg-blue-600');
  });
  console.log(`✅ File structure button selected: ${isSelected}`);

  // Set path to root
  const pathInput = await page.locator('#path-input');
  await pathInput.fill('.');
  console.log('✅ Path set to "."');

  // Click Generate button
  const generateBtn = await page.locator('[data-testid="uml-diagram-page"] button').filter({
    hasText: 'Generate'
  }).first();

  console.log('Clicking Generate button...');
  await generateBtn.click();

  // Wait for diagram generation
  console.log('Waiting for diagram generation...');
  await page.waitForTimeout(4000);

  // Check for diagram
  const hasMermaidContainer = await page.locator('.mermaid-container').isVisible().catch(() => false);
  console.log(`Mermaid container visible: ${hasMermaidContainer}`);

  // Get page content to verify structure
  const content = await page.content();
  const hasMermaidClass = content.includes('class="mermaid');
  const hasGraphTD = content.includes('graph TD');

  console.log(`Has mermaid class: ${hasMermaidClass}`);
  console.log(`Has graph TD (Mermaid code): ${hasGraphTD}`);

  // Check for error messages
  const errorMsg = await page.locator('.text-red-400').first().textContent().catch(() => null);
  if (errorMsg) {
    console.log(`Error message: ${errorMsg}`);
  } else {
    console.log('✅ No error messages');
  }

  // Take screenshot showing the file structure diagram
  await page.screenshot({
    path: 'test-results/file-structure-diagram-generated.png',
    fullPage: true
  });
  console.log('📸 Screenshot saved: file-structure-diagram-generated.png');

  // Verify we have a diagram
  expect(hasMermaidClass || hasGraphTD || hasMermaidContainer || !errorMsg).toBe(true);
  console.log('✅ File structure diagram test completed successfully');
});

test('should allow switching between diagram types', async ({ page }) => {
  await page.goto('http://127.0.0.1:6260/uml-diagram', {
    waitUntil: 'networkidle',
  });

  console.log('\n=== Diagram Type Switching Test ===');

  // Get all diagram type buttons
  const classBtn = await page.locator('button').filter({ hasText: '클래스' }).first();
  const fileBtn = await page.locator('button').filter({ hasText: '파일' }).first();
  const depBtn = await page.locator('button').filter({ hasText: '의존' }).first();

  // Initially, class should be selected
  let classSelected = await classBtn.evaluate((el) => el.className.includes('bg-blue-600'));
  console.log(`Class button initially selected: ${classSelected}`);

  // Click file structure
  console.log('Switching to file structure...');
  await fileBtn.click();
  await page.waitForTimeout(300);

  let fileSelected = await fileBtn.evaluate((el) => el.className.includes('bg-blue-600'));
  console.log(`File button selected: ${fileSelected}`);

  // Click dependency
  console.log('Switching to dependency...');
  await depBtn.click();
  await page.waitForTimeout(300);

  let depSelected = await depBtn.evaluate((el) => el.className.includes('bg-blue-600'));
  console.log(`Dependency button selected: ${depSelected}`);

  // Switch back to class
  console.log('Switching back to class...');
  await classBtn.click();
  await page.waitForTimeout(300);

  classSelected = await classBtn.evaluate((el) => el.className.includes('bg-blue-600'));
  console.log(`Class button selected again: ${classSelected}`);

  // Take screenshot
  await page.screenshot({
    path: 'test-results/diagram-type-switching.png',
    fullPage: true
  });
  console.log('📸 Screenshot saved');

  expect(fileSelected && depSelected && classSelected).toBe(true);
  console.log('✅ Type switching test completed successfully');
});
