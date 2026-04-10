import { test, expect } from '@playwright/test';

test('UML Diagram Page - Complete Test', async ({ page }) => {
  console.log('\n=== UML DIAGRAM PAGE - COMPLETE TEST ===\n');

  const errors: string[] = [];
  page.on('console', msg => {
    if (msg.type() === 'error') {
      errors.push(msg.text());
    }
  });

  // 1. Navigate
  console.log('1️⃣  Navigating to UML Diagram page...');
  const response = await page.goto('http://127.0.0.1:6260/uml-diagram', {
    waitUntil: 'domcontentloaded',
    timeout: 30000,
  });
  console.log(`   ✅ HTTP ${response?.status()}`);

  await page.waitForTimeout(2000);

  // 2. Check page content
  console.log('\n2️⃣  Checking page structure...');
  const html = await page.content();
  console.log(`   HTML size: ${(html.length / 1024).toFixed(1)}KB`);

  const title = await page.title();
  console.log(`   Page title: ${title}`);

  // 3. Find UML elements
  console.log('\n3️⃣  Looking for UML elements...');
  const heading = await page.locator('h2').filter({ hasText: /UML/ }).first();
  const headingText = await heading.textContent();
  console.log(`   Heading: "${headingText?.trim()}"`);

  // 4. Check form elements
  console.log('\n4️⃣  Form elements...');
  const pathInput = await page.locator('input').first();
  const hasInput = await pathInput.isVisible().catch(() => false);
  console.log(`   Path input visible: ${hasInput}`);

  const buttons = await page.locator('button').all();
  console.log(`   Total buttons: ${buttons.length}`);

  // Find Generate button
  let generateBtn = null;
  for (const btn of buttons) {
    const text = await btn.textContent();
    if (text?.includes('Generate')) {
      generateBtn = btn;
      console.log(`   ✅ Found "Generate" button`);
      break;
    }
  }

  // 5. Test Generate functionality
  if (generateBtn) {
    console.log('\n5️⃣  Testing Generate button...');
    console.log('   Clicking...');
    await generateBtn.click({ force: true });

    console.log('   Waiting for processing...');
    await page.waitForTimeout(4000);

    // Check for diagram output
    const diagramArea = await page.locator('text=/Generated Diagram/i').isVisible().catch(() => false);
    console.log(`   Diagram area visible: ${diagramArea}`);

    // Check for SVG/Mermaid elements
    const svgCount = await page.locator('svg').count();
    const mermaidDivs = await page.locator('[class*="mermaid"]').count();
    console.log(`   SVG elements: ${svgCount}`);
    console.log(`   Mermaid divs: ${mermaidDivs}`);

    // Check for error messages
    const errorMsgs = await page.locator('.text-red-400').count();
    console.log(`   Error messages: ${errorMsgs}`);

    if (errorMsgs > 0) {
      const errorText = await page.locator('.text-red-400').first().textContent();
      console.log(`   Error: ${errorText?.substring(0, 80)}`);
    }
  }

  // 6. Take screenshot
  console.log('\n6️⃣  Taking screenshot...');
  await page.screenshot({ path: '/tmp/uml-working-test.png', fullPage: true });
  console.log('   ✅ /tmp/uml-working-test.png');

  // 7. Console errors summary
  console.log(`\n7️⃣  Console Errors: ${errors.length}`);
  if (errors.length > 0) {
    console.log('   Errors:');
    errors.slice(0, 3).forEach(e => {
      console.log(`   - ${e.substring(0, 80)}`);
    });
  } else {
    console.log('   ✅ No console errors!');
  }

  // Assertions
  expect(response?.status()).toBe(200);
  expect(html.length).toBeGreaterThan(100000);
  expect(heading).toBeVisible();
  expect(generateBtn).toBeTruthy();
  expect(errors.filter(e => e.includes('Mermaid') || e.includes('undefined')).length).toBe(0);
});
