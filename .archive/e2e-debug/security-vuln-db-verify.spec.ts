import { test, expect } from '@playwright/test';

test.describe('Security Dashboard - Vulnerability Database Verification', () => {
  test('1. Check security dashboard and scan status', async ({ page }) => {
    // Navigate to security dashboard
    await page.goto('http://localhost:6260/security');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Take screenshot of full dashboard
    await page.screenshot({ path: 'temp-ing/verify-1-dashboard-full.png', fullPage: true });

    // Check open/fixed counts
    const statusText = await page
      .locator('text=/\\d+ open|\\d+ fixed/')
      .first()
      .textContent()
      .catch(() => 'N/A');
    console.log('Current status:', statusText);

    // Look for vulnerability database panel
    const vulnDbPanel = page.locator('text=취약점 데이터베이스');
    const panelVisible = await vulnDbPanel.isVisible().catch(() => false);
    console.log('Vulnerability DB panel visible:', panelVisible);

    if (panelVisible) {
      await vulnDbPanel.scrollIntoViewIfNeeded();
      await page.waitForTimeout(500);
      await page.screenshot({ path: 'temp-ing/verify-2-vuln-db-panel.png' });
    }
  });

  test('2. Run multiple scans and verify XSS not appearing infinitely', async ({ page }) => {
    await page.goto('http://localhost:6260/security');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Get initial counts
    const getOpenCount = async () => {
      const response = await page.evaluate(async () => {
        const res = await fetch('/api/security/status');
        return res.json();
      });
      return response.findings?.open || 0;
    };

    const initialOpen = await getOpenCount();
    console.log('Initial open count:', initialOpen);
    await page.screenshot({ path: 'temp-ing/verify-3-before-scan.png' });

    // Run quick scan
    console.log('Running quick scan 1...');
    await page.evaluate(async () => {
      await fetch('/api/security/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'quick', includeNVD: false }),
      });
    });
    await page.waitForTimeout(3000);

    const afterScan1 = await getOpenCount();
    console.log('After scan 1 open count:', afterScan1);

    // Run quick scan 2
    console.log('Running quick scan 2...');
    await page.evaluate(async () => {
      await fetch('/api/security/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'quick', includeNVD: false }),
      });
    });
    await page.waitForTimeout(3000);

    const afterScan2 = await getOpenCount();
    console.log('After scan 2 open count:', afterScan2);

    // Run quick scan 3
    console.log('Running quick scan 3...');
    await page.evaluate(async () => {
      await fetch('/api/security/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'quick', includeNVD: false }),
      });
    });
    await page.waitForTimeout(3000);

    const afterScan3 = await getOpenCount();
    console.log('After scan 3 open count:', afterScan3);

    // Reload and screenshot
    await page.reload();
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'temp-ing/verify-4-after-3-scans.png', fullPage: true });

    // Verify XSS is not infinitely growing
    console.log(
      `Open count progression: ${initialOpen} -> ${afterScan1} -> ${afterScan2} -> ${afterScan3}`
    );

    // Should not be growing infinitely
    expect(afterScan3).toBeLessThanOrEqual(initialOpen + 10); // Allow small variance
  });

  test('3. Check vulnerability database panel and buttons', async ({ page }) => {
    await page.goto('http://localhost:6260/security');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Scroll to vulnerability database panel
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight / 2));
    await page.waitForTimeout(500);

    // Look for "전체 AI 협력 수정" button
    const batchFixButton = page.locator('button:has-text("전체 AI 협력 수정")');
    const batchButtonExists = await batchFixButton.isVisible().catch(() => false);
    console.log('Batch AI fix button visible:', batchButtonExists);

    if (batchButtonExists) {
      await batchFixButton.scrollIntoViewIfNeeded();
      await page.waitForTimeout(500);
      await page.screenshot({ path: 'temp-ing/verify-5-batch-fix-button.png' });
    }

    // Look for "인터넷 검색" button
    const internetSearchButton = page.locator('button:has-text("인터넷 검색")');
    const searchButtonExists = await internetSearchButton.isVisible().catch(() => false);
    console.log('Internet search button visible:', searchButtonExists);

    if (searchButtonExists) {
      await page.screenshot({ path: 'temp-ing/verify-6-search-button.png' });
    }

    // Scroll down to see if there are vulnerability entries
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'temp-ing/verify-7-vuln-entries.png' });
  });

  test('4. Test register-vuln-to-queue API', async ({ page }) => {
    await page.goto('http://localhost:6260/security');
    await page.waitForLoadState('networkidle');

    // Test the register endpoint
    const result = await page.evaluate(async () => {
      const response = await fetch('/api/security/register-vuln-to-queue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entries: [
            {
              id: 'test-verify-vuln',
              cveId: 'CVE-2024-TEST',
              title: 'Test Vulnerability for Verification',
              description: 'This is a test vulnerability',
              severity: 'medium',
              category: 'web-security',
              remediation: 'Apply security patch',
            },
          ],
          useAICollaboration: true,
        }),
      });
      return response.json();
    });

    console.log('Register result:', result);
    expect(result.success).toBe(true);

    await page.screenshot({ path: 'temp-ing/verify-8-register-api-test.png' });
  });

  test('5. Test batch-fix-vulns API', async ({ page }) => {
    await page.goto('http://localhost:6260/security');
    await page.waitForLoadState('networkidle');

    // Test the batch fix endpoint
    const result = await page.evaluate(async () => {
      const response = await fetch('/api/security/batch-fix-vulns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: 'vulnerability-database',
          useAIDiscussion: true,
          parallelAIs: ['gemini', 'claude-code'],
          maxConcurrent: 3,
        }),
      });
      return response.json();
    });

    console.log('Batch fix result:', result);
    expect(result.success).toBe(true);

    await page.screenshot({ path: 'temp-ing/verify-9-batch-fix-api-test.png' });
  });

  test('6. Final verification - check all components', async ({ page }) => {
    await page.goto('http://localhost:6260/security');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Get final status
    const finalStatus = await page.evaluate(async () => {
      const res = await fetch('/api/security/status');
      return res.json();
    });

    console.log('=== FINAL VERIFICATION ===');
    console.log('Open findings:', finalStatus.findings?.open);
    console.log('Fixed findings:', finalStatus.findings?.fixed);
    console.log('Total findings:', finalStatus.findings?.total);
    console.log('Security score:', finalStatus.securityScore);

    // Take final full page screenshot
    await page.screenshot({ path: 'temp-ing/verify-10-final-dashboard.png', fullPage: true });

    // Scroll and capture different sections
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(300);
    await page.screenshot({ path: 'temp-ing/verify-11-final-top.png' });

    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight / 2));
    await page.waitForTimeout(300);
    await page.screenshot({ path: 'temp-ing/verify-12-final-middle.png' });

    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(300);
    await page.screenshot({ path: 'temp-ing/verify-13-final-bottom.png' });

    // Verify key metrics
    expect(finalStatus.findings).toBeDefined();
    expect(finalStatus.findings.fixed).toBeGreaterThan(0);
  });
});
