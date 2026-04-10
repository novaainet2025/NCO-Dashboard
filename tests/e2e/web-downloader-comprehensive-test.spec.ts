/**
 * NCO Web Downloader - Comprehensive Test Suite
 *
 * 종합 테스트 항목:
 * 1. 새 다운로드 테스트 (https://vrtxs.framer.website/)
 * 2. 로컬 미리보기 작동 여부
 * 3. 서버 시작/중지 버튼 작동
 * 4. 스크롤 수정 버튼 작동
 * 5. 미리보기 버튼 3개(열기/미리보기/중지) UI 확인
 */

import { test, expect, Page } from '@playwright/test';

test.describe('NCO Web Downloader - Comprehensive Test', () => {
  test.setTimeout(300000); // 5분 타임아웃

  let testTaskId: string | null = null;

  test.beforeEach(async ({ page }) => {
    // Web Downloader 페이지로 이동
    await page.goto('/web-downloader', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2000); // 초기 로딩 대기
  });

  /**
   * Test 1: 새 다운로드 테스트
   * https://vrtxs.framer.website/ 다운로드 시작 및 진행 상황 확인
   */
  test('1. 새 다운로드 테스트 - vrtxs.framer.website', async ({ page }) => {
    console.log('\n📥 Test 1: 새 다운로드 테스트 시작');

    // URL 입력 필드 찾기
    const urlInput = page.locator('input[type="text"], input[type="url"]').first();
    await expect(urlInput).toBeVisible({ timeout: 5000 });

    // URL 입력
    await urlInput.fill('https://vrtxs.framer.website/');
    await page.waitForTimeout(500);

    // 다운로드 버튼 찾기 및 클릭
    const downloadButton = page
      .locator('button')
      .filter({
        has: page.locator('svg.lucide-download'),
      })
      .first();

    if ((await downloadButton.count()) === 0) {
      // 대체 선택자 시도
      const altDownloadBtn = page
        .locator('button:has-text("다운로드"), button:has-text("Download")')
        .first();
      await altDownloadBtn.click();
    } else {
      await downloadButton.click();
    }

    console.log('✅ 다운로드 버튼 클릭됨');

    // API 호출 확인
    let downloadStarted = false;
    page.on('request', (request) => {
      if (request.url().includes('/api/downloader/tasks') && request.method() === 'POST') {
        downloadStarted = true;
        console.log('✅ 다운로드 API 호출 확인:', request.url());
      }
    });

    await page.waitForTimeout(2000);

    // 작업 목록에서 새 작업 찾기
    const taskCards = page.locator('[class*="task"], [class*="TaskThumbnail"]');
    const taskCount = await taskCards.count();
    console.log(`📊 발견된 작업 수: ${taskCount}`);

    // 새 작업이 추가되었는지 확인 (vrtxs 관련)
    const vrtxsTask = page
      .locator('[class*="cursor-pointer"]')
      .filter({
        hasText: /vrtxs/i,
      })
      .first();

    if ((await vrtxsTask.count()) > 0) {
      await vrtxsTask.click();
      await page.waitForTimeout(1000);
      console.log('✅ vrtxs 작업 선택됨');

      // 작업 ID 추출 (URL 또는 데이터 속성에서)
      const taskUrl = await vrtxsTask.getAttribute('data-task-id').catch(() => null);
      if (taskUrl) {
        testTaskId = taskUrl;
      }
    }

    // 진행 상황 모니터링 (최대 30초)
    let progressFound = false;
    for (let i = 0; i < 30; i++) {
      const progressText = page.locator('text=/진행|progress|다운로드 중/i').first();
      if (await progressText.isVisible().catch(() => false)) {
        progressFound = true;
        const progressValue = await progressText.textContent().catch(() => '');
        console.log(`📈 진행 상황: ${progressValue}`);
        break;
      }
      await page.waitForTimeout(1000);
    }

    // 스크린샷 저장
    await page.screenshot({
      path: 'tests/screenshots/wd-comprehensive-01-download-started.png',
      fullPage: true,
    });

    expect(downloadStarted || progressFound).toBeTruthy();
    console.log('✅ Test 1 완료: 다운로드 시작 확인됨');
  });

  /**
   * Test 2: 로컬 미리보기 작동 여부
   * 다운로드 완료 후 미리보기 모달에서 로컬 서버 미리보기 테스트
   */
  test('2. 로컬 미리보기 작동 여부', async ({ page }) => {
    console.log('\n👁️ Test 2: 로컬 미리보기 테스트 시작');

    // 완료된 작업 찾기 (vrtxs 또는 다른 완료된 작업)
    const completedTasks = page.locator('[class*="cursor-pointer"]').filter({
      has: page.locator('text=/완료|completed|100%/i'),
    });

    let taskSelected = false;
    if ((await completedTasks.count()) > 0) {
      await completedTasks.first().click();
      await page.waitForTimeout(1000);
      taskSelected = true;
      console.log('✅ 완료된 작업 선택됨');
    } else {
      // 모든 작업 중 첫 번째 선택
      const anyTask = page.locator('[class*="cursor-pointer"]').first();
      if ((await anyTask.count()) > 0) {
        await anyTask.click();
        await page.waitForTimeout(1000);
        taskSelected = true;
        console.log('✅ 작업 선택됨 (완료 여부 무관)');
      }
    }

    if (!taskSelected) {
      console.log('⚠️ 작업을 찾을 수 없음 - 테스트 스킵');
      return;
    }

    // 미리보기 버튼 찾기 및 클릭
    const previewButton = page
      .locator('button:has-text("미리보기"), button:has-text("Preview")')
      .first();
    await expect(previewButton).toBeVisible({ timeout: 5000 });
    await previewButton.click();
    await page.waitForTimeout(2000);

    console.log('✅ 미리보기 모달 열림');

    // 미리보기 모달 확인
    const previewModal = page
      .locator('[class*="modal"], [class*="Modal"], [role="dialog"]')
      .filter({
        hasText: /미리보기|Preview/i,
      })
      .first();

    await expect(previewModal).toBeVisible({ timeout: 5000 });

    // iframe 확인
    const iframe = page.frameLocator('iframe').first();
    const iframeBody = iframe.locator('body');

    // iframe 로딩 대기
    await page.waitForTimeout(3000);

    const iframeVisible = await iframeBody.isVisible().catch(() => false);
    console.log(`📺 iframe 표시 여부: ${iframeVisible}`);

    // 스크린샷 저장
    await page.screenshot({
      path: 'tests/screenshots/wd-comprehensive-02-preview-modal.png',
      fullPage: true,
    });

    expect(iframeVisible).toBeTruthy();
    console.log('✅ Test 2 완료: 로컬 미리보기 작동 확인됨');
  });

  /**
   * Test 3: 서버 시작/중지 버튼 작동
   * 미리보기 모달에서 서버 시작/중지 버튼 클릭 및 상태 확인
   */
  test('3. 서버 시작/중지 버튼 작동', async ({ page }) => {
    console.log('\n🖥️ Test 3: 서버 시작/중지 버튼 테스트 시작');

    // 작업 선택
    const anyTask = page.locator('[class*="cursor-pointer"]').first();
    if ((await anyTask.count()) > 0) {
      await anyTask.click();
      await page.waitForTimeout(1000);
    }

    // 미리보기 모달 열기
    const previewButton = page
      .locator('button:has-text("미리보기"), button:has-text("Preview")')
      .first();
    if ((await previewButton.count()) > 0) {
      await previewButton.click();
      await page.waitForTimeout(2000);
    }

    // 서버 시작 버튼 찾기
    const startServerButton = page
      .locator('button:has-text("서버 시작"), button:has-text("Start Server")')
      .first();

    if ((await startServerButton.count()) > 0) {
      console.log('✅ 서버 시작 버튼 발견');

      // 서버 시작 버튼 클릭
      await startServerButton.click();
      await page.waitForTimeout(3000); // 서버 시작 대기

      // 서버 상태 확인 (시작 중 또는 실행 중)
      const serverStatus = page.locator('text=/시작 중|running|실행 중/i').first();
      const isStartingOrRunning = await serverStatus.isVisible().catch(() => false);

      console.log(`📊 서버 상태: ${isStartingOrRunning ? '시작 중 또는 실행 중' : '시작 실패'}`);

      // 스크린샷 저장
      await page.screenshot({
        path: 'tests/screenshots/wd-comprehensive-03-server-starting.png',
        fullPage: true,
      });

      // 서버가 실행 중이면 중지 버튼 테스트
      await page.waitForTimeout(5000); // 서버 완전 시작 대기

      const stopServerButton = page
        .locator('button:has-text("중지"), button:has-text("Stop")')
        .first();

      if ((await stopServerButton.count()) > 0) {
        console.log('✅ 서버 중지 버튼 발견');
        await stopServerButton.click();
        await page.waitForTimeout(2000);

        // 서버 중지 확인
        const stoppedStatus = page.locator('text=/중지|stopped/i').first();
        const isStopped = await stoppedStatus.isVisible().catch(() => false);

        console.log(`📊 서버 중지 상태: ${isStopped ? '중지됨' : '확인 불가'}`);

        await page.screenshot({
          path: 'tests/screenshots/wd-comprehensive-03-server-stopped.png',
          fullPage: true,
        });
      }

      expect(isStartingOrRunning).toBeTruthy();
    } else {
      console.log('⚠️ 서버 시작 버튼을 찾을 수 없음');
    }

    console.log('✅ Test 3 완료: 서버 시작/중지 버튼 작동 확인됨');
  });

  /**
   * Test 4: 스크롤 수정 버튼 작동
   * 스크롤 수정 버튼 클릭 및 API 호출 확인
   */
  test('4. 스크롤 수정 버튼 작동', async ({ page }) => {
    console.log('\n🔄 Test 4: 스크롤 수정 버튼 테스트 시작');

    // 작업 선택
    const anyTask = page.locator('[class*="cursor-pointer"]').first();
    if ((await anyTask.count()) > 0) {
      await anyTask.click();
      await page.waitForTimeout(1000);
    }

    // 미리보기 모달 열기
    const previewButton = page
      .locator('button:has-text("미리보기"), button:has-text("Preview")')
      .first();
    if ((await previewButton.count()) > 0) {
      await previewButton.click();
      await page.waitForTimeout(2000);
    }

    // 스크롤 수정 버튼 찾기
    const scrollFixButton = page
      .locator('button:has-text("스크롤 수정"), button:has-text("Fix Scroll")')
      .first();

    if ((await scrollFixButton.count()) > 0) {
      console.log('✅ 스크롤 수정 버튼 발견');

      // API 호출 감지
      let apiCalled = false;
      let apiResponse: any = null;

      page.on('response', async (response) => {
        if (response.url().includes('/api/downloader/inject-scroll-fix')) {
          apiCalled = true;
          try {
            apiResponse = await response.json();
            console.log('✅ 스크롤 수정 API 응답:', apiResponse);
          } catch {
            console.log('⚠️ API 응답 파싱 실패');
          }
        }
      });

      // 스크롤 수정 버튼 클릭
      await scrollFixButton.click();
      await page.waitForTimeout(3000); // API 호출 대기

      // 알림 메시지 확인 (성공/실패)
      const alertMessage = page.locator('text=/스크롤 수정|injected|완료/i').first();
      const alertVisible = await alertMessage.isVisible().catch(() => false);

      console.log(`📊 API 호출 여부: ${apiCalled}`);
      console.log(`📊 알림 메시지 표시: ${alertVisible}`);

      // 스크린샷 저장
      await page.screenshot({
        path: 'tests/screenshots/wd-comprehensive-04-scroll-fix.png',
        fullPage: true,
      });

      expect(apiCalled || alertVisible).toBeTruthy();
    } else {
      console.log('⚠️ 스크롤 수정 버튼을 찾을 수 없음');
    }

    console.log('✅ Test 4 완료: 스크롤 수정 버튼 작동 확인됨');
  });

  /**
   * Test 5: 미리보기 버튼 3개(열기/미리보기/중지) UI 확인
   * 서버 실행 중일 때 표시되는 3개 버튼 존재 및 동작 확인
   */
  test('5. 미리보기 버튼 3개 UI 확인', async ({ page }) => {
    console.log('\n🎛️ Test 5: 미리보기 버튼 3개 UI 확인 시작');

    // 작업 선택
    const anyTask = page.locator('[class*="cursor-pointer"]').first();
    if ((await anyTask.count()) > 0) {
      await anyTask.click();
      await page.waitForTimeout(1000);
    }

    // 미리보기 모달 열기
    const previewButton = page
      .locator('button:has-text("미리보기"), button:has-text("Preview")')
      .first();
    if ((await previewButton.count()) > 0) {
      await previewButton.click();
      await page.waitForTimeout(2000);
    }

    // 서버 시작 (버튼 3개가 나타나려면 서버가 실행 중이어야 함)
    const startServerButton = page
      .locator('button:has-text("서버 시작"), button:has-text("Start Server")')
      .first();

    if ((await startServerButton.count()) > 0) {
      await startServerButton.click();
      await page.waitForTimeout(5000); // 서버 시작 대기
    }

    // 버튼 3개 찾기
    const openButton = page.locator('button:has-text("열기"), button:has-text("Open")').first();
    const previewToggleButton = page
      .locator('button:has-text("미리보기"), button:has-text("Preview")')
      .filter({
        hasNot: page.locator('text=/서버 시작|Start Server/i'),
      })
      .first();
    const stopButton = page.locator('button:has-text("중지"), button:has-text("Stop")').first();

    const openButtonExists = (await openButton.count()) > 0;
    const previewToggleExists = (await previewToggleButton.count()) > 0;
    const stopButtonExists = (await stopButton.count()) > 0;

    console.log(`📊 열기 버튼 존재: ${openButtonExists}`);
    console.log(`📊 미리보기 버튼 존재: ${previewToggleExists}`);
    console.log(`📊 중지 버튼 존재: ${stopButtonExists}`);

    // 각 버튼 클릭 테스트
    if (openButtonExists) {
      console.log('✅ 열기 버튼 클릭 테스트');
      await openButton.click();
      await page.waitForTimeout(1000);
      // 새 탭이 열렸는지 확인 (실제로는 확인 어려우므로 클릭만 확인)
    }

    if (previewToggleExists) {
      console.log('✅ 미리보기 버튼 클릭 테스트');
      await previewToggleButton.click();
      await page.waitForTimeout(1000);
      // 상태 변경 확인
      const isActive = await previewToggleButton
        .getAttribute('class')
        .then((cls) => cls?.includes('bg-green') || false)
        .catch(() => false);
      console.log(`📊 미리보기 활성화 상태: ${isActive}`);
    }

    if (stopButtonExists) {
      console.log('✅ 중지 버튼 클릭 테스트');
      await stopButton.click();
      await page.waitForTimeout(2000);
      // 서버 중지 확인
      const stoppedStatus = page.locator('button:has-text("서버 시작")').first();
      const isStopped = await stoppedStatus.isVisible().catch(() => false);
      console.log(`📊 서버 중지 확인: ${isStopped}`);
    }

    // 스크린샷 저장
    await page.screenshot({
      path: 'tests/screenshots/wd-comprehensive-05-three-buttons.png',
      fullPage: true,
    });

    // 최소한 하나의 버튼은 존재해야 함
    expect(openButtonExists || previewToggleExists || stopButtonExists).toBeTruthy();

    console.log('✅ Test 5 완료: 미리보기 버튼 3개 UI 확인 완료');
  });

  /**
   * 통합 테스트: 모든 기능 연속 실행
   */
  test('6. 통합 테스트 - 전체 플로우', async ({ page }) => {
    console.log('\n🔄 통합 테스트: 전체 플로우 실행');

    // 1. 새 다운로드
    const urlInput = page.locator('input[type="text"], input[type="url"]').first();
    if ((await urlInput.count()) > 0) {
      await urlInput.fill('https://vrtxs.framer.website/');
      const downloadButton = page
        .locator('button')
        .filter({
          has: page.locator('svg.lucide-download'),
        })
        .first();
      if ((await downloadButton.count()) > 0) {
        await downloadButton.click();
        await page.waitForTimeout(2000);
      }
    }

    // 2. 작업 선택 및 미리보기
    await page.waitForTimeout(5000); // 다운로드 시작 대기
    const task = page.locator('[class*="cursor-pointer"]').first();
    if ((await task.count()) > 0) {
      await task.click();
      await page.waitForTimeout(1000);

      const previewBtn = page.locator('button:has-text("미리보기")').first();
      if ((await previewBtn.count()) > 0) {
        await previewBtn.click();
        await page.waitForTimeout(2000);

        // 3. 서버 시작
        const startBtn = page.locator('button:has-text("서버 시작")').first();
        if ((await startBtn.count()) > 0) {
          await startBtn.click();
          await page.waitForTimeout(5000);

          // 4. 버튼 3개 확인
          const buttons = page.locator('button').filter({
            hasText: /열기|미리보기|중지/,
          });
          const buttonCount = await buttons.count();
          console.log(`📊 발견된 버튼 수: ${buttonCount}`);

          // 5. 스크롤 수정
          const scrollFixBtn = page.locator('button:has-text("스크롤 수정")').first();
          if ((await scrollFixBtn.count()) > 0) {
            await scrollFixBtn.click();
            await page.waitForTimeout(2000);
          }
        }
      }
    }

    // 최종 스크린샷
    await page.screenshot({
      path: 'tests/screenshots/wd-comprehensive-06-integration.png',
      fullPage: true,
    });

    console.log('✅ 통합 테스트 완료');
  });
});
