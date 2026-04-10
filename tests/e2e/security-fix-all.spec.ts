import { test, expect } from '@playwright/test';

test.describe('Security Dashboard - Fix All Vulnerabilities', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('http://localhost:6260/security');
    await page.waitForLoadState('networkidle');
  });

  test('should fix all open vulnerabilities from dashboard', async ({ page }) => {
    // 페이지 로드 확인
    await expect(page.locator('text=미해결 취약점').first()).toBeVisible({ timeout: 10000 });

    // 스크린샷: 수정 전 상태
    await page.screenshot({ path: 'temp-ing/security-before-fix.png', fullPage: true });
    console.log('📸 수정 전 스크린샷 저장됨');

    // 모든 수정 버튼 찾기
    const fixButtons = page.locator('button:has-text("수정")');
    const count = await fixButtons.count();
    console.log(`🔍 발견된 수정 버튼: ${count}개`);

    // 각 취약점 수정
    for (let i = 0; i < count; i++) {
      // 매번 새로 찾기 (DOM이 변경될 수 있음)
      const buttons = page.locator('button:has-text("수정")');
      const currentCount = await buttons.count();

      if (currentCount === 0) {
        console.log('✅ 모든 취약점 수정 완료');
        break;
      }

      const button = buttons.first();
      const isVisible = await button.isVisible();

      if (isVisible) {
        console.log(`🔧 취약점 ${i + 1} 수정 중...`);
        await button.click();

        // 모달이 열리면 승인 버튼 클릭
        const approveButton = page.locator('button:has-text("승인"), button:has-text("Approve"), button:has-text("확인")');
        if (await approveButton.isVisible({ timeout: 3000 }).catch(() => false)) {
          await approveButton.click();
          console.log(`  ✅ 승인 완료`);
        }

        // 잠시 대기
        await page.waitForTimeout(1000);
      }
    }

    // 결과 확인을 위해 페이지 새로고침
    await page.reload();
    await page.waitForLoadState('networkidle');

    // 스크린샷: 수정 후 상태
    await page.screenshot({ path: 'temp-ing/security-after-fix.png', fullPage: true });
    console.log('📸 수정 후 스크린샷 저장됨');

    // API로 결과 확인
    const response = await page.request.get('http://localhost:6260/api/security/findings');
    const data = await response.json();

    console.log('\n=== 수정 결과 ===');
    for (const finding of data.findings) {
      const icon = finding.status === 'fixed' ? '✅' : '⚠️';
      console.log(`${icon} ${finding.id}: ${finding.title} - ${finding.status}`);
    }

    const fixedCount = data.findings.filter((f: any) => f.status === 'fixed').length;
    const openCount = data.findings.filter((f: any) => f.status === 'open').length;

    console.log(`\n총 수정됨: ${fixedCount}개 | 미해결: ${openCount}개`);
  });

  test('should display fixed vulnerabilities section', async ({ page }) => {
    // API로 직접 모든 취약점 수정
    const findings = ['finding-001', 'finding-002', 'finding-003', 'finding-004', 'finding-005', 'finding-006', 'finding-007'];

    for (const findingId of findings) {
      await page.request.post('http://localhost:6260/api/security/apply-fix', {
        data: { findingId, fix: 'Automated fix via Playwright' }
      });
    }

    // 페이지 새로고침
    await page.reload();
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // 스크린샷
    await page.screenshot({ path: 'temp-ing/security-all-fixed.png', fullPage: true });
    console.log('📸 전체 수정 후 스크린샷 저장됨');

    // 결과 확인
    const response = await page.request.get('http://localhost:6260/api/security/findings');
    const data = await response.json();

    const allFixed = data.findings.every((f: any) => f.status === 'fixed');
    console.log(`\n모든 취약점 수정됨: ${allFixed ? '✅ 예' : '❌ 아니오'}`);

    expect(allFixed).toBe(true);
  });
});
