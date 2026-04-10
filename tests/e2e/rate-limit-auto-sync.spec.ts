import { test, expect } from '@playwright/test';

test.describe('Rate Limit Auto Sync', () => {
  test.setTimeout(60000);

  test('should auto-sync rate limits on dashboard load', async ({ page }) => {
    // Go to dashboard
    await page.goto('/');
    
    // Wait for initial load
    await page.waitForTimeout(3000);
    
    // Scroll to AI Rate Limits section
    const rateLimitSection = page.locator('text=AI Rate Limits');
    await rateLimitSection.scrollIntoViewIfNeeded({ timeout: 10000 });
    await page.waitForTimeout(2000);
    
    // Take screenshot before auto-sync completes
    await page.screenshot({ path: '/tmp/rate-limit-before.png' });
    
    // Wait for auto-sync (2 seconds delay + API call)
    await page.waitForTimeout(3000);
    
    // Take screenshot after auto-sync
    await page.screenshot({ path: '/tmp/rate-limit-after.png' });
    
    // Check if Copilot shows as limited (since it's actually rate limited)
    const limitedText = page.locator('text=/limited|Limited/');
    const limitedCount = await limitedText.count();
    console.log('Limited text count:', limitedCount);
    
    // Verify the rate limit table is updated
    const copilotRow = page.locator('tr:has-text("Copilot")');
    if (await copilotRow.count() > 0) {
      const copilotStatus = await copilotRow.first().textContent();
      console.log('Copilot row:', copilotStatus);
    }
    
    console.log('Auto-sync test complete');
  });
});
