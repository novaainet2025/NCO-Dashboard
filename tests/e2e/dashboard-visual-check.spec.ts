import { test, expect } from '@playwright/test';

test('Dashboard visual verification', async ({ page }) => {
  // Navigate to dashboard
  await page.goto('/dashboard');
  
  // Wait for content to load
  await page.waitForTimeout(2000);
  
  // Take screenshot
  await page.screenshot({ path: 'tests/screenshots/dashboard-verification.png', fullPage: true });
  
  // Verify page has loaded
  await expect(page).toHaveTitle(/NCO Dashboard/);
  
  // Check for key elements (flexible - at least one should exist)
  const hasContent = await page.locator('.bg-card, .rounded-lg, [data-testid]').first().isVisible().catch(() => false);
  expect(hasContent).toBeTruthy();
});
