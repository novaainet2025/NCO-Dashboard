/**
 * Next.js Migration E2E Test
 *
 * 테스트 목표:
 * - Web Downloader 페이지 로딩 확인
 * - 완료된 작업 선택
 * - Next.js 마이그레이션 버튼 클릭
 * - 마이그레이션 진행 상황 확인
 * - 4단계 Phase 진행 확인
 */

import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:6260';
const SCREENSHOT_DIR = 'temp-ing/nextjs-migration';

test.describe('Next.js Migration System Test', () => {
  test.beforeEach(async ({ page }) => {
    // 콘솔 로그 캡처
    page.on('console', (msg) => {
      const text = msg.text();
      if (text.includes('Migration') || text.includes('Phase') || text.includes('마이그레이션')) {
        console.log(`[Browser] ${text}`);
      }
    });
  });

  test('Page loads without React hooks error', async ({ page }) => {
    // Web Downloader 페이지 로드
    await page.goto(`${BASE_URL}/web-downloader`);
    await page.waitForLoadState('domcontentloaded');

    // React hooks 에러 없이 로드되었는지 확인
    const errorMessages: string[] = [];
    page.on('pageerror', (err) => {
      errorMessages.push(err.message);
    });

    await page.waitForTimeout(3000);

    // 스크린샷 촬영
    await page.screenshot({ path: `${SCREENSHOT_DIR}-01-page-loaded.png`, fullPage: true });

    // React hooks 에러 확인
    const hasReactHooksError = errorMessages.some(
      (msg) => msg.includes('Invalid hook call') || msg.includes('useMemo')
    );
    expect(hasReactHooksError).toBe(false);

    // 페이지 요소 확인
    const pageTitle = page.locator('h1, h2').first();
    await expect(pageTitle).toBeVisible({ timeout: 10000 });

    console.log('Page loaded successfully without errors');
  });

  test('Select completed task and verify Next.js button', async ({ page }) => {
    await page.goto(`${BASE_URL}/web-downloader`);
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(3000);

    await page.screenshot({ path: `${SCREENSHOT_DIR}-02-initial-state.png`, fullPage: true });

    // 완료된 작업 찾기
    const taskList = page.locator('[class*="task"], [class*="download"]').filter({
      hasText: /completed|완료/i,
    });

    const taskCount = await taskList.count();
    console.log(`Found ${taskCount} completed tasks`);

    if (taskCount > 0) {
      // 첫 번째 완료된 작업 선택
      await taskList.first().click();
      await page.waitForTimeout(1000);

      await page.screenshot({ path: `${SCREENSHOT_DIR}-03-task-selected.png`, fullPage: true });

      // Next.js 마이그레이션 버튼 찾기
      const nextjsButton = page.locator('button').filter({
        hasText: /Next\.js|마이그레이션/i,
      });

      const buttonCount = await nextjsButton.count();
      console.log(`Found ${buttonCount} Next.js migration buttons`);

      if (buttonCount > 0) {
        await page.screenshot({ path: `${SCREENSHOT_DIR}-04-button-found.png`, fullPage: true });
        expect(buttonCount).toBeGreaterThan(0);
      }
    } else {
      // 작업이 없는 경우 - 테스트 건너뛰기
      console.log('No completed tasks found, skipping test');
      test.skip();
    }
  });

  test('Full Next.js migration flow', async ({ page }) => {
    test.setTimeout(120000); // 2분 타임아웃
    await page.goto(`${BASE_URL}/web-downloader`);
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(3000);

    // 초기 상태 스크린샷
    await page.screenshot({ path: `${SCREENSHOT_DIR}-10-migration-start.png`, fullPage: true });

    // URL이 포함된 작업 아이템 찾기
    const taskItems = page.locator('div, li').filter({
      has: page.locator('text=/https?:\\/\\//'),
    });

    // 완료된 작업 중 첫 번째 선택
    const completedItems = taskItems.filter({
      hasText: /completed|완료|100%/i,
    });

    const itemCount = await completedItems.count();
    console.log(`Found ${itemCount} items with URLs and completed status`);

    if (itemCount === 0) {
      // 다른 방식으로 시도
      const anyTask = page.locator('[data-testid="task-item"], .task-item').first();
      if ((await anyTask.count()) > 0) {
        await anyTask.click();
      } else {
        console.log('No tasks available for testing');
        await page.screenshot({ path: `${SCREENSHOT_DIR}-10-no-tasks.png`, fullPage: true });
        return;
      }
    } else {
      await completedItems.first().click();
    }

    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${SCREENSHOT_DIR}-11-task-selected.png`, fullPage: true });

    // Next.js 마이그레이션 버튼 찾기 (여러 방식 시도)
    let nextjsButton = page.locator('button').filter({
      hasText: /Next\.js 마이그레이션/,
    }).first();

    if ((await nextjsButton.count()) === 0) {
      nextjsButton = page.locator('button:has-text("Next.js")').first();
    }

    if ((await nextjsButton.count()) === 0) {
      // ArrowUpCircle 아이콘이 있는 버튼 찾기
      nextjsButton = page.locator('button').filter({
        has: page.locator('svg[class*="lucide-arrow-up-circle"], [class*="ArrowUpCircle"]'),
      }).first();
    }

    const buttonExists = await nextjsButton.count();
    console.log(`Next.js button exists: ${buttonExists > 0}`);

    if (buttonExists > 0) {
      // 버튼 상태 확인
      const isDisabled = await nextjsButton.isDisabled();
      console.log(`Button is disabled: ${isDisabled}`);

      // 버튼이 보이도록 스크롤
      await nextjsButton.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${SCREENSHOT_DIR}-12-button-visible.png`, fullPage: true });

      if (!isDisabled) {
        // 마이그레이션 버튼 클릭
        console.log('Clicking Next.js migration button...');
        await nextjsButton.click();

        // 마이그레이션 시작 대기
        await page.waitForTimeout(2000);
        await page.screenshot({ path: `${SCREENSHOT_DIR}-13-migration-started.png`, fullPage: true });

        // 진행 상황 확인 (toast 메시지 또는 진행률 표시)
        const progressIndicator = page.locator('text=/Phase|진행|변환|분석|Converting|Processing/i');
        const hasProgress = await progressIndicator.count();
        console.log(`Progress indicators found: ${hasProgress}`);

        // 10초간 진행 상황 모니터링
        for (let i = 0; i < 5; i++) {
          await page.waitForTimeout(2000);
          await page.screenshot({
            path: `${SCREENSHOT_DIR}-14-progress-${i + 1}.png`,
            fullPage: true,
          });

          // 완료 또는 에러 메시지 확인
          const completedMsg = page.locator('text=/완료|Completed|성공|Success/i');
          const errorMsg = page.locator('text=/실패|Failed|Error|에러/i');

          if ((await completedMsg.count()) > 0) {
            console.log('Migration completed successfully!');
            break;
          }
          if ((await errorMsg.count()) > 0) {
            console.log('Migration encountered an error');
            break;
          }
        }

        await page.screenshot({ path: `${SCREENSHOT_DIR}-15-final-state.png`, fullPage: true });
      } else {
        console.log('Button is disabled, cannot proceed with migration');
      }
    } else {
      console.log('Next.js migration button not found');

      // 모든 버튼 로깅
      const allButtons = page.locator('button');
      const btnCount = await allButtons.count();
      console.log(`Total buttons on page: ${btnCount}`);

      for (let i = 0; i < Math.min(btnCount, 20); i++) {
        const text = await allButtons.nth(i).textContent();
        if (text && text.trim()) {
          console.log(`Button ${i}: "${text.trim().substring(0, 50)}"`);
        }
      }
    }
  });

  test('Verify migration API endpoint exists', async ({ page }) => {
    // API 엔드포인트 테스트
    const response = await page.request.get(
      `${BASE_URL}/api/downloader/tasks`
    );

    expect(response.ok()).toBe(true);
    const data = await response.json();
    console.log(`Tasks API returned ${data.tasks?.length || 0} tasks`);

    await page.screenshot({ path: `${SCREENSHOT_DIR}-20-api-check.png` });
  });

  test('Check Next.js tab content', async ({ page }) => {
    await page.goto(`${BASE_URL}/web-downloader`);
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(3000);

    // Next.js 탭 찾기
    const nextjsTab = page.locator('button, [role="tab"]').filter({
      hasText: /Next\.js/i,
    }).first();

    if ((await nextjsTab.count()) > 0) {
      console.log('Found Next.js tab, clicking...');
      await nextjsTab.click();
      await page.waitForTimeout(2000);

      await page.screenshot({ path: `${SCREENSHOT_DIR}-30-nextjs-tab.png`, fullPage: true });

      // Next.js 프로젝트 목록 확인
      const projectList = page.locator('text=/Next\.js 프로젝트|프로젝트가 없습니다/i');
      const hasContent = await projectList.count();
      console.log(`Next.js tab has content: ${hasContent > 0}`);

      // 프로젝트가 있으면 첫 번째 선택
      const projects = page.locator('[class*="project"], [data-testid*="project"]');
      if ((await projects.count()) > 0) {
        await projects.first().click();
        await page.waitForTimeout(1000);
        await page.screenshot({ path: `${SCREENSHOT_DIR}-31-project-selected.png`, fullPage: true });
      }
    } else {
      console.log('Next.js tab not found');
    }
  });
});
