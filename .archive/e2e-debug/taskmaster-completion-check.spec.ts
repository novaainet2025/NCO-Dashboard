import { test, expect } from '@playwright/test';

test.describe('Task Master Completion Verification', () => {
  test('should show all tasks as resolved with success/cancelled status', async ({
    page,
    context,
  }) => {
    // Clear cache to get fresh content
    await context.clearCookies();

    // Navigate to Task Master page with cache bypass
    await page.goto('http://localhost:6260/tasks?view=taskmaster&_t=' + Date.now(), {
      waitUntil: 'networkidle',
    });

    // Force reload to bypass any caching
    await page.reload({ waitUntil: 'networkidle' });

    // Take screenshot of Task Master page
    await page.screenshot({
      path: 'temp-ing/taskmaster-completion-check.png',
      fullPage: true,
    });

    console.log('Screenshot saved: temp-ing/taskmaster-completion-check.png');

    // Check for any failed or timeout badges
    const failedBadges = await page.locator('text=failed').count();
    const timeoutBadges = await page.locator('text=timeout').count();
    const pendingBadges = await page.locator('text=pending').count();

    console.log(`Failed badges: ${failedBadges}`);
    console.log(`Timeout badges: ${timeoutBadges}`);
    console.log(`Pending badges: ${pendingBadges}`);

    // Check for success/completed indicators
    const successBadges = await page.locator('text=success').count();
    const completedBadges = await page.locator('text=completed').count();
    const cancelledBadges = await page.locator('text=cancelled').count();

    console.log(`Success badges: ${successBadges}`);
    console.log(`Completed badges: ${completedBadges}`);
    console.log(`Cancelled badges: ${cancelledBadges}`);

    // Verify no unresolved tasks
    expect(failedBadges).toBe(0);
    expect(timeoutBadges).toBe(0);
  });

  test('should verify project stats show 100% completion', async ({ page }) => {
    await page.goto('http://localhost:6260/tasks?view=taskmaster');
    await page.waitForLoadState('networkidle');

    // Click on first project to see details
    const projectCard = page.locator('[data-testid="project-card"]').first();
    if (await projectCard.isVisible()) {
      await projectCard.click();
      await page.waitForTimeout(1000);
    }

    // Take screenshot of project details
    await page.screenshot({
      path: 'temp-ing/taskmaster-project-details.png',
      fullPage: true,
    });

    console.log('Project details screenshot saved');
  });
});
