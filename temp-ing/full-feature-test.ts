import { chromium } from 'playwright';

async function fullFeatureTest() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });

  console.log('========================================');
  console.log('🚀 Web Downloader 전체 기능 테스트');
  console.log('========================================\n');

  try {
    // 1. 페이지 로드
    console.log('📋 [1/8] 페이지 로드 중...');
    await page.goto('http://localhost:6260/web-downloader', {
      waitUntil: 'domcontentloaded',
      timeout: 30000
    });
    await page.waitForTimeout(3000);
    await page.screenshot({ path: './temp-ing/feat-01-page-load.png' });
    console.log('   ✅ 페이지 로드 완료\n');

    // 2. 작업 선택
    console.log('📋 [2/8] 작업 선택 중...');
    const taskCard = await page.$('[class*="cursor-pointer"][class*="bg-gray-800"]');
    if (taskCard) {
      await taskCard.click();
      await page.waitForTimeout(2000);
      await page.screenshot({ path: './temp-ing/feat-02-task-selected.png' });
      console.log('   ✅ 작업 선택 완료\n');
    } else {
      console.log('   ❌ 작업 카드 없음\n');
    }

    // 3. 링크 검증 버튼 테스트
    console.log('📋 [3/8] 링크 검증 테스트...');
    const verifyBtn = await page.$('button:has-text("링크 검증")');
    if (verifyBtn) {
      await verifyBtn.click();
      console.log('   ⏳ 링크 검증 실행 중...');
      await page.waitForTimeout(3000);
      await page.screenshot({ path: './temp-ing/feat-03-link-verify.png' });

      // 결과 메시지 확인
      const resultMsg = await page.$('[class*="bg-green"], [class*="bg-blue"], [class*="bg-red"]');
      if (resultMsg) {
        const text = await resultMsg.textContent();
        console.log(`   ✅ 링크 검증 완료: ${text?.substring(0, 50) || '결과 확인됨'}\n`);
      } else {
        console.log('   ✅ 링크 검증 요청 완료\n');
      }
    } else {
      console.log('   ❌ 링크 검증 버튼 없음\n');
    }

    // 4. 링크 수정 버튼 테스트
    console.log('📋 [4/8] 링크 수정 테스트...');
    await page.waitForTimeout(1000);
    const repairBtn = await page.$('button:has-text("링크 수정")');
    if (repairBtn) {
      await repairBtn.click();
      console.log('   ⏳ 링크 수정 실행 중...');
      await page.waitForTimeout(3000);
      await page.screenshot({ path: './temp-ing/feat-04-link-repair.png' });
      console.log('   ✅ 링크 수정 요청 완료\n');
    } else {
      console.log('   ❌ 링크 수정 버튼 없음\n');
    }

    // 5. 파일명 정규화 버튼 테스트
    console.log('📋 [5/8] 파일명 정규화 테스트...');
    await page.waitForTimeout(1000);
    const normalizeBtn = await page.$('button:has-text("파일명 정규화")');
    if (normalizeBtn) {
      await normalizeBtn.click();
      console.log('   ⏳ 파일명 정규화 실행 중...');
      await page.waitForTimeout(5000);
      await page.screenshot({ path: './temp-ing/feat-05-normalize.png' });
      console.log('   ✅ 파일명 정규화 요청 완료\n');
    } else {
      console.log('   ❌ 파일명 정규화 버튼 없음\n');
    }

    // 6. 다시 다운로드 버튼 테스트
    console.log('📋 [6/8] 다시 다운로드 테스트...');
    await page.waitForTimeout(1000);
    const redownloadBtn = await page.$('button:has-text("다시 다운로드")');
    if (redownloadBtn) {
      await redownloadBtn.click();
      console.log('   ⏳ 다시 다운로드 실행 중...');
      await page.waitForTimeout(5000);
      await page.screenshot({ path: './temp-ing/feat-06-redownload.png' });
      console.log('   ✅ 다시 다운로드 요청 완료\n');
    } else {
      console.log('   ❌ 다시 다운로드 버튼 없음\n');
    }

    // 7. Next.js 마이그레이션 버튼 테스트 (실행하지 않고 확인만)
    console.log('📋 [7/8] Next.js 마이그레이션 버튼 확인...');
    await page.waitForTimeout(1000);
    const nextjsBtn = await page.$('button:has-text("Next.js")');
    if (nextjsBtn) {
      const isVisible = await nextjsBtn.isVisible();
      const isEnabled = await nextjsBtn.isEnabled();
      await page.screenshot({ path: './temp-ing/feat-07-nextjs-btn.png' });
      console.log(`   ✅ Next.js 버튼 확인됨 (visible: ${isVisible}, enabled: ${isEnabled})\n`);
    } else {
      console.log('   ❌ Next.js 버튼 없음\n');
    }

    // 8. 전체 UI 스크린샷
    console.log('📋 [8/8] 전체 UI 스크린샷...');
    await page.waitForTimeout(2000);
    await page.screenshot({ path: './temp-ing/feat-08-final.png', fullPage: true });
    console.log('   ✅ 전체 UI 스크린샷 저장 완료\n');

    // 결과 요약
    console.log('========================================');
    console.log('📊 테스트 결과 요약');
    console.log('========================================');

    const buttons = {
      '링크 검증': await page.$('button:has-text("링크 검증")'),
      '링크 수정': await page.$('button:has-text("링크 수정")'),
      '파일명 정규화': await page.$('button:has-text("파일명 정규화")'),
      '다시 다운로드': await page.$('button:has-text("다시 다운로드")'),
      'Next.js': await page.$('button:has-text("Next.js")'),
      '비교': await page.$('button:has-text("비교")'),
      '강화': await page.$('button:has-text("강화")'),
      '미리보기': await page.$('button:has-text("미리보기")'),
      '편집': await page.$('button:has-text("편집")'),
    };

    let passed = 0;
    let failed = 0;

    console.log('\n버튼 존재 여부:');
    for (const [name, btn] of Object.entries(buttons)) {
      if (btn) {
        passed++;
        console.log(`  ✅ ${name}`);
      } else {
        failed++;
        console.log(`  ❌ ${name}`);
      }
    }

    console.log(`\n총 ${passed}/${passed + failed} 버튼 확인됨`);
    console.log('\n스크린샷 저장 위치: temp-ing/feat-*.png');
    console.log('========================================');
    console.log('✅ 전체 기능 테스트 완료!');
    console.log('========================================');

  } catch (error) {
    console.error('❌ 테스트 중 오류:', error);
    await page.screenshot({ path: './temp-ing/feat-error.png' });
  } finally {
    await browser.close();
  }
}

fullFeatureTest();
