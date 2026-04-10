import { chromium } from 'playwright';

async function quickVisualTest() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });

  console.log('🚀 Quick Visual Test 시작\n');

  try {
    // 페이지 로드 (domcontentloaded만 대기)
    console.log('📋 페이지 로드 중...');
    await page.goto('http://localhost:6260/web-downloader', {
      waitUntil: 'domcontentloaded',
      timeout: 15000
    });

    // 짧게 대기
    await page.waitForTimeout(3000);

    console.log('📸 스크린샷 1: 초기 로드');
    await page.screenshot({ path: './temp-ing/visual-01-initial.png' });

    // 작업 리스트 대기
    await page.waitForTimeout(2000);
    console.log('📸 스크린샷 2: 작업 리스트');
    await page.screenshot({ path: './temp-ing/visual-02-task-list.png' });

    // 첫 번째 작업 클릭 시도
    const taskCard = await page.$('[class*="cursor-pointer"][class*="bg-gray-800"]');
    if (taskCard) {
      await taskCard.click();
      await page.waitForTimeout(1500);
      console.log('📸 스크린샷 3: 작업 상세');
      await page.screenshot({ path: './temp-ing/visual-03-task-detail.png' });
    }

    // 버튼 확인
    const buttons = {
      '링크 검증': await page.$('button:has-text("링크 검증")'),
      '링크 수정': await page.$('button:has-text("링크 수정")'),
      '파일명 정규화': await page.$('button:has-text("파일명 정규화")'),
      '다시 다운로드': await page.$('button:has-text("다시 다운로드")'),
      'Next.js': await page.$('button:has-text("Next.js")'),
    };

    console.log('\n📋 버튼 확인 결과:');
    for (const [name, btn] of Object.entries(buttons)) {
      console.log(`  ${btn ? '✅' : '❌'} ${name}`);
    }

    // 전체 페이지 스크린샷
    console.log('\n📸 스크린샷 4: 전체 페이지');
    await page.screenshot({ path: './temp-ing/visual-04-fullpage.png', fullPage: true });

    console.log('\n✅ Visual Test 완료!');
  } catch (error) {
    console.error('❌ 오류:', error);
    await page.screenshot({ path: './temp-ing/visual-error.png' });
  } finally {
    await browser.close();
  }
}

quickVisualTest();
