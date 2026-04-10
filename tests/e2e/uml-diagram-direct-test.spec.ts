import { test, expect } from '@playwright/test';

test.describe('UML Diagram Page - Direct Visual Test', () => {
  test('Load and verify UML diagram page', async ({ page }) => {
    console.log('\n=== UML DIAGRAM DIRECT TEST ===\n');

    // Navigate to UML diagram page
    console.log('📍 Navigating to http://127.0.0.1:6260/uml-diagram');
    const response = await page.goto('http://127.0.0.1:6260/uml-diagram', {
      waitUntil: 'domcontentloaded',
      timeout: 30000,
    });

    console.log(`✅ Response: ${response?.status()} ${response?.statusText()}`);
    await page.waitForTimeout(2000);

    // 1. Check page title
    const pageTitle = await page.title();
    console.log(`\n📄 Page Title: ${pageTitle}`);

    // 2. Check main heading
    const heading = await page.locator('h2').first().textContent();
    console.log(`📌 Main Heading: ${heading}`);

    // 3. List all buttons
    const buttons = await page.locator('button').all();
    console.log(`\n🔘 Buttons found: ${buttons.length}`);
    for (let i = 0; i < Math.min(5, buttons.length); i++) {
      const text = await buttons[i].textContent();
      console.log(`   ${i + 1}. ${text?.trim()}`);
    }

    // 4. Check for UML page container
    const umlPageContainer = await page.locator('[data-testid="uml-diagram-page"]');
    const isVisible = await umlPageContainer.isVisible();
    console.log(`\n📦 UML Page Container Visible: ${isVisible}`);

    // 5. Find and click Generate button
    console.log('\n🖱️  Looking for Generate button...');
    const generateBtn = page.locator('button').filter({ hasText: /Generate/i });
    const generateCount = await generateBtn.count();
    console.log(`   Found ${generateCount} Generate button(s)`);

    if (generateCount > 0) {
      const btnText = await generateBtn.first().textContent();
      console.log(`   Button text: "${btnText?.trim()}"`);

      // Take screenshot before click
      await page.screenshot({
        path: '/tmp/uml-before-generate.png',
        fullPage: true
      });
      console.log('   📸 Screenshot before: /tmp/uml-before-generate.png');

      // Click the button
      console.log('\n   ⏳ Clicking Generate button...');
      await generateBtn.first().click({ force: true });

      // Wait for processing
      await page.waitForTimeout(4000);

      // Take screenshot after click
      await page.screenshot({
        path: '/tmp/uml-after-generate.png',
        fullPage: true
      });
      console.log('   📸 Screenshot after: /tmp/uml-after-generate.png');

      // Check for diagram elements
      const mermaidElements = await page.locator('[class*="mermaid"]').count();
      const svgElements = await page.locator('svg').count();
      const errorMessages = await page.locator('.text-red-400').count();

      console.log(`\n📊 Results:`);
      console.log(`   Mermaid elements: ${mermaidElements}`);
      console.log(`   SVG elements: ${svgElements}`);
      console.log(`   Error messages: ${errorMessages}`);

      if (errorMessages > 0) {
        const errorText = await page.locator('.text-red-400').first().textContent();
        console.log(`   Error text: ${errorText?.substring(0, 100)}`);
      }

      // Check for diagram output area
      const diagramArea = await page.locator('text=/Generated Diagram/i').isVisible().catch(() => false);
      console.log(`   Diagram area visible: ${diagramArea}`);
    }

    // 6. Check console for errors
    const errors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') {
        errors.push(msg.text());
      }
    });

    await page.waitForTimeout(2000);
    console.log(`\n⚠️  Console Errors: ${errors.length}`);
    if (errors.length > 0) {
      console.log('   Top 3 errors:');
      errors.slice(0, 3).forEach(err => {
        console.log(`   - ${err.substring(0, 80)}`);
      });
    }

    // 7. Check page content
    console.log(`\n📝 Page Content Check:`);
    const bodyText = await page.locator('body').textContent();
    console.log(`   Total content length: ${bodyText?.length} characters`);
    console.log(`   Contains "UML": ${bodyText?.includes('UML')}`);
    console.log(`   Contains "Generate": ${bodyText?.includes('Generate')}`);
    console.log(`   Contains "Diagram": ${bodyText?.includes('Diagram')}`);

    // Summary
    console.log(`\n✅ TEST COMPLETE`);
    console.log(`Screenshots saved:`);
    console.log(`  - Before: /tmp/uml-before-generate.png`);
    console.log(`  - After: /tmp/uml-after-generate.png`);

    // Assertions
    expect(response?.status()).toBe(200);
    expect(pageTitle).toBeTruthy();
    expect(isVisible).toBe(true);
    expect(buttons.length).toBeGreaterThan(0);
  });

  test('Check network requests', async ({ page }) => {
    console.log('\n=== NETWORK REQUEST TEST ===\n');

    const networkLog: { url: string; status: number; method: string }[] = [];

    page.on('response', response => {
      const url = response.url();
      if (url.includes('/api/')) {
        networkLog.push({
          url: url.split('/api/')[1],
          status: response.status(),
          method: response.request().method(),
        });
      }
    });

    // Navigate
    console.log('📍 Loading UML diagram page...');
    await page.goto('http://127.0.0.1:6260/uml-diagram', {
      waitUntil: 'networkidle',
    });

    await page.waitForTimeout(2000);

    // Click Generate
    const generateBtn = page.locator('button').filter({ hasText: /Generate/i });
    if (await generateBtn.isVisible()) {
      console.log('🖱️  Clicking Generate button...');
      await generateBtn.first().click({ force: true });
      await page.waitForTimeout(3000);
    }

    // Report network activity
    console.log(`\n📡 API Requests: ${networkLog.length}`);
    const grouped = networkLog.reduce((acc, req) => {
      const key = `${req.method} ${req.url}`;
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    Object.entries(grouped)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .forEach(([req, count]) => {
        console.log(`   ${req}: ${count}x`);
      });

    // Check for errors
    const errors = networkLog.filter(r => r.status >= 400);
    console.log(`\n❌ Failed Requests: ${errors.length}`);
    if (errors.length > 0) {
      errors.slice(0, 5).forEach(err => {
        console.log(`   ${err.status} ${err.method} ${err.url}`);
      });
    } else {
      console.log('   ✅ All requests successful!');
    }

    expect(networkLog.length).toBeGreaterThan(0);
  });
});
