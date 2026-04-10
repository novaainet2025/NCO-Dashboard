import { test, expect } from '@playwright/test';

test('WebDownloader iframe security check', async ({ page }) => {
  const consoleErrors: string[] = [];
  
  // Listen for console errors
  page.on('console', msg => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
      console.log(`Console Error: ${msg.text()}`);
    }
  });

  // Navigate to WebDownloader
  console.log('Navigating to WebDownloader...');
  await page.goto('http://localhost:6260/web-downloader');
  
  // Wait for network idle to ensure scripts are loaded
  await page.waitForLoadState('networkidle');

  // Check if we can see the "Web Downloader" title
  await expect(page.getByText('Web Downloader')).toBeVisible();

  // Take a screenshot of the initial state
  await page.screenshot({ path: 'tests/e2e/iframe-verification-initial.png' });

  // Check for the specific SecurityError
  // "SecurityError: Failed to read a named property document from Window"
  const securityError = consoleErrors.find(e => 
    e.includes('SecurityError') && e.includes('document') && e.includes('Window')
  );

  if (securityError) {
    console.error('Found SecurityError:', securityError);
  } else {
    console.log('No SecurityError found in console logs.');
  }

  expect(securityError, 'Should not find SecurityError in console').toBeUndefined();

  // Attempt to find any iframe to ensure we are testing the right thing
  const iframes = await page.locator('iframe').count();
  console.log(`Found ${iframes} iframes on the page.`);
  
  if (iframes > 0) {
      await page.screenshot({ path: 'tests/e2e/iframe-verification-iframe.png' });
  }
});
