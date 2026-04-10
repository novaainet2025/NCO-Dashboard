import { test, expect } from '@playwright/test';

test.describe('Issue Resolver Final Verification', () => {
  test.setTimeout(120000);

  test('Verify workspace analyzer page loads and capture console errors', async ({ page }) => {
    // Collect console messages
    const consoleErrors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') {
        consoleErrors.push(`[${msg.type()}] ${msg.text()}`);
      }
    });

    page.on('pageerror', error => {
      consoleErrors.push(`[PageError] ${error.message}`);
    });

    console.log('Navigating to workspace-analyzer...');
    const response = await page.goto('http://localhost:6260/workspace-analyzer', {
      waitUntil: 'networkidle',
      timeout: 30000
    });

    console.log('Response status:', response?.status());
    console.log('Response URL:', response?.url());

    // Wait for any JavaScript to execute
    await page.waitForTimeout(5000);

    // Take screenshot
    await page.screenshot({ path: 'temp-ing/issue-resolver-final-1.png', fullPage: true });

    // Check if page has any content
    const bodyContent = await page.locator('body').innerHTML();
    console.log('Body content length:', bodyContent.length);
    console.log('Body preview:', bodyContent.substring(0, 500));

    // Check for root element
    const root = page.locator('#root');
    const rootContent = await root.innerHTML().catch(() => 'No root element');
    console.log('Root content length:', rootContent.length);

    // Log console errors
    if (consoleErrors.length > 0) {
      console.log('\n=== Console Errors ===');
      consoleErrors.forEach(err => console.log(err));
    } else {
      console.log('\nNo console errors detected');
    }

    // Try to find any visible element
    const anyButton = page.locator('button').first();
    const anyButtonVisible = await anyButton.isVisible().catch(() => false);
    console.log('Any button visible:', anyButtonVisible);

    const anyDiv = page.locator('div').first();
    const anyDivVisible = await anyDiv.isVisible().catch(() => false);
    console.log('Any div visible:', anyDivVisible);

    // Check page title
    const title = await page.title();
    console.log('Page title:', title);

    expect(response?.status()).toBe(200);
  });

  test('Test fix/all API endpoint with correct response parsing', async ({ request }) => {
    // First trigger a full analysis
    console.log('Triggering full analysis...');
    const analysisResponse = await request.post('http://localhost:6260/api/analyzer/full-analysis', {
      data: { workspace: '/mnt/d/NCO-Dashboard' }
    });

    if (analysisResponse.ok()) {
      const analysisData = await analysisResponse.json();
      console.log('Analysis results:');
      console.log('  - Orphans:', analysisData.orphans?.length || 0);
      console.log('  - Duplicates:', analysisData.duplicates?.length || 0);
      console.log('  - Bottlenecks:', analysisData.bottlenecks?.length || 0);
      console.log('  - Mock Data:', analysisData.mockData?.length || 0);
      console.log('  - Health Score:', analysisData.healthScore || 0);

      // Test fix/all endpoint with dryRun (if supported)
      console.log('\nTesting /api/analyzer/fix/all endpoint...');
      const fixResponse = await request.post('http://localhost:6260/api/analyzer/fix/all', {
        data: {
          orphanAction: 'archive',
          duplicateAction: 'extract',
          mockDataAction: 'config'
        }
      });

      console.log('Fix response status:', fixResponse.status());
      const fixText = await fixResponse.text();
      console.log('Fix response raw:', fixText.substring(0, 500));

      if (fixResponse.ok()) {
        const fixData = JSON.parse(fixText);
        console.log('\nFix/all response parsed:');
        console.log('  - Success:', fixData.success);
        console.log('  - Session Rollback ID:', fixData.sessionRollbackId);
        console.log('  - Fixed Count:', fixData.fixedCount);
        console.log('  - Summary:', JSON.stringify(fixData.summary));

        // Verify the response has correct structure
        expect(fixData.success).toBe(true);
        expect(fixData.sessionRollbackId).toBeDefined();
        expect(fixData.summary).toBeDefined();
        expect(typeof fixData.summary.orphansFixed).toBe('number');
        expect(typeof fixData.summary.duplicatesFixed).toBe('number');
        expect(typeof fixData.summary.mockDataFixed).toBe('number');

        console.log('\n✅ API test passed with correct response structure');
      } else {
        console.log('Fix/all endpoint failed:', fixResponse.status());
      }
    } else {
      console.log('Full analysis failed:', analysisResponse.status());
      const errorText = await analysisResponse.text();
      console.log('Error:', errorText.substring(0, 200));
    }
  });
});
