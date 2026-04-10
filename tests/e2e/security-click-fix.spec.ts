import { test, expect } from '@playwright/test';

test.describe('Security Dashboard - Click Fix Buttons', () => {
  test('click all fix buttons on security dashboard', async ({ page }) => {
    // 보안 대시보드로 이동
    await page.goto('http://localhost:6260/security');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000);

    // 스크린샷: 수정 전
    await page.screenshot({ path: 'temp-ing/security-click-before.png', fullPage: true });
    console.log('📸 수정 전 스크린샷 저장됨');

    // 페이지 스크롤 다운해서 모든 취약점 보이게
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(1000);

    // "수정" 버튼 모두 찾기
    let fixButtons = await page.locator('button').filter({ hasText: '수정' }).all();
    console.log(`🔍 발견된 수정 버튼: ${fixButtons.length}개`);

    let fixedCount = 0;
    const maxAttempts = 10;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      // 수정 버튼 다시 찾기
      const buttons = await page.locator('button').filter({ hasText: '수정' }).all();

      if (buttons.length === 0) {
        console.log('✅ 모든 수정 버튼 처리 완료');
        break;
      }

      console.log(`\n🔄 시도 ${attempt + 1}: ${buttons.length}개 버튼 남음`);

      // 첫 번째 버튼 클릭
      const firstButton = buttons[0];
      try {
        await firstButton.scrollIntoViewIfNeeded();
        await firstButton.click({ timeout: 5000 });
        console.log(`  🔧 수정 버튼 클릭됨`);
        fixedCount++;

        // 모달이 열리면 처리
        await page.waitForTimeout(1500);

        // 승인/확인 버튼 찾기
        const approveSelectors = [
          'button:has-text("승인")',
          'button:has-text("Approve")',
          'button:has-text("확인")',
          'button:has-text("적용")',
          'button:has-text("Apply")',
          '[data-testid="approve-button"]',
        ];

        for (const selector of approveSelectors) {
          const approveBtn = page.locator(selector).first();
          if (await approveBtn.isVisible({ timeout: 1000 }).catch(() => false)) {
            await approveBtn.click();
            console.log(`  ✅ 승인 버튼 클릭됨`);
            break;
          }
        }

        // 닫기 버튼 찾기 (모달 닫기)
        const closeSelectors = [
          'button:has-text("닫기")',
          'button:has-text("Close")',
          '[aria-label="Close"]',
          'button:has-text("취소")',
        ];

        for (const selector of closeSelectors) {
          const closeBtn = page.locator(selector).first();
          if (await closeBtn.isVisible({ timeout: 500 }).catch(() => false)) {
            await closeBtn.click();
            console.log(`  🚪 모달 닫힘`);
            break;
          }
        }

        await page.waitForTimeout(1000);

      } catch (error) {
        console.log(`  ⚠️ 버튼 클릭 실패: ${error}`);
      }
    }

    console.log(`\n📊 총 ${fixedCount}개 취약점 수정 시도됨`);

    // 페이지 새로고침 후 결과 확인
    await page.reload();
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // 스크린샷: 수정 후
    await page.screenshot({ path: 'temp-ing/security-click-after.png', fullPage: true });
    console.log('📸 수정 후 스크린샷 저장됨');

    // API로 결과 확인
    const response = await page.request.get('http://localhost:6260/api/security/findings');
    const data = await response.json();

    console.log('\n=== 최종 결과 ===');
    for (const finding of data.findings) {
      const icon = finding.status === 'fixed' ? '✅' : '❌';
      console.log(`${icon} ${finding.id}: ${finding.title} - ${finding.status}`);
    }

    const totalFixed = data.findings.filter((f: any) => f.status === 'fixed').length;
    const totalOpen = data.findings.filter((f: any) => f.status === 'open').length;
    console.log(`\n수정됨: ${totalFixed}개 | 미해결: ${totalOpen}개`);
  });
});
