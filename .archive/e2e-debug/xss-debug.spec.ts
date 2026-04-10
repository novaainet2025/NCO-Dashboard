import { test, expect } from '@playwright/test';

test.describe('XSS Vulnerability Debug', () => {
  test('should track XSS status through fix and scan cycle', async ({ page }) => {
    // Step 1: Navigate to Security page
    await page.goto('http://localhost:6260/security');
    await page.waitForLoadState('networkidle');
    await page.screenshot({ path: 'temp-ing/xss-debug-01-initial.png', fullPage: true });

    interface Finding {
      id: string;
      checkId: string;
      status: string;
      location?: string;
    }

    // Step 2: Run Full Scan via API
    await page.evaluate(async () => {
      const res = await fetch('/api/security/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'full' }),
      });
      return res.json();
    });

    // Step 3: Check findings after scan
    const afterScanFindings = await page.evaluate(async () => {
      const res = await fetch('/api/security/findings');
      return res.json();
    });

    await page.screenshot({ path: 'temp-ing/xss-debug-03-after-scan.png', fullPage: true });

    // XSS open 상태 확인
    const xssOpenCount =
      afterScanFindings.findings?.filter(
        (f: Finding) => f.checkId === 'xss-dangerous-html' && f.status === 'open'
      ).length || 0;

    // XSS가 open 상태면 실패 - XSS는 수정 후 스캔해도 fixed 상태를 유지해야 함
    expect(xssOpenCount).toBe(0);
  });
});
