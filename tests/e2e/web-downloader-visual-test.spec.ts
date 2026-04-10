import { test, expect } from '@playwright/test';

/**
 * Web Downloader - Visual Test
 * 다운로드 및 미리보기 기능 시각적 검증
 */

test.describe('Web Downloader Visual Test', () => {
  test.setTimeout(180000); // 3분 타임아웃

  test('download and preview workflow', async ({ page }) => {
    // 1. Web Downloader 페이지로 이동
    console.log('Step 1: Navigating to Web Downloader page...');
    await page.goto('/web-downloader', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(3000);

    // 스크린샷: 초기 상태
    await page.screenshot({
      path: 'tests/screenshots/wd-visual-01-initial.png',
      fullPage: true,
    });
    console.log('Screenshot: Initial state saved');

    // 2. 기존 작업 확인 또는 새 다운로드 시작
    const existingTasks = page.locator('[class*="cursor-pointer"]').filter({
      hasText: /completed|running|queued/i,
    });

    const taskCount = await existingTasks.count();
    console.log(`Found ${taskCount} existing tasks`);

    if (taskCount > 0) {
      // 첫 번째 완료된 작업 선택
      const completedTask = page
        .locator('[class*="cursor-pointer"]')
        .filter({
          hasText: 'completed',
        })
        .first();

      if ((await completedTask.count()) > 0) {
        console.log('Step 2: Selecting existing completed task...');
        await completedTask.click();
        await page.waitForTimeout(1000);
      } else {
        // 아무 작업이나 선택
        await existingTasks.first().click();
        await page.waitForTimeout(1000);
      }

      // 스크린샷: 작업 선택 후
      await page.screenshot({
        path: 'tests/screenshots/wd-visual-02-task-selected.png',
        fullPage: true,
      });
      console.log('Screenshot: Task selected');
    } else {
      // 새 다운로드 시작
      console.log('Step 2: Starting new download...');

      // URL 입력
      const urlInput = page
        .locator('input[type="url"], input[placeholder*="http"], input[placeholder*="URL"]')
        .first();
      if ((await urlInput.count()) > 0) {
        await urlInput.fill('https://wallettemplate.framer.website/');
        await page.waitForTimeout(500);

        // 다운로드 버튼 클릭
        const downloadBtn = page
          .locator('button:has-text("다운로드"), button:has-text("Download")')
          .first();
        if ((await downloadBtn.count()) > 0) {
          await downloadBtn.click();

          // 다운로드 진행 대기 (최대 60초)
          console.log('Waiting for download to start...');
          await page.waitForTimeout(3000);

          // 스크린샷: 다운로드 진행 중
          await page.screenshot({
            path: 'tests/screenshots/wd-visual-02-downloading.png',
            fullPage: true,
          });
        }
      }
    }

    // 3. 상세 정보 패널 확인
    console.log('Step 3: Checking detail panel...');
    const detailPanel = page.locator('text=상세 정보, text=Detail').first();
    const hasDetailPanel = await detailPanel.isVisible().catch(() => false);
    console.log(`Detail panel visible: ${hasDetailPanel}`);

    // 스크린샷: 상세 패널
    await page.screenshot({
      path: 'tests/screenshots/wd-visual-03-detail-panel.png',
      fullPage: true,
    });

    // 4. 미리보기 버튼 테스트
    console.log('Step 4: Testing preview button...');
    const previewBtn = page
      .locator(
        'button:has-text("미리보기"), button:has-text("Preview"), button[title*="preview"], button[title*="미리보기"]'
      )
      .first();

    if ((await previewBtn.count()) > 0 && (await previewBtn.isVisible())) {
      console.log('Preview button found, clicking...');
      await previewBtn.click();
      await page.waitForTimeout(3000);

      // 스크린샷: 미리보기 열림
      await page.screenshot({
        path: 'tests/screenshots/wd-visual-04-preview-open.png',
        fullPage: true,
      });
      console.log('Screenshot: Preview open');

      // iframe 확인
      const iframe = page.frameLocator('iframe').first();
      try {
        const iframeBody = iframe.locator('body');
        const hasContent = await iframeBody.isVisible({ timeout: 5000 });
        console.log(`iframe has visible content: ${hasContent}`);
      } catch (e) {
        console.log('iframe check failed or not found');
      }
    } else {
      console.log('Preview button not found or not visible');
    }

    // 5. 로컬 서버 미리보기 테스트
    console.log('Step 5: Testing local server preview...');
    const localServerBtn = page
      .locator('button:has-text("로컬 서버"), button:has-text("Local Server")')
      .first();

    if ((await localServerBtn.count()) > 0 && (await localServerBtn.isVisible())) {
      console.log('Local server button found, clicking...');
      await localServerBtn.click();
      await page.waitForTimeout(2000);

      // 스크린샷: 로컬 서버 시작
      await page.screenshot({
        path: 'tests/screenshots/wd-visual-05-local-server.png',
        fullPage: true,
      });
    }

    // 6. 링크 검증 버튼 테스트
    console.log('Step 6: Testing link verification...');
    const verifyLinkBtn = page
      .locator('button:has-text("링크 검증"), button:has-text("Verify")')
      .first();

    if ((await verifyLinkBtn.count()) > 0 && (await verifyLinkBtn.isVisible())) {
      console.log('Link verify button found, clicking...');
      await verifyLinkBtn.click();
      await page.waitForTimeout(3000);

      // 스크린샷: 링크 검증 후
      await page.screenshot({
        path: 'tests/screenshots/wd-visual-06-link-verified.png',
        fullPage: true,
      });
    }

    // 7. 최종 상태 스크린샷
    console.log('Step 7: Taking final screenshot...');
    await page.screenshot({
      path: 'tests/screenshots/wd-visual-07-final.png',
      fullPage: true,
    });

    // 8. 페이지 이동 테스트 (다운로드 지속성 확인)
    console.log('Step 8: Testing navigation persistence...');
    await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(3000);

    // 스크린샷: 대시보드
    await page.screenshot({
      path: 'tests/screenshots/wd-visual-08-after-navigation.png',
      fullPage: true,
    });

    // Web Downloader로 다시 이동
    await page.goto('/web-downloader', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(3000);

    // 스크린샷: 복귀 후 상태
    await page.screenshot({
      path: 'tests/screenshots/wd-visual-09-returned.png',
      fullPage: true,
    });

    console.log('Visual test completed successfully!');
  });
});
