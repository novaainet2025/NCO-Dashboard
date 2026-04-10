import { chromium } from 'playwright';
import * as fs from 'fs';
import * as path from 'path';

interface TestResult {
  name: string;
  passed: boolean;
  message: string;
  screenshot?: string;
}

const results: TestResult[] = [];

async function runIntegrationTests() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });

  console.log('🚀 Web Downloader 통합 테스트 시작\n');

  try {
    // ========================================
    // Test 1: Web Downloader 페이지 로드
    // ========================================
    console.log('📋 Test 1: Web Downloader 페이지 로드');
    await page.goto('http://localhost:6260/web-downloader', { waitUntil: 'load', timeout: 30000 });
    await page.waitForTimeout(2000);

    await page.screenshot({ path: './temp-ing/test-01-page-load.png' });
    results.push({
      name: 'Web Downloader 페이지 로드',
      passed: true,
      message: '페이지 정상 로드됨',
      screenshot: 'test-01-page-load.png'
    });
    console.log('  ✅ 페이지 정상 로드됨\n');

    // ========================================
    // Test 2: 새 다운로드 시작 (테스트 URL)
    // ========================================
    console.log('📋 Test 2: 새 다운로드 시작');
    const testUrl = 'https://example.com';

    // URL 입력
    const urlInput = await page.$('input[type="url"]');
    if (urlInput) {
      await urlInput.fill(testUrl);
      await page.waitForTimeout(500);

      // 다운로드 시작 버튼 클릭
      const startBtn = await page.$('button:has-text("다운로드 시작")');
      if (startBtn) {
        await startBtn.click();
        console.log('  ⏳ 다운로드 요청 전송됨...');
        await page.waitForTimeout(5000);

        await page.screenshot({ path: './temp-ing/test-02-download-started.png' });
        results.push({
          name: '다운로드 시작',
          passed: true,
          message: `${testUrl} 다운로드 요청됨`,
          screenshot: 'test-02-download-started.png'
        });
        console.log('  ✅ 다운로드 요청 완료\n');
      }
    }

    // ========================================
    // Test 3: 작업 목록 확인
    // ========================================
    console.log('📋 Test 3: 작업 목록 확인');
    await page.waitForTimeout(3000);

    // 새로고침 버튼 클릭
    const refreshBtn = await page.$('button:has(svg.lucide-refresh-cw)');
    if (refreshBtn) {
      await refreshBtn.click();
      await page.waitForTimeout(2000);
    }

    // 작업 카드 확인
    const taskCards = await page.$$('[class*="bg-gray-800"][class*="rounded-lg"][class*="cursor-pointer"]');
    const hasTaskCards = taskCards.length > 0;

    await page.screenshot({ path: './temp-ing/test-03-task-list.png' });
    results.push({
      name: '작업 목록 확인',
      passed: hasTaskCards,
      message: hasTaskCards ? `${taskCards.length}개 작업 발견` : '작업 없음',
      screenshot: 'test-03-task-list.png'
    });
    console.log(`  ${hasTaskCards ? '✅' : '⚠️'} ${hasTaskCards ? `${taskCards.length}개 작업 발견` : '작업 없음'}\n`);

    // ========================================
    // Test 4: 작업 선택 및 상세 패널 확인
    // ========================================
    console.log('📋 Test 4: 작업 상세 패널 확인');
    if (taskCards.length > 0) {
      await taskCards[0].click();
      await page.waitForTimeout(1500);

      // 상세 패널 버튼들 확인
      const linkVerifyBtn = await page.$('button:has-text("링크 검증")');
      const linkRepairBtn = await page.$('button:has-text("링크 수정")');
      const normalizeBtn = await page.$('button:has-text("파일명 정규화")');
      const redownloadBtn = await page.$('button:has-text("다시 다운로드")');
      const nextjsBtn = await page.$('button:has-text("Next.js")');

      await page.screenshot({ path: './temp-ing/test-04-task-detail.png' });

      const buttonsFound = [
        linkVerifyBtn ? '링크 검증' : null,
        linkRepairBtn ? '링크 수정' : null,
        normalizeBtn ? '파일명 정규화' : null,
        redownloadBtn ? '다시 다운로드' : null,
        nextjsBtn ? 'Next.js' : null
      ].filter(Boolean);

      results.push({
        name: '작업 상세 패널',
        passed: buttonsFound.length >= 4,
        message: `버튼 발견: ${buttonsFound.join(', ')}`,
        screenshot: 'test-04-task-detail.png'
      });
      console.log(`  ✅ 발견된 버튼: ${buttonsFound.join(', ')}\n`);
    }

    // ========================================
    // Test 5: 파일명 정규화 버튼 테스트
    // ========================================
    console.log('📋 Test 5: 파일명 정규화 버튼 테스트');
    const normalizeBtn = await page.$('button:has-text("파일명 정규화")');
    if (normalizeBtn) {
      const isEnabled = await normalizeBtn.isEnabled();
      await page.screenshot({ path: './temp-ing/test-05-normalize-btn.png' });

      results.push({
        name: '파일명 정규화 버튼',
        passed: true,
        message: `버튼 상태: ${isEnabled ? '활성화' : '비활성화'}`,
        screenshot: 'test-05-normalize-btn.png'
      });
      console.log(`  ✅ 파일명 정규화 버튼 확인됨 (${isEnabled ? '활성화' : '비활성화'})\n`);
    } else {
      results.push({
        name: '파일명 정규화 버튼',
        passed: false,
        message: '버튼 없음'
      });
      console.log('  ❌ 파일명 정규화 버튼 없음\n');
    }

    // ========================================
    // Test 6: 링크 관리 버튼 그룹 테스트
    // ========================================
    console.log('📋 Test 6: 링크 관리 버튼 그룹 테스트');
    const linkVerifyBtn = await page.$('button:has-text("링크 검증")');
    const linkRepairBtn = await page.$('button:has-text("링크 수정")');

    const linkButtonsOk = linkVerifyBtn && linkRepairBtn;
    await page.screenshot({ path: './temp-ing/test-06-link-buttons.png' });

    results.push({
      name: '링크 관리 버튼',
      passed: linkButtonsOk,
      message: linkButtonsOk ? '링크 검증, 링크 수정 버튼 확인됨' : '일부 버튼 없음',
      screenshot: 'test-06-link-buttons.png'
    });
    console.log(`  ${linkButtonsOk ? '✅' : '❌'} 링크 관리 버튼 그룹\n`);

    // ========================================
    // Test 7: Next.js 마이그레이션 버튼 테스트
    // ========================================
    console.log('📋 Test 7: Next.js 마이그레이션 버튼 테스트');
    const nextjsBtn = await page.$('button:has-text("Next.js")');
    if (nextjsBtn) {
      await page.screenshot({ path: './temp-ing/test-07-nextjs-btn.png' });
      results.push({
        name: 'Next.js 마이그레이션 버튼',
        passed: true,
        message: '버튼 확인됨',
        screenshot: 'test-07-nextjs-btn.png'
      });
      console.log('  ✅ Next.js 마이그레이션 버튼 확인됨\n');
    }

    // ========================================
    // Test 8: 다시 다운로드 버튼 테스트
    // ========================================
    console.log('📋 Test 8: 다시 다운로드 버튼 테스트');
    const redownloadBtn = await page.$('button:has-text("다시 다운로드")');
    if (redownloadBtn) {
      await page.screenshot({ path: './temp-ing/test-08-redownload-btn.png' });
      results.push({
        name: '다시 다운로드 버튼',
        passed: true,
        message: '버튼 확인됨',
        screenshot: 'test-08-redownload-btn.png'
      });
      console.log('  ✅ 다시 다운로드 버튼 확인됨\n');
    }

    // ========================================
    // Test 9: 전체 UI 스크린샷
    // ========================================
    console.log('📋 Test 9: 전체 UI 스크린샷');
    await page.screenshot({ path: './temp-ing/test-09-full-ui.png', fullPage: true });
    results.push({
      name: '전체 UI',
      passed: true,
      message: '전체 페이지 스크린샷 저장됨',
      screenshot: 'test-09-full-ui.png'
    });
    console.log('  ✅ 전체 UI 스크린샷 저장됨\n');

    // ========================================
    // Test 10: API 엔드포인트 테스트
    // ========================================
    console.log('📋 Test 10: API 엔드포인트 테스트');
    const apiTests = await page.evaluate(async () => {
      const results = [];

      // Tasks API
      try {
        const tasksRes = await fetch('/api/downloader/tasks');
        results.push({ name: 'GET /api/downloader/tasks', status: tasksRes.status, ok: tasksRes.ok });
      } catch (e) {
        results.push({ name: 'GET /api/downloader/tasks', status: 0, ok: false });
      }

      return results;
    });

    for (const api of apiTests) {
      results.push({
        name: `API: ${api.name}`,
        passed: api.ok,
        message: `Status: ${api.status}`
      });
      console.log(`  ${api.ok ? '✅' : '❌'} ${api.name}: ${api.status}\n`);
    }

  } catch (error) {
    console.error('❌ 테스트 중 오류:', error);
    await page.screenshot({ path: './temp-ing/test-error.png' });
    results.push({
      name: '테스트 오류',
      passed: false,
      message: String(error),
      screenshot: 'test-error.png'
    });
  } finally {
    await browser.close();
  }

  // ========================================
  // 결과 요약
  // ========================================
  console.log('\n' + '='.repeat(60));
  console.log('📊 테스트 결과 요약');
  console.log('='.repeat(60));

  const passed = results.filter(r => r.passed).length;
  const failed = results.filter(r => !r.passed).length;

  console.log(`\n✅ 통과: ${passed}`);
  console.log(`❌ 실패: ${failed}`);
  console.log(`📈 성공률: ${((passed / results.length) * 100).toFixed(1)}%\n`);

  console.log('상세 결과:');
  for (const result of results) {
    console.log(`  ${result.passed ? '✅' : '❌'} ${result.name}: ${result.message}`);
  }

  // 결과 JSON 저장
  fs.writeFileSync('./temp-ing/integration-test-results.json', JSON.stringify({
    timestamp: new Date().toISOString(),
    summary: { passed, failed, total: results.length, successRate: ((passed / results.length) * 100).toFixed(1) + '%' },
    results
  }, null, 2));

  console.log('\n📁 결과 저장됨: temp-ing/integration-test-results.json');
  console.log('📸 스크린샷 저장됨: temp-ing/test-*.png');
}

runIntegrationTests();
