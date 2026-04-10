import { test, expect } from '@playwright/test';

test.describe('Security Full Flow Verification', () => {
  test('Complete security workflow test', async ({ page }) => {
    // 1. Navigate to security dashboard
    await page.goto('http://localhost:6260/security');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    console.log('=== Step 1: Initial Dashboard ===');
    await page.screenshot({ path: 'temp-ing/flow-1-initial.png', fullPage: true });

    // 2. Check current status
    const initialStatus = await page.evaluate(async () => {
      const res = await fetch('/api/security/status');
      return res.json();
    });
    console.log('Initial status:', initialStatus.findings);

    // 3. Scroll to vulnerability database
    console.log('=== Step 2: Scroll to Vuln DB ===');
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'temp-ing/flow-2-vuln-db.png' });

    // 4. Click "인터넷 검색" button if visible
    const searchButton = page.locator('button:has-text("인터넷 검색")');
    if (await searchButton.isVisible()) {
      console.log('=== Step 3: Click Internet Search ===');
      await searchButton.click();
      await page.waitForTimeout(3000); // Wait for search
      await page.screenshot({ path: 'temp-ing/flow-3-after-search.png' });
    }

    // 5. Check if "전체 AI 협력 수정" button appears
    const batchFixButton = page.locator('button:has-text("전체 AI 협력 수정")');
    const batchButtonVisible = await batchFixButton.isVisible().catch(() => false);
    console.log('Batch fix button visible after search:', batchButtonVisible);

    // 6. Run a quick scan
    console.log('=== Step 4: Run Quick Scan ===');
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(300);

    const quickScanButton = page.locator('button:has-text("Quick Scan")');
    if (await quickScanButton.isVisible()) {
      await quickScanButton.click();
      await page.waitForTimeout(3000);
      await page.screenshot({ path: 'temp-ing/flow-4-after-scan.png' });
    }

    // 7. Check status after scan
    const afterScanStatus = await page.evaluate(async () => {
      const res = await fetch('/api/security/status');
      return res.json();
    });
    console.log('After scan status:', afterScanStatus.findings);

    // 8. Scroll to vulnerability list
    console.log('=== Step 5: Check Vulnerability List ===');
    const vulnListPanel = page.locator('text=취약점 목록');
    if (await vulnListPanel.isVisible()) {
      await vulnListPanel.scrollIntoViewIfNeeded();
      await page.waitForTimeout(500);
      await page.screenshot({ path: 'temp-ing/flow-5-vuln-list.png' });
    }

    // 9. Click on "Fix - All" button if visible
    const fixAllButton = page.locator('button:has-text("Fix - All")');
    if (await fixAllButton.isVisible()) {
      console.log('=== Step 6: Fix All Button Found ===');
      await page.screenshot({ path: 'temp-ing/flow-6-fix-all-button.png' });
    }

    // 10. Run another scan and verify XSS not increasing
    console.log('=== Step 7: Verify XSS Not Increasing ===');
    const beforeSecondScan = await page.evaluate(async () => {
      const res = await fetch('/api/security/status');
      return res.json();
    });

    await page.evaluate(async () => {
      await fetch('/api/security/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'quick', includeNVD: false })
      });
    });
    await page.waitForTimeout(3000);

    const afterSecondScan = await page.evaluate(async () => {
      const res = await fetch('/api/security/status');
      return res.json();
    });

    console.log('Before 2nd scan:', beforeSecondScan.findings?.open);
    console.log('After 2nd scan:', afterSecondScan.findings?.open);

    // Verify XSS is not infinitely increasing
    const openDiff = (afterSecondScan.findings?.open || 0) - (beforeSecondScan.findings?.open || 0);
    console.log('Open diff:', openDiff);
    expect(openDiff).toBeLessThanOrEqual(5); // Should not increase significantly

    // 11. Final screenshot
    await page.reload();
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'temp-ing/flow-7-final.png', fullPage: true });

    console.log('=== FINAL RESULTS ===');
    console.log('Open findings:', afterSecondScan.findings?.open);
    console.log('Fixed findings:', afterSecondScan.findings?.fixed);
    console.log('XSS infinite creation check: PASSED (diff=' + openDiff + ')');
  });
});
