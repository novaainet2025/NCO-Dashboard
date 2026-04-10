import { test, expect } from '@playwright/test';

test('UML Diagram - Final Test After Fixes', async ({ page }) => {
  console.log('=== FINAL UML DIAGRAM TEST ===\n');

  const errors = [];
  const logs = [];

  page.on('console', msg => {
    const text = msg.text();
    if (msg.type() === 'error') {
      errors.push(text);
      console.error(`[Browser Error] ${text.substring(0, 100)}`);
    }
    if (msg.type() === 'log') {
      logs.push(text);
      if (text.includes('Diagram') || text.includes('Mermaid') || text.includes('[UML')) {
        console.log(`[Browser Log] ${text.substring(0, 100)}`);
      }
    }
  });

  // Navigate to UML diagram page
  console.log('1️⃣  Navigating to UML diagram page...\n');
  const response = await page.goto('http://127.0.0.1:6260/uml-diagram', { waitUntil: 'networkidle' });
  console.log(`   Response status: ${response?.status()}\n`);

  await page.waitForTimeout(1500);

  // Check page structure
  const hasTitle = await page.locator('h2:has-text("UML Class Diagram Generator")').isVisible();
  const hasGenBtn = await page.locator('[data-testid="uml-diagram-page"] button:has-text("Generate")').isVisible();
  const hasDiagramArea = await page.locator('text=/Generated Diagram/i').isVisible();

  console.log('2️⃣  Page elements check:');
  console.log(`   ✓ Title: ${hasTitle}`);
  console.log(`   ✓ Generate Button: ${hasGenBtn}`);
  console.log(`   ✓ Diagram Area: ${hasDiagramArea}\n`);

  if (hasGenBtn) {
    console.log('3️⃣  Clicking Generate button...\n');
    const generateBtn = page.locator('[data-testid="uml-diagram-page"] button:has-text("Generate")');
    await generateBtn.click({ force: true });

    // Wait for processing
    console.log('4️⃣  Waiting for diagram generation...\n');
    await page.waitForTimeout(4000);

    // Check for diagram content
    const svgCount = await page.locator('svg').count();
    const mermaidClasses = await page.locator('[class*="mermaid"]').count();
    const hasErrorMsg = await page.locator('text=/Error rendering/i').isVisible().catch(() => false);

    console.log('5️⃣  Diagram rendering check:');
    console.log(`   SVG elements: ${svgCount}`);
    console.log(`   Mermaid elements: ${mermaidClasses}`);
    console.log(`   Has error message: ${hasErrorMsg}\n`);

    // Check for successful rendering indicators
    const hasClassDiagram = await page.locator('text=/classDiagram/i').isVisible().catch(() => false);
    const hasFlowchart = await page.locator('text=/graph TD/i').isVisible().catch(() => false);
    const hasLoadingMsg = await page.locator('text=/Loading diagram/i').isVisible().catch(() => false);
    const noDataMsg = await page.locator('text=/Not found|extracted 0/i').isVisible().catch(() => false);

    console.log('6️⃣  Diagram content indicators:');
    console.log(`   Has class diagram code: ${hasClassDiagram}`);
    console.log(`   Has flowchart code: ${hasFlowchart}`);
    console.log(`   Shows loading message: ${hasLoadingMsg}`);
    console.log(`   Shows no data message: ${noDataMsg}`);
  }

  // Final error/log summary
  console.log('\n7️⃣  Error & Log Summary:');
  const criticalErrors = errors.filter(e => e.includes('createElementNS') || e.includes('404'));
  console.log(`   Critical errors (createElementNS/404): ${criticalErrors.length}`);
  console.log(`   Total console errors: ${errors.length}`);
  console.log(`   Total console logs: ${logs.length}`);

  if (criticalErrors.length > 0) {
    console.log('\n   Critical errors found:');
    criticalErrors.forEach(err => console.log(`   - ${err.substring(0, 80)}`));
  }

  // Take final screenshot
  await page.screenshot({ path: '/tmp/uml-final-test.png', fullPage: true });
  console.log('\n✓ Screenshot saved: /tmp/uml-final-test.png');

  // Assertions
  expect(hasTitle).toBe(true);
  expect(hasGenBtn).toBe(true);
  expect(hasDiagramArea).toBe(true);
  expect(criticalErrors.length).toBe(0);
});
