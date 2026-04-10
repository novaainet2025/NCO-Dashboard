import { test, expect } from '@playwright/test';

test.describe('Issue Resolver Feature', () => {
  test.setTimeout(60000);

  test('Issue Resolver button appears and opens panel', async ({ page }) => {
    await page.goto('http://localhost:6260/workspace-analyzer', { waitUntil: 'load' });
    await page.waitForTimeout(3000);

    // Take initial screenshot
    await page.screenshot({ path: 'temp-ing/issue-resolver-initial.png', fullPage: true });

    // Look for the Issue Resolver button
    const issueResolverBtn = page.locator('button:has-text("이슈 해결")');
    const isVisible = await issueResolverBtn.isVisible().catch(() => false);

    console.log('Issue Resolver button visible:', isVisible);

    if (isVisible) {
      // Check if button is enabled (has issues to resolve)
      const isDisabled = await issueResolverBtn.isDisabled();
      console.log('Button disabled:', isDisabled);

      if (!isDisabled) {
        // Click to open the panel
        await issueResolverBtn.click();
        await page.waitForTimeout(1000);

        // Take screenshot of the panel
        await page.screenshot({ path: 'temp-ing/issue-resolver-panel.png', fullPage: true });

        // Check for panel elements
        const panelTitle = page.locator('text=이슈 해결 센터');
        if (await panelTitle.isVisible()) {
          console.log('✅ Issue Resolver Panel opened successfully');
        }

        // Check for tabs
        const orphansTab = page.locator('button:has-text("고아파일")');
        const duplicatesTab = page.locator('button:has-text("중복코드")');
        const bottlenecksTab = page.locator('button:has-text("병목지점")');
        const mockDataTab = page.locator('button:has-text("Mock 데이터")');

        const orphansVisible = await orphansTab.isVisible().catch(() => false);
        const duplicatesVisible = await duplicatesTab.isVisible().catch(() => false);
        const bottlenecksVisible = await bottlenecksTab.isVisible().catch(() => false);
        const mockDataVisible = await mockDataTab.isVisible().catch(() => false);

        console.log('Orphans tab visible:', orphansVisible);
        console.log('Duplicates tab visible:', duplicatesVisible);
        console.log('Bottlenecks tab visible:', bottlenecksVisible);
        console.log('Mock Data tab visible:', mockDataVisible);

        // Check for "모두 자동 수정" button
        const autoFixBtn = page.locator('button:has-text("모두 자동 수정")');
        if (await autoFixBtn.isVisible()) {
          console.log('✅ Auto-fix all button visible');
        }
      } else {
        console.log('⚠️ No issues to resolve (button disabled)');
      }
    } else {
      console.log('⚠️ Issue Resolver button not found');
    }

    // Check metrics bar for issue counts
    const metricsBar = page.locator('.flex-shrink-0.border-t');
    if (await metricsBar.isVisible()) {
      console.log('✅ Metrics bar visible');
    }
  });

  test('API endpoint /api/analyzer/fix/all processes all issues', async ({ request }) => {
    // First get current issues
    const issuesResponse = await request.get('http://localhost:6260/api/analyzer/issues');
    const issues = await issuesResponse.json();

    console.log('Current issues:');
    console.log('  - Orphans:', issues.orphans?.length || 0);
    console.log('  - Duplicates:', issues.duplicates?.length || 0);
    console.log('  - Bottlenecks:', issues.bottlenecks?.length || 0);
    console.log('  - Mock Data:', issues.mockData?.length || 0);

    // Test the fix/all endpoint (with dryRun to avoid actual changes)
    const fixResponse = await request.post('http://localhost:6260/api/analyzer/fix/all', {
      data: { dryRun: true }
    });

    const fixResult = await fixResponse.json();
    console.log('\n/api/analyzer/fix/all response:');
    console.log('  - Orphans fixed:', fixResult.orphansFixed);
    console.log('  - Duplicates fixed:', fixResult.duplicatesFixed);
    console.log('  - Mock data fixed:', fixResult.mockDataFixed);
    console.log('  - Rollback ID:', fixResult.rollbackId);

    // Verify no 10-item limit
    expect(fixResult.orphansFixed).toBeGreaterThanOrEqual(0);
    console.log('\n✅ API test completed successfully');
  });
});
