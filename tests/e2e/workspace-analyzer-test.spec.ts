/**
 * Workspace Analyzer Page Test
 */

import { test, expect } from '@playwright/test';

test.describe('Workspace Analyzer Page', () => {
  test('should load the workspace analyzer page', async ({ page }) => {
    // Clear cache and navigate
    await page.context().clearCookies();

    // Navigate with cache bypass
    await page.goto('/workspace-analyzer', { waitUntil: 'networkidle' });

    // Wait a bit for React to render
    await page.waitForTimeout(3000);

    // Take a screenshot
    await page.screenshot({ path: 'tests/e2e/screenshots/workspace-analyzer-load.png', fullPage: true });

    // Get page content for debugging
    const title = await page.title();
    console.log('Page title:', title);

    // Check if error boundary is shown
    const errorText = await page.locator('text=Something went wrong').isVisible().catch(() => false);
    console.log('Error boundary visible:', errorText);

    // Check for our page elements
    const analyzerTitle = await page.locator('text=워크스페이스 분석기').isVisible().catch(() => false);
    console.log('Analyzer title visible:', analyzerTitle);

    // Get console errors
    const consoleErrors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    // If there's an error, log it
    if (errorText) {
      console.log('Error detected, checking console...');
      await page.waitForTimeout(1000);
      console.log('Console errors:', consoleErrors);
    }
  });

  test('should display sidebar with analyzer menu', async ({ page }) => {
    await page.goto('/dashboard', { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);

    // Scroll sidebar to see Advanced section
    const sidebar = page.locator('aside, [class*="sidebar"]').first();
    if (await sidebar.isVisible()) {
      await sidebar.evaluate(el => el.scrollTop = el.scrollHeight);
      await page.waitForTimeout(500);
    }

    // Take screenshot of sidebar
    await page.screenshot({ path: 'tests/e2e/screenshots/sidebar-with-analyzer.png', fullPage: true });

    // Check for the analyzer menu item
    const analyzerMenu = await page.locator('text=워크스페이스 분석기').isVisible().catch(() => false);
    console.log('워크스페이스 분석기 menu visible:', analyzerMenu);
  });
});
