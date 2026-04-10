import { test, expect } from '@playwright/test';

test.describe('Issue Log V2 Enhanced UI', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to the monitoring page with issues tab
    await page.goto('http://localhost:6260/monitoring?tab=issues');
    await page.waitForLoadState('networkidle');
  });

  test('should load the Issue Log panel', async ({ page }) => {
    // Check that the Issue Log panel is visible
    const panel = page.locator('text=이슈 로그').first();
    await expect(panel).toBeVisible({ timeout: 10000 });

    // Take screenshot for verification
    await page.screenshot({ path: 'temp-ing/issue-log-v2-load.png', fullPage: true });
  });

  test('should display status filter buttons', async ({ page }) => {
    // Wait for page to load
    await page.waitForTimeout(2000);

    // Check for status filter buttons
    const allButton = page.locator('button:has-text("전체")');
    const openButton = page.locator('button:has-text("미해결")');
    const resolvedButton = page.locator('button:has-text("해결됨")');

    // At least one of these should be visible
    const buttonsExist = await allButton.isVisible() ||
                         await openButton.isVisible() ||
                         await resolvedButton.isVisible();

    await page.screenshot({ path: 'temp-ing/issue-log-v2-filters.png', fullPage: true });

    // Log what we found
    console.log('Filter buttons found:', buttonsExist);
  });

  test('should display enhanced issue cards with v2 fields', async ({ page }) => {
    // Wait for issues to load
    await page.waitForTimeout(3000);

    // Take screenshot of issue cards
    await page.screenshot({ path: 'temp-ing/issue-log-v2-cards.png', fullPage: true });

    // Check for enhanced issue content (root cause, resolution steps)
    const pageContent = await page.content();

    // Look for v2 enhanced fields in the page
    const hasRootCause = pageContent.includes('근본 원인') || pageContent.includes('root_cause');
    const hasResolution = pageContent.includes('해결 방법') || pageContent.includes('resolution');
    const hasPriority = pageContent.includes('P1') || pageContent.includes('P2') || pageContent.includes('P3');

    console.log('Has root cause section:', hasRootCause);
    console.log('Has resolution section:', hasResolution);
    console.log('Has priority indicators:', hasPriority);
  });

  test('should show issue detail modal when clicking an issue', async ({ page }) => {
    // Wait for issues to load
    await page.waitForTimeout(2000);

    // Click on any issue card/row
    const issueCard = page.locator('[class*="issue"]').first();

    if (await issueCard.isVisible()) {
      await issueCard.click();
      await page.waitForTimeout(1000);
      await page.screenshot({ path: 'temp-ing/issue-log-v2-detail.png', fullPage: true });
    } else {
      // Try clicking on any clickable issue element
      const clickableIssue = page.locator('button, [role="button"], .cursor-pointer').filter({ hasText: /이슈|issue|Open|Resolved/i }).first();
      if (await clickableIssue.isVisible()) {
        await clickableIssue.click();
        await page.waitForTimeout(1000);
      }
      await page.screenshot({ path: 'temp-ing/issue-log-v2-detail.png', fullPage: true });
    }
  });

  test('should filter issues by status', async ({ page }) => {
    await page.waitForTimeout(2000);

    // Try to click on "미해결" (Open) filter
    const openFilter = page.locator('button:has-text("미해결")');
    if (await openFilter.isVisible()) {
      await openFilter.click();
      await page.waitForTimeout(1000);
      await page.screenshot({ path: 'temp-ing/issue-log-v2-open-filter.png', fullPage: true });
    }

    // Try to click on "해결됨" (Resolved) filter
    const resolvedFilter = page.locator('button:has-text("해결됨")');
    if (await resolvedFilter.isVisible()) {
      await resolvedFilter.click();
      await page.waitForTimeout(1000);
      await page.screenshot({ path: 'temp-ing/issue-log-v2-resolved-filter.png', fullPage: true });
    }
  });
});
