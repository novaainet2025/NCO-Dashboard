/**
 * Debug test to capture console errors
 */

import { test, expect } from '@playwright/test';

test('capture file-tree page console errors', async ({ page }) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];

  // Capture console errors
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });

  // Capture page errors
  page.on('pageerror', (error) => {
    pageErrors.push(error.message);
  });

  // Navigate to file tree
  await page.goto('/file-tree');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(3000);

  // Take screenshot
  await page.screenshot({ path: 'temp-ing/diagram-debug-page.png', fullPage: true });

  // Log errors
  console.log('Console Errors:', JSON.stringify(consoleErrors, null, 2));
  console.log('Page Errors:', JSON.stringify(pageErrors, null, 2));

  // Check if error boundary is displayed
  const errorBoundary = page.locator('text=Something went wrong');
  const hasError = await errorBoundary.isVisible().catch(() => false);

  if (hasError) {
    console.log('ERROR BOUNDARY DETECTED');
  }

  // Check for the diagram button
  const allButtons = page.locator('button');
  const buttonCount = await allButtons.count();
  console.log(`Total buttons on page: ${buttonCount}`);

  // Try to find header section
  const header = page.locator('.flex-shrink-0.p-3.border-b');
  const headerExists = await header.isVisible().catch(() => false);
  console.log(`Header exists: ${headerExists}`);

  // Find file explorer
  const fileExplorer = page.locator('text=File Explorer');
  const fileExplorerExists = await fileExplorer.isVisible().catch(() => false);
  console.log(`File Explorer text exists: ${fileExplorerExists}`);
});
