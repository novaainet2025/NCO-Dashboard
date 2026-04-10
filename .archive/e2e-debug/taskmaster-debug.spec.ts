import { test, expect } from '@playwright/test';

test.describe('TaskMaster Dashboard Debug', () => {
  test('should load TaskMaster tab and capture console errors', async ({ page }) => {
    const consoleErrors: string[] = [];
    const consoleWarnings: string[] = [];

    // Capture console errors
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
      if (msg.type() === 'warning') {
        consoleWarnings.push(msg.text());
      }
    });

    // Navigate to TaskMaster tab
    await page.goto('http://localhost:6260/tasks?view=taskmaster');

    // Wait for page to load
    await page.waitForLoadState('networkidle');

    // Wait a bit for lazy components to load
    await page.waitForTimeout(3000);

    // Take screenshot for debugging
    await page.screenshot({ path: 'temp-ing/taskmaster-debug.png', fullPage: true });

    // Check if TaskMaster tab is active
    const taskMasterButton = page.locator('button:has-text("Task Master")');
    await expect(taskMasterButton).toBeVisible();

    // Check if Task Master Control Center header is visible
    const header = page.locator('h3:has-text("Task Master Control Center")');
    const headerVisible = await header.isVisible().catch(() => false);

    // Check for Section components
    const timelineSection = page.locator('text=Task Progress Timeline');
    const docViewerSection = page.locator('text=Live Document Viewer');
    const aiDistributionSection = page.locator('text=AI Resource Distribution');

    // Log findings
    console.log('=== TaskMaster Debug Results ===');
    console.log('Header visible:', headerVisible);
    console.log('Timeline section visible:', await timelineSection.isVisible().catch(() => false));
    console.log(
      'DocViewer section visible:',
      await docViewerSection.isVisible().catch(() => false)
    );
    console.log(
      'AI Distribution section visible:',
      await aiDistributionSection.isVisible().catch(() => false)
    );
    console.log('Console errors:', consoleErrors);
    console.log('Console warnings:', consoleWarnings.slice(0, 5));

    // Check for loading skeletons (indicates component is loading)
    const skeletons = page.locator('.animate-pulse');
    const skeletonCount = await skeletons.count();
    console.log('Loading skeletons count:', skeletonCount);

    // Check for any error boundaries
    const errorBoundary = page.locator('text=Something went wrong');
    const hasError = await errorBoundary.isVisible().catch(() => false);
    console.log('Error boundary triggered:', hasError);

    // Print page content for debugging
    const bodyText = await page.locator('body').innerText();
    console.log('Page content preview:', bodyText.substring(0, 500));

    // Assertions
    expect(consoleErrors.filter((e) => !e.includes('favicon'))).toHaveLength(0);
  });

  test('should verify taskmaster-v2 components render', async ({ page }) => {
    await page.goto('http://localhost:6260/tasks?view=taskmaster');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Check for refresh button
    const refreshButton = page.locator('button:has-text("Refresh")');
    const refreshVisible = await refreshButton.isVisible().catch(() => false);
    console.log('Refresh button visible:', refreshVisible);

    // Check for main sections
    const sections = await page.locator('section').count();
    console.log('Number of sections:', sections);

    // Look for any React error overlays
    const reactError = page.locator('[data-react-error-overlay]');
    const hasReactError = await reactError.isVisible().catch(() => false);
    console.log('React error overlay:', hasReactError);
  });
});
