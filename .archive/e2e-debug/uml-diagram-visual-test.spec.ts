import { test, expect } from '@playwright/test';

test.describe('UML Diagram Page Visual Test', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to UML diagram page
    await page.goto('http://127.0.0.1:6260/uml-diagram');

    // Wait for page to load
    await page.waitForSelector('[data-testid="uml-diagram-page"]', { timeout: 10000 });
  });

  test('should load UML diagram page successfully', async ({ page }) => {
    // Check if page is loaded
    const pageElement = await page.locator('[data-testid="uml-diagram-page"]');
    await expect(pageElement).toBeVisible();

    // Take screenshot
    await page.screenshot({ path: 'test-results/uml-diagram-initial.png', fullPage: true });
  });

  test('should display workspace selector', async ({ page }) => {
    // Check for workspace selector
    const workspaceSelect = page.locator('select').first();
    await expect(workspaceSelect).toBeVisible();

    // Take screenshot
    await page.screenshot({
      path: 'test-results/uml-diagram-workspace-selector.png',
      fullPage: true,
    });
  });

  test('should display path input field', async ({ page }) => {
    // Check for path input
    const pathInput = page.locator('input[type="text"]').first();
    await expect(pathInput).toBeVisible();

    // Check default value is '.'
    const defaultValue = await pathInput.inputValue();
    expect(defaultValue).toBe('.');

    // Take screenshot
    await page.screenshot({ path: 'test-results/uml-diagram-path-input.png', fullPage: true });
  });

  test('should display Generate button', async ({ page }) => {
    // Check for Generate button
    const generateButton = page.locator('button:has-text("Generate")').first();
    await expect(generateButton).toBeVisible();

    // Take screenshot
    await page.screenshot({ path: 'test-results/uml-diagram-generate-button.png', fullPage: true });
  });

  test('should generate UML diagram when clicking Generate', async ({ page }) => {
    // Monitor network requests
    const apiRequests: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes('/api/diagram/classes')) {
        apiRequests.push(request.url());
      }
    });

    // Click Generate button
    const generateButton = page.locator('button:has-text("Generate")').first();
    await generateButton.click();

    // Wait for loading state
    await page.waitForTimeout(1000);

    // Check if API requests were made
    console.log('API Requests made:', apiRequests);

    // Wait for diagram to appear or error message
    await page.waitForTimeout(5000);

    // Check for either diagram or error message
    const diagramArea = page.locator('.mermaid, [data-testid="diagram-container"], .error-message');
    await expect(diagramArea.first()).toBeVisible({ timeout: 10000 });

    // Take screenshot
    await page.screenshot({ path: 'test-results/uml-diagram-after-generate.png', fullPage: true });
  });

  test('should handle API errors gracefully', async ({ page }) => {
    // Intercept API requests to simulate errors
    await page.route('**/api/diagram/classes', (route) => {
      route.fulfill({
        status: 404,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Not found' }),
      });
    });

    // Click Generate button
    const generateButton = page.locator('button:has-text("Generate")').first();
    await generateButton.click();

    // Wait for error handling
    await page.waitForTimeout(3000);

    // Check for error message or fallback
    const errorElement = page.locator('.error, [role="alert"], .text-red-500, .text-yellow-500');
    const errorVisible = await errorElement
      .first()
      .isVisible()
      .catch(() => false);

    if (errorVisible) {
      console.log('Error message displayed:', await errorElement.first().textContent());
    }

    // Take screenshot
    await page.screenshot({ path: 'test-results/uml-diagram-error-handling.png', fullPage: true });
  });

  test('should check console for errors', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    // Navigate and interact
    await page.goto('http://127.0.0.1:6260/uml-diagram');
    await page.waitForSelector('[data-testid="uml-diagram-page"]');

    const generateButton = page.locator('button:has-text("Generate")').first();
    await generateButton.click();

    await page.waitForTimeout(5000);

    // Check for 404 errors
    const api404Errors = consoleErrors.filter(
      (err) => err.includes('404') || err.includes('diagram/classes')
    );

    if (api404Errors.length > 0) {
      console.error('Found API 404 errors:', api404Errors);
      test.fail();
    }

    // Take screenshot
    await page.screenshot({ path: 'test-results/uml-diagram-console-check.png', fullPage: true });
  });

  test('should verify API endpoint is accessible', async ({ page }) => {
    // Test API endpoint directly
    const response = await page.request.post('http://127.0.0.1:6260/api/diagram/classes', {
      data: {
        filePath: '/mnt/d/NCO-Dashboard/src/App.tsx',
      },
    });

    console.log('API Response Status:', response.status());
    console.log('API Response Headers:', response.headers());

    if (response.status() === 404) {
      const body = await response.text();
      console.error('API returned 404:', body);
      test.fail();
    }

    expect(response.status()).not.toBe(404);

    // Take screenshot of network tab if possible
    await page.screenshot({ path: 'test-results/uml-diagram-api-test.png', fullPage: true });
  });

  test('should test with different file paths', async ({ page }) => {
    const testPaths = ['/mnt/d/NCO-Dashboard/src/App.tsx', '/mnt/d/NCO-Dashboard/src', '.'];

    for (const testPath of testPaths) {
      console.log(`Testing with path: ${testPath}`);

      // Set path input
      const pathInput = page.locator('input[type="text"]').first();
      await pathInput.clear();
      await pathInput.fill(testPath);

      // Click Generate
      const generateButton = page.locator('button:has-text("Generate")').first();
      await generateButton.click();

      // Wait for response
      await page.waitForTimeout(5000);

      // Take screenshot for each path
      await page.screenshot({
        path: `test-results/uml-diagram-path-${testPath.replace(/\//g, '_')}.png`,
        fullPage: true,
      });
    }
  });
});
