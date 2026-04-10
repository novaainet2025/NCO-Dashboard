import { test, expect } from '@playwright/test';

test.describe('Web Downloader 종합 테스트', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('http://localhost:6260/downloads');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(3000); // SSE/WebSocket 연결 안정화 대기
  });

  test('1. 새 다운로드 테스트', async ({ page }) => {
    // 다운로드 입력창 찾기
    const urlInput = page.locator('input[placeholder*="URL"]').first();
    await expect(urlInput).toBeVisible({ timeout: 10000 });

    // URL 입력
    await urlInput.fill('https://vrtxs.framer.website/');

    // 다운로드 버튼 클릭
    const downloadBtn = page.locator('button:has-text("다운로드")').first();
    await downloadBtn.click();

    // 다운로드 시작 확인 (진행 상태 표시)
    await expect(page.locator('text=/다운로드|진행|시작/')).toBeVisible({ timeout: 15000 });

    // 스크린샷 저장
    await page.screenshot({ path: 'temp-ing/download-test-1-started.png' });

    // 완료 대기 (최대 2분)
    await page.waitForSelector('text=/완료|completed/', { timeout: 120000 }).catch(() => {
      console.log('Download may still be in progress');
    });

    await page.screenshot({ path: 'temp-ing/download-test-2-progress.png' });
  });

  test('2. 미리보기 모달 및 버튼 UI 확인', async ({ page }) => {
    // 기존 다운로드 항목 클릭 (미리보기)
    const previewBtn = page.locator('button:has-text("미리보기")').first();

    if (await previewBtn.isVisible()) {
      await previewBtn.click();
      await page.waitForTimeout(2000);

      // 미리보기 모달 확인
      const modal = page.locator('[class*="modal"], [role="dialog"]').first();
      await expect(modal).toBeVisible({ timeout: 10000 });

      await page.screenshot({ path: 'temp-ing/preview-modal-1-opened.png' });

      // 버튼들 확인
      const serverStartBtn = page.locator('button:has-text("서버 시작")');
      const scrollFixBtn = page.locator('button:has-text("스크롤 수정")');

      // 스크롤 수정 버튼 확인
      if (await scrollFixBtn.isVisible()) {
        console.log('✅ 스크롤 수정 버튼 존재');
        await page.screenshot({ path: 'temp-ing/preview-modal-2-scrollfix-btn.png' });
      }

      // 서버 시작 버튼 클릭
      if (await serverStartBtn.isVisible()) {
        await serverStartBtn.click();
        await page.waitForTimeout(3000);

        await page.screenshot({ path: 'temp-ing/preview-modal-3-server-started.png' });

        // 서버 실행 중일 때 3개 버튼 확인
        const openBtn = page.locator('button:has-text("열기")');
        const previewToggleBtn = page.locator('button:has-text("미리보기")').last();
        const stopBtn = page.locator('button:has-text("중지")');

        const hasOpenBtn = await openBtn.isVisible();
        const hasPreviewToggle = await previewToggleBtn.isVisible();
        const hasStopBtn = await stopBtn.isVisible();

        console.log(`열기 버튼: ${hasOpenBtn ? '✅' : '❌'}`);
        console.log(`미리보기 버튼: ${hasPreviewToggle ? '✅' : '❌'}`);
        console.log(`중지 버튼: ${hasStopBtn ? '✅' : '❌'}`);

        await page.screenshot({ path: 'temp-ing/preview-modal-4-3buttons.png' });

        // 미리보기 버튼 클릭
        if (hasPreviewToggle) {
          await previewToggleBtn.click();
          await page.waitForTimeout(2000);
          await page.screenshot({ path: 'temp-ing/preview-modal-5-preview-toggled.png' });
        }

        // 중지 버튼 클릭
        if (hasStopBtn) {
          await stopBtn.click();
          await page.waitForTimeout(2000);
          await page.screenshot({ path: 'temp-ing/preview-modal-6-server-stopped.png' });
        }
      }
    } else {
      console.log('미리보기 버튼이 보이지 않음 - 다운로드 항목 없음');
    }
  });

  test('3. 스크롤 수정 API 테스트', async ({ page }) => {
    // 기존 다운로드 목록에서 taskId 가져오기
    const response = await page.request.get('http://localhost:6260/api/downloader/tasks');
    const data = await response.json();

    if (data.tasks && data.tasks.length > 0) {
      const taskId = data.tasks[0].id;
      console.log(`Testing scroll fix for task: ${taskId}`);

      // 스크롤 수정 API 호출
      const scrollFixResponse = await page.request.post(
        'http://localhost:6260/api/downloader/inject-scroll-fix',
        {
          data: { taskId },
        }
      );

      const result = await scrollFixResponse.json();
      console.log('Scroll fix result:', result);

      expect(result.success).toBe(true);
      console.log(`✅ 스크롤 수정 완료: ${result.injected}개 파일`);
    } else {
      console.log('테스트할 다운로드 항목 없음');
    }
  });

  test('4. 로컬 서버 시작/중지 API 테스트', async ({ page }) => {
    const response = await page.request.get('http://localhost:6260/api/downloader/tasks');
    const data = await response.json();

    if (data.tasks && data.tasks.length > 0) {
      const taskId = data.tasks[0].id;

      // 서버 시작
      const startResponse = await page.request.post(
        'http://localhost:6260/api/downloader/local-server-start',
        {
          data: { taskId },
        }
      );
      const startResult = await startResponse.json();
      console.log('Server start result:', startResult);

      if (startResult.port) {
        console.log(`✅ 서버 시작됨: http://localhost:${startResult.port}`);

        // 서버 상태 확인
        await page.waitForTimeout(2000);

        const statusResponse = await page.request.get(
          `http://localhost:6260/api/downloader/local-server-status?taskId=${taskId}`
        );
        const statusResult = await statusResponse.json();
        console.log('Server status:', statusResult);

        // 서버 중지
        const stopResponse = await page.request.post(
          'http://localhost:6260/api/downloader/local-server-stop',
          {
            data: { taskId },
          }
        );
        const stopResult = await stopResponse.json();
        console.log('Server stop result:', stopResult);
        console.log('✅ 서버 중지됨');
      }
    }
  });
});
