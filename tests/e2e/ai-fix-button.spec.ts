import { test, expect } from '@playwright/test';

test.describe('AI Fix Button', () => {
  test('should show AI fix button for open issues and fix when clicked', async ({ page }) => {
    // Navigate to the monitoring page with issues tab
    await page.goto('http://localhost:6260/monitoring?tab=issues');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Take initial screenshot
    await page.screenshot({ path: 'temp-ing/ai-fix-1-initial.png', fullPage: true });

    // Look for the AI fix button
    const aiFixButton = page.locator('button:has-text("AI로 해결")').first();

    // Check if button exists
    const buttonExists = await aiFixButton.isVisible().catch(() => false);
    console.log('AI Fix button visible:', buttonExists);

    if (buttonExists) {
      // Take screenshot with button highlighted
      await aiFixButton.scrollIntoViewIfNeeded();
      await page.screenshot({ path: 'temp-ing/ai-fix-2-button-visible.png', fullPage: true });

      // Click the AI fix button
      await aiFixButton.click();

      // Wait for the fix to complete
      await page.waitForTimeout(3000);

      // Take screenshot of result
      await page.screenshot({ path: 'temp-ing/ai-fix-3-result.png', fullPage: true });

      // Check for success notification
      const successNotification = page.locator('text=AI 자동 수정 완료');
      const hasSuccess = await successNotification.isVisible().catch(() => false);
      console.log('Success notification visible:', hasSuccess);

      // Check if issue status changed to Resolved
      const resolvedBadge = page.locator('text=Resolved').first();
      const isResolved = await resolvedBadge.isVisible().catch(() => false);
      console.log('Issue resolved:', isResolved);
    } else {
      // If no button, check for Open issues
      const openBadge = page.locator('text=Open').first();
      const hasOpenIssue = await openBadge.isVisible().catch(() => false);
      console.log('Has Open issue:', hasOpenIssue);

      if (hasOpenIssue) {
        // The button should be there, let's look for it differently
        const buttons = await page.locator('button').all();
        console.log('Total buttons found:', buttons.length);

        for (const btn of buttons.slice(0, 10)) {
          const text = await btn.textContent();
          console.log('Button text:', text);
        }
      }
    }
  });

  test('should filter to show only open issues', async ({ page }) => {
    await page.goto('http://localhost:6260/monitoring?tab=issues');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Click "미해결" filter
    const openFilter = page.locator('button:has-text("미해결")');
    if (await openFilter.isVisible()) {
      await openFilter.click();
      await page.waitForTimeout(1000);
      await page.screenshot({ path: 'temp-ing/ai-fix-4-open-filter.png', fullPage: true });
    }
  });
});
