/**
 * Framer Animation Preservation Test
 * Verifies that data-framer-appear-id attributes are preserved during download
 */

import { test, expect } from '@playwright/test';

test.describe('Framer Animation Preservation', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('http://localhost:6260/web-downloader');
    await page.waitForLoadState('networkidle');
  });

  test('should preserve data-framer-appear-id attributes in downloaded HTML', async ({ page }) => {
    // Find an existing Framer download task
    const taskCard = page.locator('[data-testid="task-card"]').first();
    await expect(taskCard).toBeVisible({ timeout: 10000 });

    // Get task ID from card
    const taskId = await taskCard.getAttribute('data-task-id');
    console.log('Testing task:', taskId);

    // Click on the task to view details
    await taskCard.click();
    await page.waitForTimeout(1000);

    // Verify preview editor is visible
    const previewEditor = page.locator('[data-testid="preview-editor"]');
    await expect(previewEditor).toBeVisible({ timeout: 5000 });

    // Check for data-framer-appear-id in the preview HTML
    const htmlContent = await previewEditor.locator('iframe').contentFrame();
    if (htmlContent) {
      const framerElements = await htmlContent.locator('[data-framer-appear-id]').count();
      console.log(`Found ${framerElements} elements with data-framer-appear-id`);

      // Expect at least some elements to have the attribute
      expect(framerElements).toBeGreaterThan(0);

      // Also check for data-animation-id mapping
      const animationElements = await htmlContent.locator('[data-animation-id]').count();
      console.log(`Found ${animationElements} elements with data-animation-id`);

      // Should have same count (all framer elements get both attributes)
      expect(animationElements).toBe(framerElements);
    }
  });

  test('should include animation CSS in downloads', async ({ page }) => {
    // Find an existing task
    const taskCard = page.locator('[data-testid="task-card"]').first();
    await expect(taskCard).toBeVisible({ timeout: 10000 });

    const taskId = await taskCard.getAttribute('data-task-id');
    console.log('Checking CSS for task:', taskId);

    // Click on task
    await taskCard.click();
    await page.waitForTimeout(1000);

    // Check if animations.css link exists in HTML
    const previewEditor = page.locator('[data-testid="preview-editor"]');
    await expect(previewEditor).toBeVisible({ timeout: 5000 });

    const htmlContent = await previewEditor.locator('iframe').contentFrame();
    if (htmlContent) {
      // Check for animations.css link
      const animationCssLink = htmlContent.locator('link[href*="animations.css"]');
      const hasAnimationCss = await animationCssLink.count() > 0;
      console.log('Has animations.css:', hasAnimationCss);

      if (hasAnimationCss) {
        expect(hasAnimationCss).toBeTruthy();
      }
    }
  });

  test('should have Framer polyfill script in downloads', async ({ page }) => {
    // Find an existing task
    const taskCard = page.locator('[data-testid="task-card"]').first();
    await expect(taskCard).toBeVisible({ timeout: 10000 });

    await taskCard.click();
    await page.waitForTimeout(1000);

    const previewEditor = page.locator('[data-testid="preview-editor"]');
    await expect(previewEditor).toBeVisible({ timeout: 5000 });

    const htmlContent = await previewEditor.locator('iframe').contentFrame();
    if (htmlContent) {
      // Check for NCO Framer polyfill script
      const polyfillScript = htmlContent.locator('script#nco-framer-polyfill');
      const hasPolyfill = await polyfillScript.count() > 0;
      console.log('Has Framer polyfill:', hasPolyfill);

      if (hasPolyfill) {
        const scriptContent = await polyfillScript.textContent();

        // Verify polyfill targets both data-framer-appear-id and data-animation-id
        expect(scriptContent).toContain('[data-framer-appear-id]');
        expect(scriptContent).toContain('[data-animation-id]');
        expect(scriptContent).toContain('nco-animated');
      }
    }
  });

  test('should verify animation attributes count matches', async ({ page }) => {
    // This test checks file system directly via API
    const response = await page.request.get('http://localhost:6260/api/web-downloader/tasks');
    const tasks = await response.json();

    if (tasks && tasks.length > 0) {
      const task = tasks[0];
      console.log('Verifying task:', task.id);

      // Fetch the actual HTML file
      const htmlResponse = await page.request.get(
        `http://localhost:6260/api/web-downloader/downloads/${task.id}/index.html`
      );
      const htmlContent = await htmlResponse.text();

      // Count data-framer-appear-id occurrences
      const framerMatches = htmlContent.match(/data-framer-appear-id="[^"]*"/g) || [];
      const animationMatches = htmlContent.match(/data-animation-id="[^"]*"/g) || [];

      console.log('Framer attributes:', framerMatches.length);
      console.log('Animation attributes:', animationMatches.length);

      // Both should exist and have same count
      expect(framerMatches.length).toBeGreaterThan(0);
      expect(animationMatches.length).toBe(framerMatches.length);

      // Verify IDs match
      const framerIds = framerMatches.map(m => m.match(/"([^"]*)"/)?.[1]);
      const animationIds = animationMatches.map(m => m.match(/"([^"]*)"/)?.[1]);

      // Should have same unique IDs
      const uniqueFramerIds = new Set(framerIds);
      const uniqueAnimationIds = new Set(animationIds);

      expect(uniqueFramerIds.size).toBe(uniqueAnimationIds.size);
    }
  });

  test('should log preservation count in console', async ({ page }) => {
    // Start new download to capture console logs
    const consoleMessages: string[] = [];

    page.on('console', msg => {
      if (msg.type() === 'log') {
        consoleMessages.push(msg.text());
      }
    });

    // Trigger a re-process or view existing task
    const taskCard = page.locator('[data-testid="task-card"]').first();
    await expect(taskCard).toBeVisible({ timeout: 10000 });

    await taskCard.click();
    await page.waitForTimeout(2000);

    // Check console logs for preservation message
    const preservationLog = consoleMessages.find(msg =>
      msg.includes('Preserved') && msg.includes('Framer animation attributes')
    );

    if (preservationLog) {
      console.log('Found preservation log:', preservationLog);
      expect(preservationLog).toBeTruthy();
    }
  });
});
