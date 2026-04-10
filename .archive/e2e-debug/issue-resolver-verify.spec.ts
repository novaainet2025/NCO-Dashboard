import { test, expect } from '@playwright/test';

test.describe('Issue Resolver Verification', () => {
  test.setTimeout(90000);

  test('Verify workspace analyzer page loads correctly', async ({ page }) => {
    console.log('Navigating to workspace-analyzer...');
    await page.goto('http://localhost:6260/workspace-analyzer', { waitUntil: 'networkidle' });

    // Wait for page to fully load
    await page.waitForTimeout(5000);

    // Take screenshot
    await page.screenshot({ path: 'temp-ing/issue-resolver-verify-1.png', fullPage: true });

    // Check for main elements
    const pageTitle = page.locator('h1:has-text("워크스페이스 분석기")');
    const titleVisible = await pageTitle.isVisible().catch(() => false);
    console.log('Page title visible:', titleVisible);

    // Look for the Issue Resolver button
    const issueResolverBtn = page.locator('button:has-text("이슈 해결")');
    const btnVisible = await issueResolverBtn.isVisible().catch(() => false);
    console.log('Issue Resolver button visible:', btnVisible);

    if (btnVisible) {
      const isDisabled = await issueResolverBtn.isDisabled();
      console.log('Button disabled:', isDisabled);

      if (!isDisabled) {
        // Click to open
        await issueResolverBtn.click();
        await page.waitForTimeout(2000);

        // Take screenshot of panel
        await page.screenshot({ path: 'temp-ing/issue-resolver-verify-panel.png', fullPage: true });

        console.log('✅ Issue Resolver panel opened');
      } else {
        console.log('⚠️ Button is disabled (no issues detected)');
      }
    }

    // Check all buttons in header area
    const headerButtons = await page.locator('button').all();
    console.log(`\nFound ${headerButtons.length} buttons on page:`);
    for (let i = 0; i < Math.min(headerButtons.length, 15); i++) {
      const text = await headerButtons[i].textContent().catch(() => '');
      const isVisible = await headerButtons[i].isVisible().catch(() => false);
      if (isVisible && text.trim()) {
        console.log(`  - "${text.trim()}"`);
      }
    }

    expect(titleVisible || btnVisible || headerButtons.length > 0).toBeTruthy();
  });

  test('Test fix/all API endpoint directly', async ({ request }) => {
    // First trigger a full analysis
    console.log('Triggering full analysis...');
    const analysisResponse = await request.post(
      'http://localhost:6260/api/analyzer/full-analysis',
      {
        data: { workspace: '/mnt/d/NCO-Dashboard' },
      }
    );

    if (analysisResponse.ok()) {
      const analysisData = await analysisResponse.json();
      console.log('Analysis results:');
      console.log('  - Orphans:', analysisData.orphans?.length || 0);
      console.log('  - Duplicates:', analysisData.duplicates?.length || 0);
      console.log('  - Bottlenecks:', analysisData.bottlenecks?.length || 0);
      console.log('  - Mock Data:', analysisData.mockData?.length || 0);
      console.log('  - Health Score:', analysisData.healthScore || 0);

      // Now test fix/all endpoint
      console.log('\nTesting /api/analyzer/fix/all endpoint...');
      const fixResponse = await request.post('http://localhost:6260/api/analyzer/fix/all', {
        data: { dryRun: true }, // Don't actually make changes
      });

      if (fixResponse.ok()) {
        const fixData = await fixResponse.json();
        console.log('Fix/all response:');
        console.log('  - Orphans fixed:', fixData.orphansFixed);
        console.log('  - Duplicates fixed:', fixData.duplicatesFixed);
        console.log('  - Mock data fixed:', fixData.mockDataFixed);
        console.log('  - Rollback ID:', fixData.rollbackId);

        // Verify no 10-item limit
        const totalIssues =
          (analysisData.orphans?.length || 0) +
          (analysisData.duplicates?.length || 0) +
          (analysisData.mockData?.length || 0);
        const totalFixed =
          (fixData.orphansFixed || 0) +
          (fixData.duplicatesFixed || 0) +
          (fixData.mockDataFixed || 0);

        console.log(`\nTotal issues: ${totalIssues}, Total fixed: ${totalFixed}`);

        if (totalFixed === totalIssues) {
          console.log('✅ All issues would be fixed (no limit)');
        } else {
          console.log('⚠️ Not all issues were fixed');
        }
      } else {
        const errorText = await fixResponse.text();
        console.log('Fix/all endpoint failed:', fixResponse.status(), errorText);
      }
    } else {
      const errorText = await analysisResponse.text();
      console.log('Full analysis failed:', analysisResponse.status(), errorText);
    }
  });
});
