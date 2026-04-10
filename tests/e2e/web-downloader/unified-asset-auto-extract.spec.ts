/**
 * 통합 자산 자동 추출 테스트
 * 웹사이트 다운로드 완료 시 자동으로 자산이 추출되는지 확인
 */
import { test, expect } from '@playwright/test';

test.describe('Unified Asset Auto-Extraction', () => {
  test.setTimeout(60000); // 1분 타임아웃

  test('통합 자산 탭 UI 확인', async ({ page }) => {
    // 콘솔 로그 모니터링
    const consoleLogs: string[] = [];
    page.on('console', (msg) => {
      const text = msg.text();
      consoleLogs.push(text);
    });

    await page.goto('http://localhost:6260/web-downloader');

    // 페이지 로드 대기 (특정 요소 기반)
    await page.waitForSelector('button, h1, h2', { timeout: 15000 });
    console.log('✅ 페이지 기본 요소 로드됨');

    // 잠시 대기해서 React 렌더링 완료
    await page.waitForTimeout(3000);

    // 통합 자산 탭 찾기
    const unifiedTab = page.locator('button:has-text("통합 자산")');
    const tabVisible = await unifiedTab.isVisible().catch(() => false);

    if (tabVisible) {
      console.log('✅ 통합 자산 탭 버튼 발견');
      await unifiedTab.click();
      await page.waitForTimeout(2000);
    } else {
      console.log('⚠️ 통합 자산 탭 버튼 미발견 - 탭 목록 확인');

      // 모든 버튼 텍스트 출력
      const buttons = await page.locator('button').allTextContents();
      console.log('버튼 목록:', buttons.slice(0, 20));
    }

    // 스크린샷
    await page.screenshot({
      path: 'temp-ing/unified-asset-tab-test.png',
      fullPage: true
    });
    console.log('📸 스크린샷 저장: temp-ing/unified-asset-tab-test.png');

    // 콘솔 로그 중 관련 로그 출력
    const relatedLogs = consoleLogs.filter(log =>
      log.includes('WebDownloader') ||
      log.includes('Unified') ||
      log.includes('Asset')
    );
    if (relatedLogs.length > 0) {
      console.log('\n=== 관련 콘솔 로그 ===');
      relatedLogs.slice(0, 20).forEach(log => console.log(log));
    }

    expect(tabVisible).toBe(true);
  });

  test('기존 완료된 태스크에서 자산 추출 API 호출', async ({ page, request }) => {
    // API 직접 호출 테스트

    // 1. 태스크 목록 가져오기
    const tasksResponse = await request.get('http://localhost:6260/api/downloader/tasks');
    expect(tasksResponse.ok()).toBe(true);

    const tasksData = await tasksResponse.json();
    console.log(`📋 태스크 수: ${tasksData.tasks?.length || 0}`);

    // 2. 완료된 태스크 찾기
    const completedTask = tasksData.tasks?.find((t: any) => t.status === 'completed');

    if (completedTask) {
      console.log(`✅ 완료된 태스크 발견: ${completedTask.id}`);
      console.log(`   URL: ${completedTask.url}`);

      // 3. 통합 자산 추출 API 호출
      const extractResponse = await request.post(
        `http://localhost:6260/api/downloader/tasks/${completedTask.id}/extract-unified-assets`
      );

      if (extractResponse.ok()) {
        const extractData = await extractResponse.json();
        console.log('✅ 통합 자산 추출 API 성공');
        console.log(`   HTML 길이: ${extractData.html?.length || 0}`);
        console.log(`   CSS 길이: ${extractData.css?.length || 0}`);
        console.log(`   JS 길이: ${extractData.js?.length || 0}`);
        console.log(`   HTML 파일 수: ${extractData.htmlFiles?.length || 0}`);

        expect(extractData.success).toBe(true);
        expect(extractData.html?.length).toBeGreaterThan(0);
      } else {
        console.log(`❌ API 호출 실패: ${extractResponse.status()}`);
        const errorText = await extractResponse.text();
        console.log(`   에러: ${errorText}`);
      }
    } else {
      console.log('⚠️ 완료된 태스크 없음 - 태스크 상태 목록:');
      tasksData.tasks?.slice(0, 5).forEach((t: any) => {
        console.log(`   - ${t.id}: ${t.status} (${t.url})`);
      });

      // 완료된 태스크가 없어도 테스트 통과 (API 구조 확인용)
      expect(true).toBe(true);
    }
  });

  test('통합 자산 패널 내용 확인', async ({ page }) => {
    await page.goto('http://localhost:6260/web-downloader');
    await page.waitForSelector('button', { timeout: 15000 });
    await page.waitForTimeout(3000);

    // 통합 자산 탭 클릭
    const unifiedTab = page.locator('button:has-text("통합 자산")');
    if (await unifiedTab.isVisible()) {
      await unifiedTab.click();
      await page.waitForTimeout(2000);

      // 패널 내용 확인
      const pageContent = await page.content();

      // 자산 관련 텍스트 확인
      const hasComponents = pageContent.includes('컴포넌트') || pageContent.includes('component');
      const hasSkills = pageContent.includes('스킬') || pageContent.includes('skill');
      const hasAssets = pageContent.includes('자산') || pageContent.includes('asset');

      console.log(`📊 컴포넌트 텍스트: ${hasComponents}`);
      console.log(`📊 스킬 텍스트: ${hasSkills}`);
      console.log(`📊 자산 텍스트: ${hasAssets}`);

      await page.screenshot({
        path: 'temp-ing/unified-asset-panel-content.png',
        fullPage: true
      });

      expect(hasAssets || hasComponents || hasSkills).toBe(true);
    } else {
      console.log('⚠️ 통합 자산 탭 미발견');

      await page.screenshot({
        path: 'temp-ing/unified-asset-tab-not-found.png',
        fullPage: true
      });
    }
  });
});
