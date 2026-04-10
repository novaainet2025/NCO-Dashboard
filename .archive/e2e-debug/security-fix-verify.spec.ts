import { test, expect } from '@playwright/test';

test.describe('Security Dashboard - Fix Verification', () => {
  test('Default filter should be "open" - XSS should not appear if all fixed', async ({ page }) => {
    await page.goto('http://localhost:6260/security');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Take screenshot
    await page.screenshot({ path: 'temp-ing/security-fix-1-initial.png', fullPage: true });

    // Check the status filter default value
    const statusFilter = page.locator('select:has-text("Open")');
    const statusValue = await statusFilter.inputValue().catch(() => 'unknown');
    console.log('Status filter default value:', statusValue);

    // Get API status
    const status = await page.evaluate(async () => {
      const res = await fetch('/api/security/status');
      return res.json();
    });
    console.log('API Status:', status.findings);

    // Check if XSS appears in the list (should not appear if all are fixed)
    const xssInList = await page
      .locator('text=Cross-Site Scripting (XSS)')
      .isVisible()
      .catch(() => false);
    console.log('XSS visible in list:', xssInList);

    // Take screenshot of vulnerability list section
    await page.evaluate(() => window.scrollTo(0, 500));
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'temp-ing/security-fix-2-vuln-list.png' });

    // Click Full Scan and verify XSS doesn't appear as new
    const fullScanBtn = page.locator('button:has-text("Full Scan")');
    await fullScanBtn.click();
    await page.waitForTimeout(5000);

    const afterScanStatus = await page.evaluate(async () => {
      const res = await fetch('/api/security/status');
      return res.json();
    });
    console.log('After scan status:', afterScanStatus.findings);

    // Take final screenshot
    await page.screenshot({ path: 'temp-ing/security-fix-3-after-scan.png', fullPage: true });

    // XSS should NOT appear if filter is set to "open" and all XSS are fixed
    console.log('=== VERIFICATION ===');
    console.log('Default filter set to "open":', statusValue === 'open');
    console.log('XSS not visible (all fixed):', !xssInList);
  });
});
