import { test, expect } from '@playwright/test';

test('XSS creation verification on scan clicks', async ({ page }) => {
  await page.goto('http://localhost:6260/security');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);

  // Get initial open count
  const getOpenCount = async () => {
    const response = await page.evaluate(async () => {
      const res = await fetch('/api/security/status');
      return res.json();
    });
    return response.findings?.open || 0;
  };

  console.log('=== INITIAL STATE ===');
  const initial = await getOpenCount();
  console.log('Initial open:', initial);
  await page.screenshot({ path: 'temp-ing/xss-check-1-initial.png', fullPage: true });

  // Click Quick Scan button
  console.log('=== CLICK QUICK SCAN ===');
  const quickScanBtn = page.locator('button:has-text("Quick Scan")');
  await quickScanBtn.click();
  await page.waitForTimeout(5000);

  const afterQuickScan = await getOpenCount();
  console.log('After Quick Scan:', afterQuickScan);
  await page.screenshot({ path: 'temp-ing/xss-check-2-after-quick.png', fullPage: true });

  // Click Full Scan button
  console.log('=== CLICK FULL SCAN ===');
  const fullScanBtn = page.locator('button:has-text("Full Scan")');
  await fullScanBtn.click();
  await page.waitForTimeout(5000);

  const afterFullScan = await getOpenCount();
  console.log('After Full Scan:', afterFullScan);
  await page.screenshot({ path: 'temp-ing/xss-check-3-after-full.png', fullPage: true });

  // Check XSS specifically in the list
  console.log('=== CHECK XSS IN LIST ===');
  const xssItems = await page.locator('text=Cross-Site Scripting').count();
  console.log('XSS items in UI:', xssItems);

  // Scroll to vulnerability list
  await page.evaluate(() => window.scrollTo(0, 500));
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'temp-ing/xss-check-4-vuln-list.png' });

  console.log('=== SUMMARY ===');
  console.log('Initial:', initial, '-> Quick:', afterQuickScan, '-> Full:', afterFullScan);
  console.log('Diff:', afterFullScan - initial);

  // Should not increase by more than 1
  expect(afterFullScan - initial).toBeLessThanOrEqual(1);
});

test('Internet search vulnerabilities integration', async ({ page }) => {
  await page.goto('http://localhost:6260/security');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);

  // Scroll down to vulnerability database
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(500);

  // Click internet search button
  const searchBtn = page.locator('button:has-text("인터넷 검색")');
  if (await searchBtn.isVisible()) {
    console.log('Clicking internet search button...');
    await searchBtn.click();
    await page.waitForTimeout(5000);

    await page.screenshot({ path: 'temp-ing/xss-check-5-after-search.png', fullPage: true });

    // Check if vulnerability database has entries
    const vulnEntries = await page.locator('[data-testid="vuln-entry"]').count();
    console.log('Vulnerability database entries:', vulnEntries);
  } else {
    console.log('Internet search button not visible');
  }
});
