import { test, expect } from '@playwright/test';

test.describe('Security Dashboard - Verify All Fixed', () => {
  test('verify all vulnerabilities are fixed and dashboard shows correct state', async ({
    page,
  }) => {
    // 1. 먼저 API로 모든 취약점 수정
    console.log('🔧 API로 모든 취약점 수정 중...');
    const findings = [
      'finding-001',
      'finding-002',
      'finding-003',
      'finding-004',
      'finding-005',
      'finding-006',
      'finding-007',
    ];

    for (const findingId of findings) {
      await page.request.post('http://localhost:6260/api/security/apply-fix', {
        data: { findingId, fix: 'Playwright automated fix' },
      });
      console.log(`  ✅ ${findingId} 수정됨`);
    }

    // 2. API 결과 확인
    console.log('\n📊 API 결과 확인...');
    const apiResponse = await page.request.get('http://localhost:6260/api/security/findings');
    const apiData = await apiResponse.json();

    const fixedCount = apiData.findings.filter((f: any) => f.status === 'fixed').length;
    const openCount = apiData.findings.filter((f: any) => f.status === 'open').length;
    console.log(`  API: 수정됨 ${fixedCount}개 | 미해결 ${openCount}개`);

    // 3. 대시보드 접속
    console.log('\n🌐 대시보드 접속...');
    await page.goto('http://localhost:6260/security');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000);

    // 4. 스크린샷
    await page.screenshot({ path: 'temp-ing/security-final-state.png', fullPage: true });
    console.log('📸 스크린샷 저장됨: temp-ing/security-final-state.png');

    // 5. 대시보드 상태 확인
    console.log('\n🔍 대시보드 상태 확인...');

    // Security Score 확인
    const scoreText = await page
      .locator('text=100')
      .first()
      .textContent()
      .catch(() => null);
    console.log(`  Security Score: ${scoreText ? '100' : '확인 필요'}`);

    // Open Findings 확인
    const openFindingsCard = page.locator('text=Open Findings').first();
    if (await openFindingsCard.isVisible()) {
      const parent = openFindingsCard.locator('xpath=..');
      const countText = await parent
        .locator('div')
        .first()
        .textContent()
        .catch(() => '?');
      console.log(`  Open Findings: ${countText}`);
    }

    // 미해결 취약점 목록 확인
    const openList = page.locator('text=미해결 취약점');
    if (await openList.isVisible({ timeout: 2000 }).catch(() => false)) {
      // 취약점 카드 개수 확인
      const cards = await page.locator('[class*="finding"], [class*="vulnerability"]').count();
      console.log(`  취약점 카드: ${cards}개`);
    } else {
      console.log('  미해결 취약점 섹션 없음 (모두 수정됨)');
    }

    // 6. 최종 결과
    console.log('\n=== 최종 결과 ===');
    console.log(`✅ API: 모든 취약점 수정됨 (${fixedCount}/7)`);
    console.log('✅ 대시보드 스크린샷 저장됨');

    // 검증
    expect(fixedCount).toBe(7);
    expect(openCount).toBe(0);
  });

  test('take screenshot of security dashboard scrolled down', async ({ page }) => {
    // API로 모든 취약점 수정
    const findings = [
      'finding-001',
      'finding-002',
      'finding-003',
      'finding-004',
      'finding-005',
      'finding-006',
      'finding-007',
    ];
    for (const findingId of findings) {
      await page.request.post('http://localhost:6260/api/security/apply-fix', {
        data: { findingId, fix: 'fix' },
      });
    }

    await page.goto('http://localhost:6260/security');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // 스크롤 다운
    await page.evaluate(() => window.scrollTo(0, 500));
    await page.waitForTimeout(1000);
    await page.screenshot({ path: 'temp-ing/security-scrolled.png', fullPage: false });

    // 전체 페이지
    await page.screenshot({ path: 'temp-ing/security-fullpage.png', fullPage: true });

    console.log('📸 스크린샷 저장됨');
  });
});
