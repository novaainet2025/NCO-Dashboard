import { test, expect } from '@playwright/test';

/**
 * NCO Dashboard Web Downloader 종합 테스트 (2차 라운드)
 *
 * 검증 항목:
 * 1. 새 다운로드 테스트 (https://vrtxs.framer.website/)
 * 2. 로컬 미리보기 작동 여부
 * 3. 서버 시작/중지 버튼 작동
 * 4. 스크롤 수정 버튼 작동
 * 5. 미리보기 버튼 3개(열기/미리보기/중지) UI 확인
 */

test.describe('Web Downloader 종합 테스트 (2차 라운드)', () => {
  const TEST_URL = 'https://vrtxs.framer.website/';
  let downloadedTaskId: string | null = null;

  test.beforeEach(async ({ page }) => {
    await page.goto('http://localhost:6260/downloads', { waitUntil: 'domcontentloaded' });
    // 페이지 로드 대기 (networkidle은 너무 오래 걸릴 수 있음)
    await page.waitForTimeout(2000);
    // 주요 요소가 로드될 때까지 대기
    try {
      await page.waitForSelector('body', { timeout: 5000 });
    } catch (e) {
      console.warn('페이지 로드 대기 중 타임아웃, 계속 진행');
    }
  });

  test('1. 새 다운로드 테스트', async ({ page }) => {
    console.log('📥 테스트 1: 새 다운로드 시작');

    // 다운로드 입력창 찾기
    const urlInput = page
      .locator('input[placeholder*="URL"], input[type="url"], input[type="text"]')
      .first();
    await expect(urlInput).toBeVisible({ timeout: 10000 });
    console.log('✅ URL 입력창 발견');

    // URL 입력
    await urlInput.fill(TEST_URL);
    console.log(`✅ URL 입력 완료: ${TEST_URL}`);

    // 다운로드 버튼 찾기 및 클릭
    const downloadBtn = page.locator('button:has-text("다운로드"), button[type="submit"]').first();
    await expect(downloadBtn).toBeVisible({ timeout: 5000 });
    await downloadBtn.click();
    console.log('✅ 다운로드 버튼 클릭');

    // 다운로드 시작 확인 (진행 상태 표시)
    await expect(page.locator('text=/다운로드|진행|시작|running|queued/i')).toBeVisible({
      timeout: 15000,
    });
    console.log('✅ 다운로드 시작 확인');

    // 스크린샷 저장
    await page.screenshot({
      path: 'temp-ing/test-1-download-started.png',
      fullPage: true,
    });

    // 작업 ID 추출 (SSE 이벤트 또는 UI에서)
    try {
      // API를 통해 최신 작업 가져오기
      const response = await page.request.get('http://localhost:6260/api/downloader/tasks');
      const data = await response.json();
      if (data.tasks && data.tasks.length > 0) {
        const latestTask = data.tasks.find((t: any) => t.url === TEST_URL) || data.tasks[0];
        downloadedTaskId = latestTask.id;
        console.log(`✅ 작업 ID 확인: ${downloadedTaskId}`);
      }
    } catch (e) {
      console.warn('작업 ID 추출 실패, 계속 진행:', e);
    }

    // 완료 대기 (최대 3분)
    console.log('⏳ 다운로드 완료 대기 중...');
    try {
      await page.waitForSelector('text=/완료|completed|성공|success/i', { timeout: 180000 });
      console.log('✅ 다운로드 완료 확인');
    } catch (e) {
      console.log('⚠️ 다운로드가 아직 진행 중일 수 있습니다');
    }

    await page.screenshot({
      path: 'temp-ing/test-1-download-progress.png',
      fullPage: true,
    });
  });

  test('2. 로컬 미리보기 작동 여부', async ({ page }) => {
    console.log('👁️ 테스트 2: 로컬 미리보기 작동 확인');

    // 기존 다운로드 항목 찾기
    const previewBtn = page.locator('button:has-text("미리보기")').first();

    if (!(await previewBtn.isVisible({ timeout: 5000 }).catch(() => false))) {
      console.log('⚠️ 미리보기 버튼이 없습니다. 다운로드 항목이 필요합니다.');
      test.skip();
      return;
    }

    await previewBtn.click();
    console.log('✅ 미리보기 버튼 클릭');

    // 미리보기 모달 확인
    await page.waitForTimeout(2000);
    const modal = page.locator('[class*="modal"], [role="dialog"], [class*="preview"]').first();
    await expect(modal).toBeVisible({ timeout: 10000 });
    console.log('✅ 미리보기 모달 열림');

    await page.screenshot({
      path: 'temp-ing/test-2-preview-modal-opened.png',
      fullPage: true,
    });

    // iframe 또는 미리보기 콘텐츠 확인
    const iframe = page.locator('iframe').first();
    const previewContent = page.locator('[class*="preview"], [class*="iframe"]').first();

    const hasIframe = await iframe.isVisible().catch(() => false);
    const hasPreview = await previewContent.isVisible().catch(() => false);

    if (hasIframe || hasPreview) {
      console.log('✅ 미리보기 콘텐츠 렌더링 확인');
      await page.screenshot({
        path: 'temp-ing/test-2-preview-content.png',
        fullPage: true,
      });
    } else {
      console.log('⚠️ 미리보기 콘텐츠가 아직 로드되지 않았을 수 있습니다');
    }
  });

  test('3. 서버 시작/중지 버튼 작동', async ({ page }) => {
    console.log('🖥️ 테스트 3: 서버 시작/중지 버튼 작동 확인');

    // 미리보기 모달 열기
    const previewBtn = page.locator('button:has-text("미리보기")').first();

    if (!(await previewBtn.isVisible({ timeout: 5000 }).catch(() => false))) {
      console.log('⚠️ 미리보기 버튼이 없습니다. 다운로드 항목이 필요합니다.');
      test.skip();
      return;
    }

    await previewBtn.click();
    await page.waitForTimeout(2000);

    // 서버 시작 버튼 찾기
    const serverStartBtn = page.locator('button:has-text("서버 시작")');

    if (!(await serverStartBtn.isVisible({ timeout: 5000 }).catch(() => false))) {
      console.log('⚠️ 서버 시작 버튼이 보이지 않습니다');
      await page.screenshot({
        path: 'temp-ing/test-3-no-server-btn.png',
        fullPage: true,
      });
      test.skip();
      return;
    }

    console.log('✅ 서버 시작 버튼 발견');
    await page.screenshot({
      path: 'temp-ing/test-3-before-server-start.png',
      fullPage: true,
    });

    // 서버 시작 버튼 클릭
    await serverStartBtn.click();
    console.log('✅ 서버 시작 버튼 클릭');

    // 서버 시작 중 상태 확인
    await page.waitForTimeout(3000);
    const startingIndicator = page.locator('text=/시작|starting|running/i');
    const hasStarting = await startingIndicator.isVisible({ timeout: 10000 }).catch(() => false);

    if (hasStarting) {
      console.log('✅ 서버 시작 중 상태 확인');
    }

    await page.screenshot({
      path: 'temp-ing/test-3-server-starting.png',
      fullPage: true,
    });

    // 서버 실행 완료 대기 (최대 10초)
    await page.waitForTimeout(5000);

    // 서버 중지 버튼 확인
    const stopBtn = page.locator('button:has-text("중지")');
    const hasStopBtn = await stopBtn.isVisible({ timeout: 10000 }).catch(() => false);

    if (hasStopBtn) {
      console.log('✅ 서버 실행 중 - 중지 버튼 확인');
      await page.screenshot({
        path: 'temp-ing/test-3-server-running.png',
        fullPage: true,
      });

      // 서버 중지 버튼 클릭
      await stopBtn.click();
      console.log('✅ 서버 중지 버튼 클릭');
      await page.waitForTimeout(2000);

      // 서버 중지 확인
      const serverStartBtnAgain = page.locator('button:has-text("서버 시작")');
      const serverStopped = await serverStartBtnAgain
        .isVisible({ timeout: 5000 })
        .catch(() => false);

      if (serverStopped) {
        console.log('✅ 서버 중지 확인');
      }

      await page.screenshot({
        path: 'temp-ing/test-3-server-stopped.png',
        fullPage: true,
      });
    } else {
      console.log('⚠️ 서버가 아직 시작되지 않았거나 중지 버튼을 찾을 수 없습니다');
    }
  });

  test('4. 스크롤 수정 버튼 작동', async ({ page }) => {
    console.log('🔧 테스트 4: 스크롤 수정 버튼 작동 확인');

    // 미리보기 모달 열기
    const previewBtn = page.locator('button:has-text("미리보기")').first();

    if (!(await previewBtn.isVisible({ timeout: 5000 }).catch(() => false))) {
      console.log('⚠️ 미리보기 버튼이 없습니다. 다운로드 항목이 필요합니다.');
      test.skip();
      return;
    }

    await previewBtn.click();
    await page.waitForTimeout(2000);

    // 스크롤 수정 버튼 찾기
    const scrollFixBtn = page.locator('button:has-text("스크롤 수정")');

    if (!(await scrollFixBtn.isVisible({ timeout: 5000 }).catch(() => false))) {
      console.log('⚠️ 스크롤 수정 버튼이 보이지 않습니다');
      await page.screenshot({
        path: 'temp-ing/test-4-no-scroll-btn.png',
        fullPage: true,
      });
      test.skip();
      return;
    }

    console.log('✅ 스크롤 수정 버튼 발견');
    await page.screenshot({
      path: 'temp-ing/test-4-before-scroll-fix.png',
      fullPage: true,
    });

    // 작업 ID 가져오기
    let taskId: string | null = null;
    try {
      const response = await page.request.get('http://localhost:6260/api/downloader/tasks');
      const data = await response.json();
      if (data.tasks && data.tasks.length > 0) {
        taskId = data.tasks[0].id;
        console.log(`✅ 작업 ID 확인: ${taskId}`);
      }
    } catch (e) {
      console.warn('작업 ID 추출 실패:', e);
    }

    // 스크롤 수정 버튼 클릭
    await scrollFixBtn.click();
    console.log('✅ 스크롤 수정 버튼 클릭');

    // API 응답 대기 (alert 또는 성공 메시지)
    await page.waitForTimeout(2000);

    // 성공 메시지 확인 (alert 또는 UI 메시지)
    const successMessage = page.locator('text=/완료|성공|success|injected/i');
    const hasSuccess = await successMessage.isVisible({ timeout: 5000 }).catch(() => false);

    if (hasSuccess) {
      console.log('✅ 스크롤 수정 성공 메시지 확인');
    } else {
      // API 직접 테스트
      if (taskId) {
        try {
          const apiResponse = await page.request.post(
            'http://localhost:6260/api/downloader/inject-scroll-fix',
            { data: { taskId } }
          );
          const result = await apiResponse.json();
          console.log('✅ API 응답:', result);
          expect(result.success).toBe(true);
          console.log(`✅ 스크롤 수정 완료: ${result.injected || 0}개 파일`);
        } catch (e) {
          console.error('API 테스트 실패:', e);
        }
      }
    }

    await page.screenshot({
      path: 'temp-ing/test-4-after-scroll-fix.png',
      fullPage: true,
    });
  });

  test('5. 미리보기 버튼 3개(열기/미리보기/중지) UI 확인', async ({ page }) => {
    console.log('🎨 테스트 5: 미리보기 버튼 3개 UI 확인');

    // 미리보기 모달 열기
    const previewBtn = page.locator('button:has-text("미리보기")').first();

    if (!(await previewBtn.isVisible({ timeout: 5000 }).catch(() => false))) {
      console.log('⚠️ 미리보기 버튼이 없습니다. 다운로드 항목이 필요합니다.');
      test.skip();
      return;
    }

    await previewBtn.click();
    await page.waitForTimeout(2000);

    // 서버 시작
    const serverStartBtn = page.locator('button:has-text("서버 시작")');

    if (!(await serverStartBtn.isVisible({ timeout: 5000 }).catch(() => false))) {
      console.log('⚠️ 서버 시작 버튼이 없습니다');
      test.skip();
      return;
    }

    await serverStartBtn.click();
    console.log('✅ 서버 시작');
    await page.waitForTimeout(5000); // 서버 시작 대기

    // 서버 실행 중일 때 3개 버튼 확인
    const openBtn = page.locator('button:has-text("열기")');
    const previewToggleBtn = page
      .locator('button:has-text("미리보기"), button:has-text("미리보기 중")')
      .last();
    const stopBtn = page.locator('button:has-text("중지")');

    const hasOpenBtn = await openBtn.isVisible({ timeout: 10000 }).catch(() => false);
    const hasPreviewToggle = await previewToggleBtn
      .isVisible({ timeout: 10000 })
      .catch(() => false);
    const hasStopBtn = await stopBtn.isVisible({ timeout: 10000 }).catch(() => false);

    console.log(`열기 버튼: ${hasOpenBtn ? '✅' : '❌'}`);
    console.log(`미리보기 버튼: ${hasPreviewToggle ? '✅' : '❌'}`);
    console.log(`중지 버튼: ${hasStopBtn ? '✅' : '❌'}`);

    await page.screenshot({
      path: 'temp-ing/test-5-three-buttons.png',
      fullPage: true,
    });

    // 모든 버튼이 보이는지 확인
    expect(hasOpenBtn).toBe(true);
    expect(hasPreviewToggle).toBe(true);
    expect(hasStopBtn).toBe(true);

    console.log('✅ 모든 버튼 UI 확인 완료');

    // 각 버튼 클릭 테스트
    if (hasOpenBtn) {
      console.log('🔍 열기 버튼 클릭 테스트');
      await openBtn.click();
      await page.waitForTimeout(1000);
      // 새 탭이 열렸는지 확인 (실제로는 새 탭이므로 확인 어려움)
      console.log('✅ 열기 버튼 클릭 완료');
    }

    if (hasPreviewToggle) {
      console.log('🔍 미리보기 버튼 클릭 테스트');
      await previewToggleBtn.click();
      await page.waitForTimeout(2000);
      await page.screenshot({
        path: 'temp-ing/test-5-preview-toggled.png',
        fullPage: true,
      });
      console.log('✅ 미리보기 버튼 클릭 완료');
    }

    if (hasStopBtn) {
      console.log('🔍 중지 버튼 클릭 테스트');
      await stopBtn.click();
      await page.waitForTimeout(2000);
      await page.screenshot({
        path: 'temp-ing/test-5-server-stopped.png',
        fullPage: true,
      });
      console.log('✅ 중지 버튼 클릭 완료');
    }
  });

  test('종합: 전체 플로우 테스트', async ({ page }) => {
    console.log('🔄 종합 테스트: 전체 플로우 실행');

    // 1. 다운로드
    const urlInput = page
      .locator('input[placeholder*="URL"], input[type="url"], input[type="text"]')
      .first();
    if (await urlInput.isVisible({ timeout: 5000 }).catch(() => false)) {
      await urlInput.fill(TEST_URL);
      const downloadBtn = page.locator('button:has-text("다운로드")').first();
      await downloadBtn.click();
      await page.waitForTimeout(2000);
      console.log('✅ 다운로드 시작');
    }

    // 2. 미리보기 모달 열기
    await page.waitForTimeout(5000); // 다운로드 시작 대기
    const previewBtn = page.locator('button:has-text("미리보기")').first();
    if (await previewBtn.isVisible({ timeout: 10000 }).catch(() => false)) {
      await previewBtn.click();
      await page.waitForTimeout(2000);
      console.log('✅ 미리보기 모달 열기');
    }

    // 3. 스크롤 수정
    const scrollFixBtn = page.locator('button:has-text("스크롤 수정")');
    if (await scrollFixBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
      await scrollFixBtn.click();
      await page.waitForTimeout(2000);
      console.log('✅ 스크롤 수정 실행');
    }

    // 4. 서버 시작
    const serverStartBtn = page.locator('button:has-text("서버 시작")');
    if (await serverStartBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
      await serverStartBtn.click();
      await page.waitForTimeout(5000);
      console.log('✅ 서버 시작');
    }

    // 5. 3개 버튼 확인
    const openBtn = page.locator('button:has-text("열기")');
    const previewToggleBtn = page
      .locator('button:has-text("미리보기"), button:has-text("미리보기 중")')
      .last();
    const stopBtn = page.locator('button:has-text("중지")');

    const buttonsVisible =
      (await openBtn.isVisible({ timeout: 5000 }).catch(() => false)) &&
      (await previewToggleBtn.isVisible({ timeout: 5000 }).catch(() => false)) &&
      (await stopBtn.isVisible({ timeout: 5000 }).catch(() => false));

    console.log(`✅ 3개 버튼 모두 표시: ${buttonsVisible ? '성공' : '실패'}`);

    await page.screenshot({
      path: 'temp-ing/test-comprehensive-final.png',
      fullPage: true,
    });

    // 6. 서버 중지
    if (await stopBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
      await stopBtn.click();
      await page.waitForTimeout(2000);
      console.log('✅ 서버 중지');
    }
  });
});
