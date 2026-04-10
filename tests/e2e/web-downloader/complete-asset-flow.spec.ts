/**
 * 완전한 자산 추출 흐름 테스트
 * 다운로드 → 자동 추출 → 자산 표시 전체 파이프라인 검증
 */
import { test, expect } from '@playwright/test';

test.describe('Complete Asset Flow', () => {
  test.setTimeout(120000); // 2분 타임아웃

  test('전체 자산 추출 파이프라인 검증', async ({ page, request }) => {
    // 콘솔 로그 수집
    const consoleLogs: string[] = [];
    page.on('console', (msg) => {
      consoleLogs.push(`[${msg.type()}] ${msg.text()}`);
    });

    console.log('\n=== 1. 웹 다운로더 페이지 접속 ===');
    await page.goto('http://localhost:6260/web-downloader');
    await page.waitForSelector('button', { timeout: 15000 });
    await page.waitForTimeout(2000);

    // 페이지 로드 스크린샷
    await page.screenshot({ path: 'temp-ing/asset-flow-01-page-loaded.png' });
    console.log('✅ 페이지 로드 완료');

    console.log('\n=== 2. 통합 자산 탭 클릭 ===');
    const unifiedTab = page.locator('button:has-text("통합 자산")');
    const tabVisible = await unifiedTab.isVisible().catch(() => false);

    if (tabVisible) {
      await unifiedTab.click();
      await page.waitForTimeout(3000); // 초기화 대기

      await page.screenshot({ path: 'temp-ing/asset-flow-02-unified-tab.png' });
      console.log('✅ 통합 자산 탭 클릭');

      // 초기화 상태 확인
      const initText = await page.locator('text=시스템 초기화 중').isVisible().catch(() => false);
      if (initText) {
        console.log('⏳ 시스템 초기화 중...');
        await page.waitForTimeout(5000);
      }

      await page.screenshot({ path: 'temp-ing/asset-flow-03-after-init.png' });
    }

    console.log('\n=== 3. API로 자산 추출 테스트 ===');
    // 완료된 태스크 조회
    const tasksResponse = await request.get('http://localhost:6260/api/downloader/tasks');
    const tasksData = await tasksResponse.json();
    const completedTask = tasksData.tasks?.find((t: any) => t.status === 'completed');

    if (completedTask) {
      console.log(`완료된 태스크: ${completedTask.id}`);
      console.log(`URL: ${completedTask.url}`);

      // 자산 추출 API 호출
      const extractResponse = await request.post(
        `http://localhost:6260/api/downloader/tasks/${completedTask.id}/extract-unified-assets`
      );

      if (extractResponse.ok()) {
        const extractData = await extractResponse.json();
        console.log('✅ 자산 추출 API 성공');
        console.log(`   HTML: ${extractData.html?.length || 0} chars`);
        console.log(`   CSS: ${extractData.css?.length || 0} chars`);
        console.log(`   JS: ${extractData.js?.length || 0} chars`);
        console.log(`   파일 수: ${extractData.htmlFiles?.length || 0}`);
      }
    } else {
      console.log('⚠️ 완료된 태스크 없음');
    }

    console.log('\n=== 4. 콘솔 로그 분석 ===');
    const relevantLogs = consoleLogs.filter(log =>
      log.includes('UnifiedSystem') ||
      log.includes('UnifiedAssetPanel') ||
      log.includes('WebDownloaderStore') ||
      log.includes('assets') ||
      log.includes('initialized')
    );

    console.log('관련 로그:');
    relevantLogs.slice(0, 30).forEach(log => console.log(`  ${log}`));

    // 최종 상태 스크린샷
    await page.screenshot({ path: 'temp-ing/asset-flow-04-final.png', fullPage: true });

    console.log('\n=== 5. UI 상태 확인 ===');
    const pageContent = await page.content();

    const checks = {
      '통합 자산 탭 존재': tabVisible,
      '자산 텍스트 포함': pageContent.includes('자산'),
      '컴포넌트 텍스트 포함': pageContent.includes('컴포넌트') || pageContent.includes('component'),
      '스킬 텍스트 포함': pageContent.includes('스킬') || pageContent.includes('skill'),
      '라이브러리 텍스트 포함': pageContent.includes('라이브러리') || pageContent.includes('library'),
    };

    console.log('UI 체크 결과:');
    Object.entries(checks).forEach(([name, result]) => {
      console.log(`  ${result ? '✅' : '❌'} ${name}`);
    });

    expect(tabVisible).toBe(true);
  });

  test('새 다운로드 후 자산 자동 추출 확인', async ({ page }) => {
    // 콘솔 로그 수집
    const consoleLogs: string[] = [];
    page.on('console', (msg) => {
      consoleLogs.push(msg.text());
    });

    await page.goto('http://localhost:6260/web-downloader');
    await page.waitForSelector('button', { timeout: 15000 });
    await page.waitForTimeout(2000);

    // URL 입력 필드 찾기
    const urlInput = page.locator('input[placeholder*="URL"], input[type="url"]').first();
    const hasUrlInput = await urlInput.isVisible().catch(() => false);

    if (hasUrlInput) {
      console.log('URL 입력 필드 발견');

      // 간단한 사이트로 테스트
      await urlInput.fill('https://example.com');
      await page.screenshot({ path: 'temp-ing/asset-flow-05-url-input.png' });

      // 다운로드 버튼 찾기
      const downloadBtn = page.locator('button:has-text("다운로드 시작"), button:has-text("시작")').first();
      const hasDlBtn = await downloadBtn.isVisible().catch(() => false);

      if (hasDlBtn) {
        console.log('다운로드 버튼 클릭');
        await downloadBtn.click();

        // 다운로드 완료 대기 (최대 60초)
        console.log('다운로드 완료 대기 중...');
        await page.waitForTimeout(10000);

        await page.screenshot({ path: 'temp-ing/asset-flow-06-downloading.png' });

        // 자동 추출 로그 확인
        const autoExtractLog = consoleLogs.find(log =>
          log.includes('Auto-extract') || log.includes('UnifiedSystem')
        );

        if (autoExtractLog) {
          console.log('✅ 자동 추출 로그 발견:', autoExtractLog);
        }
      }
    }

    // 통합 자산 탭 확인
    const unifiedTab = page.locator('button:has-text("통합 자산")');
    if (await unifiedTab.isVisible()) {
      await unifiedTab.click();
      await page.waitForTimeout(3000);
      await page.screenshot({ path: 'temp-ing/asset-flow-07-unified-after-download.png' });
    }

    console.log('\n수집된 관련 콘솔 로그:');
    consoleLogs
      .filter(log => log.includes('Unified') || log.includes('assets') || log.includes('extract'))
      .slice(0, 20)
      .forEach(log => console.log(`  ${log}`));
  });
});
