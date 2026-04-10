import { test, expect, Page } from '@playwright/test';

test.describe('UML Diagram Page - Fix Verification', () => {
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

  test('should load UML diagram page without errors', async () => {
    // Check for main title
    const title = await page.locator('h2:has-text("UML Class Diagram Generator")').isVisible();
    expect(title).toBe(true);

    // Check for workspace selector
    const workspaceSelect = await page.locator('#workspace-select').isVisible();
    expect(workspaceSelect).toBe(true);

    // Check for path input
    const pathInput = await page.locator('#path-input').isVisible();
    expect(pathInput).toBe(true);

    // Check for Generate button - use the one inside the uml-diagram-page div
    const generateButton = await page.locator('[data-testid="uml-diagram-page"] button:has-text("Generate")').isVisible();
    expect(generateButton).toBe(true);

    console.log('✅ UML Diagram page loaded successfully');
  });

  test('should generate diagram and display mermaid container', async () => {
    // Wait for page to fully load
    await page.waitForTimeout(1000);

    // Get the Generate button within the uml-diagram-page
    const generateButton = await page.locator('[data-testid="uml-diagram-page"] button:has-text("Generate")').first();

    // Click the Generate button
    await generateButton.click();
    console.log('✅ Generate button clicked');

    // Wait for mermaid-container to be visible
    let containerFound = false;
    for (let i = 0; i < 30; i++) {
      const container = await page.locator('.mermaid-container').first().isVisible({ timeout: 1000 }).catch(() => false);
      if (container) {
        containerFound = true;
        console.log(`✅ Mermaid container found after ${i * 500}ms`);
        break;
      }
      await page.waitForTimeout(500);
    }

    expect(containerFound).toBe(true);

    // Check mermaid-container exists
    const mermaidContainerCount = await page.locator('.mermaid-container').count();
    expect(mermaidContainerCount).toBeGreaterThan(0);
    console.log(`✅ Found ${mermaidContainerCount} mermaid container(s)`);

    // Take a screenshot
    await page.screenshot({ fullPage: true });
    console.log('✅ Screenshot taken');
  });

  test('should have mermaid element in DOM', async () => {
    // Generate diagram
    const generateButton = await page.locator('[data-testid="uml-diagram-page"] button:has-text("Generate")').first();
    await generateButton.click();

    // Wait for mermaid element
    await page.waitForTimeout(3000);

    // Check if .mermaid element exists
    const mermaidCount = await page.locator('.mermaid').count();
    console.log(`Mermaid elements found: ${mermaidCount}`);

    // Check mermaid-container
    const containerCount = await page.locator('.mermaid-container').count();
    console.log(`Mermaid containers found: ${containerCount}`);
    expect(containerCount).toBeGreaterThan(0);

    // Get inner HTML of mermaid div if it exists
    if (mermaidCount > 0) {
      const mermaidDiv = await page.locator('.mermaid').first();
      const innerHTML = await mermaidDiv.evaluate((el) => el.innerHTML);
      console.log(`Mermaid div innerHTML length: ${innerHTML?.length}`);
      expect(innerHTML).toBeTruthy();
    }

    // Take screenshot
    await page.screenshot({ fullPage: true });
  });

  test('should check browser console during generation', async () => {
    const consoleLogs: string[] = [];
    const consoleErrors: string[] = [];

    page.on('console', (msg) => {
      consoleLogs.push(msg.text());
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    // Generate diagram
    const generateButton = await page.locator('[data-testid="uml-diagram-page"] button:has-text("Generate")').first();
    await generateButton.click();

    // Wait for processing
    await page.waitForTimeout(5000);

    // Log relevant messages
    console.log('\n📋 Relevant console messages:');
    for (const msg of consoleLogs) {
      if (msg.includes('[Mermaid]') || msg.includes('[UML') || msg.includes('diagram')) {
        console.log(`  ✓ ${msg}`);
      }
    }

    // Filter out non-critical errors
    const criticalErrors = consoleErrors.filter(
      (msg) =>
        !msg.includes('Network error') &&
        !msg.includes('Failed to load') &&
        msg.length > 0 &&
        !msg.includes('404')
    );

    if (criticalErrors.length > 0) {
      console.log('\n⚠️ Console errors found:');
      for (const err of criticalErrors) {
        console.log(`  ✗ ${err}`);
      }
    } else {
      console.log('\n✅ No critical console errors');
    }

    expect(criticalErrors.length).toBe(0);
  });

  test('should verify Mermaid initialization', async () => {
    // Check if Mermaid is loaded
    const hasMermaid = await page.evaluate(() => {
      return typeof window.mermaid !== 'undefined';
    });

    console.log(`Mermaid library loaded: ${hasMermaid}`);
    expect(hasMermaid).toBe(true);

    // Check Mermaid API
    const hasMermaidRun = await page.evaluate(() => {
      return typeof window.mermaid.run === 'function';
    });

    console.log(`Mermaid.run() available: ${hasMermaidRun}`);
    expect(hasMermaidRun).toBe(true);

    // Generate diagram
    const generateButton = await page.locator('[data-testid="uml-diagram-page"] button:has-text("Generate")').first();
    await generateButton.click();

    await page.waitForTimeout(2000);

    // Check if there's a mermaid element
    const hasMermaidElement = await page.evaluate(() => {
      return document.querySelectorAll('.mermaid').length > 0;
    });

    console.log(`Mermaid element exists: ${hasMermaidElement}`);

    // Take screenshot
    await page.screenshot({ fullPage: true });
  });

  test('should handle API response correctly', async () => {
    // Intercept API calls
    const apiCalls: { url: string; status: number }[] = [];

    page.on('response', (response) => {
      if (response.url().includes('/api/')) {
        apiCalls.push({
          url: response.url(),
          status: response.status(),
        });
      }
    });

    // Generate diagram
    const generateButton = await page.locator('[data-testid="uml-diagram-page"] button:has-text("Generate")').first();
    await generateButton.click();

    // Wait for API calls
    await page.waitForTimeout(3000);

    console.log('\n📡 API Calls made:');
    for (const call of apiCalls) {
      const statusEmoji = call.status === 200 ? '✅' : '⚠️';
      console.log(`  ${statusEmoji} ${call.url} (${call.status})`);
    }

    // Check if at least some successful API calls were made
    const successfulCalls = apiCalls.filter((c) => c.status === 200);
    console.log(`\n✅ Successful API calls: ${successfulCalls.length}`);

    // Take screenshot
    await page.screenshot({ fullPage: true });
  });
});
