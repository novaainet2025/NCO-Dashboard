import { test, expect } from '@playwright/test';

test.describe('Security Dashboard Verification', () => {
  test('should capture security dashboard state', async ({ page, context }) => {
    // Clear cache
    await context.clearCookies();

    // Navigate to Security Dashboard
    await page.goto('http://localhost:6260/security', { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);

    // Take full screenshot
    await page.screenshot({
      path: 'temp-ing/security-dashboard-overview.png',
      fullPage: true,
    });

    console.log('Screenshot saved: temp-ing/security-dashboard-overview.png');

    // Check for vulnerability counts
    const criticalCount = await page.locator('text=/critical/i').count();
    const highCount = await page.locator('text=/high/i').count();
    const mediumCount = await page.locator('text=/medium/i').count();
    const lowCount = await page.locator('text=/low/i').count();

    console.log(`Critical: ${criticalCount}`);
    console.log(`High: ${highCount}`);
    console.log(`Medium: ${mediumCount}`);
    console.log(`Low: ${lowCount}`);

    // Check for any unfixed vulnerabilities
    const unfixedCount = await page.locator('text=/unfixed|open|detected/i').count();
    const fixedCount = await page.locator('text=/fixed|resolved|completed/i').count();

    console.log(`Unfixed indicators: ${unfixedCount}`);
    console.log(`Fixed indicators: ${fixedCount}`);
  });

  test('should run security scan and capture results', async ({ page }) => {
    await page.goto('http://localhost:6260/security', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1000);

    // Look for scan button and click if available
    const scanButton = page
      .locator('button:has-text("Scan"), button:has-text("스캔"), button:has-text("검사")')
      .first();
    if (await scanButton.isVisible()) {
      await scanButton.click();
      await page.waitForTimeout(3000);
    }

    // Take screenshot after potential scan
    await page.screenshot({
      path: 'temp-ing/security-scan-results.png',
      fullPage: true,
    });

    console.log('Scan results screenshot saved');
  });
});
