import { test, expect } from '@playwright/test';

test('UML Diagram - Mermaid Rendering Fix Test', async ({ page }) => {
  console.log('=== TESTING MERMAID FIX ===\n');

  const errors = [];
  const logs = [];

  page.on('console', msg => {
    const text = msg.text();
    if (msg.type() === 'error') {
      errors.push(text);
      console.error(`[Browser Error] ${text}`);
    } else if (msg.type() === 'log' && text.includes('Mermaid')) {
      logs.push(text);
      console.log(`[Browser Log] ${text}`);
    }
  });

  page.on('pageerror', error => {
    errors.push(error.message);
    console.error(`[Page Error] ${error.message}`);
  });

  // Navigate to UML diagram page
  console.log('Navigating to UML diagram page...\n');
  await page.goto('http://127.0.0.1:6260/uml-diagram', { waitUntil: 'networkidle' });

  // Wait for page to fully load
  await page.waitForTimeout(2000);

  // Check if Generate button is visible
  const generateBtn = await page.locator('button:has-text("Generate")').first();
  const btnExists = await generateBtn.isVisible();
  console.log(`✓ Generate button exists: ${btnExists}\n`);

  if (btnExists) {
    console.log('Clicking Generate button...\n');
    await generateBtn.click({ force: true });

    // Wait for API response and rendering
    await page.waitForTimeout(3000);

    // Check for Mermaid diagram container
    const mermaidDivs = await page.locator('[id^="mermaid-diagram-"]').count();
    console.log(`Mermaid diagram containers found: ${mermaidDivs}`);

    // Check for SVG elements (Mermaid renders to SVG)
    const svgElements = await page.locator('svg').count();
    console.log(`SVG elements found: ${svgElements}`);

    // Check for error messages in the diagram area
    const errorText = await page.locator('.text-red-400').first().textContent().catch(() => null);
    if (errorText) {
      console.log(`\n⚠️  Error message found: ${errorText}`);
    }

    // Check page for success indicators
    const diagramArea = await page.locator('text=/Generated Diagram/i').isVisible();
    console.log(`Diagram area visible: ${diagramArea}`);
  }

  // Summary
  console.log('\n=== SUMMARY ===');
  console.log(`Browser Errors: ${errors.length}`);
  if (errors.length > 0) {
    console.log('Errors:');
    errors.slice(0, 5).forEach(err => console.log(`  - ${err}`));
  }
  console.log(`Mermaid Logs: ${logs.length}`);
  if (logs.length > 0) {
    console.log('Logs:');
    logs.slice(0, 5).forEach(log => console.log(`  - ${log}`));
  }

  // Take screenshot
  await page.screenshot({ path: '/tmp/uml-after-fix.png', fullPage: true });
  console.log('\n✓ Screenshot saved');

  // Basic expectation
  expect(btnExists).toBe(true);
  expect(errors.filter(e => e.includes('createElementNS')).length).toBe(0);
});
