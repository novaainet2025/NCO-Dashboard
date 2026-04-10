/**
 * Debug test for Workspace Analyzer
 */

import { test, expect } from '@playwright/test';

test('debug workspace analyzer errors', async ({ page }) => {
  const errors: string[] = [];
  const logs: string[] = [];

  // Capture all console messages
  page.on('console', (msg) => {
    const text = msg.text();
    logs.push(`[${msg.type()}] ${text}`);
    if (msg.type() === 'error') {
      errors.push(text);
    }
  });

  // Capture page errors
  page.on('pageerror', (error) => {
    errors.push(`PageError: ${error.message}`);
  });

  // Navigate to the page
  await page.goto('/workspace-analyzer', { waitUntil: 'domcontentloaded' });

  // Wait for page to load
  await page.waitForTimeout(5000);

  // Log all errors
  console.log('\n=== Console Errors ===');
  errors.forEach((e) => console.log(e));

  console.log('\n=== All Console Logs (last 20) ===');
  logs.slice(-20).forEach((l) => console.log(l));

  // Take screenshot
  await page.screenshot({
    path: 'tests/e2e/screenshots/workspace-analyzer-debug.png',
    fullPage: true,
  });

  // Check page content
  const bodyHtml = await page.locator('body').innerHTML();
  if (bodyHtml.includes('Something went wrong')) {
    console.log('\n=== Error Boundary Detected ===');
    console.log('The page is showing an error boundary.');
  }

  // Check if main component rendered
  const hasTitle = await page.locator('text=워크스페이스 분석기').count();
  console.log('\nAnalyzer title count:', hasTitle);
});
