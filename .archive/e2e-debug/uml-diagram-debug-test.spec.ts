import { test, expect } from '@playwright/test';

test.describe('UML Diagram Debug Test with Chrome DevTools', () => {
  test('should verify API endpoint and generate diagram', async ({ page, context }) => {
    // Enable console logging
    page.on('console', (msg) => {
      console.log(`[Browser Console] ${msg.type()}: ${msg.text()}`);
    });

    // Monitor all network requests
    const requests: Array<{ url: string; status: number; method: string }> = [];
    page.on('request', (request) => {
      if (request.url().includes('/api/')) {
        requests.push({
          url: request.url(),
          method: request.method(),
          status: 0, // Will be updated in response handler
        });
      }
    });

    page.on('response', (response) => {
      const url = response.url();
      if (url.includes('/api/')) {
        const req = requests.find((r) => r.url === url);
        if (req) {
          req.status = response.status();
        }
        console.log(`[Network] ${response.request().method()} ${url}: ${response.status()}`);
      }
    });

    // Navigate to UML diagram page
    await page.goto('http://127.0.0.1:6260/uml-diagram', { waitUntil: 'networkidle' });

    // Wait for page to load
    await page.waitForSelector('[data-testid="uml-diagram-page"]', { timeout: 10000 });

    // Take initial screenshot
    await page.screenshot({ path: 'test-results/uml-debug-1-initial.png', fullPage: true });

    // Check if workspace selector is populated
    const workspaceSelect = page.locator('select#workspace-select');
    await expect(workspaceSelect).toBeVisible();

    // Wait for workspaces to load
    await page.waitForTimeout(2000);

    // Check path input
    const pathInput = page.locator('input#path-input');
    await expect(pathInput).toBeVisible();
    const pathValue = await pathInput.inputValue();
    console.log(`[Test] Path input value: ${pathValue}`);

    // Click Generate button (use more specific selector)
    const generateButton = page.locator(
      '[data-testid="uml-diagram-page"] button:has-text("Generate")'
    );
    await expect(generateButton).toBeVisible();

    console.log('[Test] Clicking Generate button...');
    await generateButton.click();

    // Wait for API requests
    await page.waitForTimeout(3000);

    // Check network requests
    console.log('\n[Network Requests Summary]:');
    requests.forEach((req) => {
      console.log(`  ${req.method} ${req.url}: ${req.status}`);
    });

    // Check for /api/diagram/classes requests
    const diagramClassRequests = requests.filter((r) => r.url.includes('/api/diagram/classes'));
    console.log(`\n[Diagram Classes API Requests]: ${diagramClassRequests.length}`);
    diagramClassRequests.forEach((req) => {
      console.log(`  Status: ${req.status}, URL: ${req.url}`);
    });

    // Take screenshot after generation attempt
    await page.screenshot({ path: 'test-results/uml-debug-2-after-generate.png', fullPage: true });

    // Check for loading state
    const loadingText = page.locator('text=Loading diagram...');
    const isLoading = await loadingText.isVisible().catch(() => false);
    console.log(`[Test] Is loading: ${isLoading}`);

    // Wait a bit more for completion
    await page.waitForTimeout(5000);

    // Check for error messages
    const errorMessage = page.locator('.text-red-400');
    const hasError = await errorMessage.isVisible().catch(() => false);
    if (hasError) {
      const errorText = await errorMessage.textContent();
      console.log(`[Test] Error message: ${errorText}`);
    }

    // Check for Mermaid diagram
    const mermaidElement = page.locator('.mermaid, svg');
    const hasDiagram = await mermaidElement
      .first()
      .isVisible()
      .catch(() => false);
    console.log(`[Test] Has diagram: ${hasDiagram}`);

    // Final screenshot
    await page.screenshot({ path: 'test-results/uml-debug-3-final.png', fullPage: true });

    // Verify API endpoint directly
    console.log('\n[Direct API Test]:');
    const apiResponse = await page.request.post('http://127.0.0.1:6260/api/diagram/classes', {
      data: {
        filePath: '/mnt/d/NCO-Dashboard/src/App.tsx',
      },
    });

    console.log(`  Status: ${apiResponse.status()}`);
    if (apiResponse.status() === 200) {
      const body = await apiResponse.json();
      console.log(`  Response: ${JSON.stringify(body).substring(0, 200)}...`);
      expect(Array.isArray(body)).toBe(true);
    } else {
      const body = await apiResponse.text();
      console.log(`  Error: ${body}`);
    }

    // Summary
    console.log('\n[Test Summary]:');
    console.log(`  Total API requests: ${requests.length}`);
    console.log(`  Diagram classes requests: ${diagramClassRequests.length}`);
    console.log(
      `  Successful requests: ${requests.filter((r) => r.status >= 200 && r.status < 300).length}`
    );
    console.log(`  404 requests: ${requests.filter((r) => r.status === 404).length}`);
    console.log(`  Has diagram: ${hasDiagram}`);
    console.log(`  Has error: ${hasError}`);
  });

  test('should test API endpoint with different file paths', async ({ page }) => {
    const testFiles = [
      '/mnt/d/NCO-Dashboard/src/App.tsx',
      '/mnt/d/NCO-Dashboard/src/components/diagram/UMLDiagramView.tsx',
      '/mnt/d/NCO-Dashboard/vite-diagram-plugin.ts',
    ];

    for (const filePath of testFiles) {
      console.log(`\n[Testing file]: ${filePath}`);

      const response = await page.request.post('http://127.0.0.1:6260/api/diagram/classes', {
        data: { filePath },
      });

      console.log(`  Status: ${response.status()}`);

      if (response.status() === 200) {
        const body = await response.json();
        console.log(`  Classes found: ${Array.isArray(body) ? body.length : 0}`);
        if (Array.isArray(body) && body.length > 0) {
          console.log(`  First class: ${body[0].name} (${body[0].type})`);
        }
      } else {
        const body = await response.text();
        console.log(`  Error: ${body.substring(0, 200)}`);
      }
    }
  });
});
