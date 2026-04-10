/**
 * Next.js Migration Real E2E Test
 *
 * 실제 마이그레이션 실행 및 결과 확인
 */

import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:6260';
const SCREENSHOT_DIR = 'temp-ing/migration-real';

test.describe('Real Next.js Migration Test', () => {
  test('Execute Next.js migration on completed download', async ({ page }) => {
    test.setTimeout(180000); // 3분 타임아웃

    // API 요청 모니터링
    const apiCalls: string[] = [];
    page.on('request', (request) => {
      const url = request.url();
      if (url.includes('/api/downloader/')) {
        apiCalls.push(`${request.method()} ${url}`);
        console.log(`[API] ${request.method()} ${url}`);
      }
    });

    // 콘솔 로그 캡처
    page.on('console', (msg) => {
      const text = msg.text();
      if (text.includes('Migration') || text.includes('Phase') || text.includes('마이그레이션') || text.includes('변환')) {
        console.log(`[Console] ${text}`);
      }
    });

    // 1. Web Downloader 페이지 이동
    console.log('Step 1: Going to web-downloader page...');
    await page.goto(`${BASE_URL}/web-downloader`);
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(3000);

    await page.screenshot({ path: `${SCREENSHOT_DIR}-01-initial.png`, fullPage: true });

    // 2. 다운로드 탭이 활성화되어 있는지 확인
    const downloadsTab = page.locator('button, [role="tab"]').filter({
      hasText: /다운로드 작업|Downloads/i,
    }).first();

    if (await downloadsTab.count() > 0) {
      await downloadsTab.click();
      await page.waitForTimeout(1000);
    }

    // 3. 완료된 다운로드 작업 찾기 (녹색 체크마크 또는 completed 텍스트)
    console.log('Step 2: Finding completed download task...');

    // completed 상태 찾기
    const completedTasks = page.locator('div').filter({
      hasText: /completed.*100%|100%.*completed/i,
    });

    let taskCount = await completedTasks.count();
    console.log(`Found ${taskCount} elements with completed status`);

    // URL이 포함된 작업 아이템 찾기
    const taskWithUrl = page.locator('div').filter({
      has: page.locator('text=/https:\\/\\/.*framer/'),
    }).filter({
      hasText: /completed|100%/i,
    }).first();

    if (await taskWithUrl.count() > 0) {
      console.log('Found task with framer URL');
      await taskWithUrl.click();
      await page.waitForTimeout(1000);
    } else {
      // 대안: 첫 번째 작업 아이템 클릭
      const firstTask = page.locator('[class*="cursor-pointer"]').filter({
        has: page.locator('text=/https:\\/\\//'),
      }).first();

      if (await firstTask.count() > 0) {
        await firstTask.click();
        await page.waitForTimeout(1000);
      }
    }

    await page.screenshot({ path: `${SCREENSHOT_DIR}-02-task-selected.png`, fullPage: true });

    // 4. Next.js 마이그레이션 버튼 찾기
    console.log('Step 3: Finding Next.js migration button...');

    // ArrowUpCircle 아이콘이 있는 버튼 (Next.js 마이그레이션)
    let migrationButton = page.locator('button[title*="Next.js"], button[title*="마이그레이션"]').first();

    if (await migrationButton.count() === 0) {
      // title 속성으로 찾기
      migrationButton = page.locator('button').filter({
        has: page.locator('[class*="arrow-up"], [class*="ArrowUp"]'),
      }).first();
    }

    if (await migrationButton.count() === 0) {
      // 툴팁으로 찾기 - 모든 버튼 확인
      const allButtons = page.locator('button');
      const btnCount = await allButtons.count();

      for (let i = 0; i < btnCount; i++) {
        const title = await allButtons.nth(i).getAttribute('title');
        const text = await allButtons.nth(i).textContent();

        if (title && (title.includes('Next.js') || title.includes('마이그레이션'))) {
          migrationButton = allButtons.nth(i);
          console.log(`Found migration button at index ${i}: title="${title}"`);
          break;
        }
      }
    }

    const buttonExists = await migrationButton.count() > 0;
    console.log(`Migration button found: ${buttonExists}`);

    if (buttonExists) {
      // 버튼 정보 출력
      const title = await migrationButton.getAttribute('title');
      const isDisabled = await migrationButton.isDisabled();
      console.log(`Button title: ${title}, disabled: ${isDisabled}`);

      await migrationButton.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${SCREENSHOT_DIR}-03-button-found.png`, fullPage: true });

      if (!isDisabled) {
        // 5. 마이그레이션 버튼 클릭
        console.log('Step 4: Clicking migration button...');
        await migrationButton.click();

        // 마이그레이션 시작 대기
        await page.waitForTimeout(2000);
        await page.screenshot({ path: `${SCREENSHOT_DIR}-04-after-click.png`, fullPage: true });

        // 6. 진행 상황 모니터링 (60초)
        console.log('Step 5: Monitoring migration progress...');

        for (let i = 0; i < 30; i++) {
          await page.waitForTimeout(2000);

          // 토스트 메시지 확인
          const toast = page.locator('[class*="toast"], [class*="Toastify"], [role="alert"]');
          if (await toast.count() > 0) {
            const toastText = await toast.first().textContent();
            console.log(`Toast: ${toastText}`);
          }

          // 진행률 표시 확인
          const progress = page.locator('text=/Phase|진행|변환|Converting|Processing|%/');
          if (await progress.count() > 0) {
            const progressText = await progress.first().textContent();
            console.log(`Progress: ${progressText}`);
          }

          // 완료 확인
          const completed = page.locator('text=/마이그레이션 완료|Migration complete|성공적으로 변환/i');
          if (await completed.count() > 0) {
            console.log('Migration completed!');
            await page.screenshot({ path: `${SCREENSHOT_DIR}-05-completed.png`, fullPage: true });
            break;
          }

          // 에러 확인
          const error = page.locator('text=/마이그레이션 실패|Migration failed|에러|Error/i');
          if (await error.count() > 0) {
            const errorText = await error.first().textContent();
            console.log(`Error detected: ${errorText}`);
            await page.screenshot({ path: `${SCREENSHOT_DIR}-05-error.png`, fullPage: true });
            break;
          }

          // 10초마다 스크린샷
          if (i % 5 === 0) {
            await page.screenshot({ path: `${SCREENSHOT_DIR}-progress-${i}.png`, fullPage: true });
          }
        }

        // 7. Next.js 탭 확인
        console.log('Step 6: Checking Next.js tab...');
        const nextjsTab = page.locator('button, [role="tab"]').filter({
          hasText: /Next\.js/i,
        }).first();

        if (await nextjsTab.count() > 0) {
          await nextjsTab.click();
          await page.waitForTimeout(2000);
          await page.screenshot({ path: `${SCREENSHOT_DIR}-06-nextjs-tab.png`, fullPage: true });

          // 프로젝트 목록 확인
          const projects = page.locator('[class*="project"], div').filter({
            hasText: /App Router|pages|컴포넌트/i,
          });
          const projectCount = await projects.count();
          console.log(`Found ${projectCount} Next.js projects`);
        }
      } else {
        console.log('Migration button is disabled');
      }
    } else {
      console.log('Migration button not found, listing all visible buttons...');

      const allBtns = page.locator('button:visible');
      const count = await allBtns.count();

      for (let i = 0; i < Math.min(count, 30); i++) {
        const btn = allBtns.nth(i);
        const title = await btn.getAttribute('title');
        const text = await btn.textContent();
        const trimText = text?.trim().substring(0, 50) || '';

        if (trimText || title) {
          console.log(`Button ${i}: title="${title || ''}" text="${trimText}"`);
        }
      }
    }

    // API 호출 요약
    console.log('\n=== API Calls Summary ===');
    const migrationCalls = apiCalls.filter(c =>
      c.includes('parallel-nextjs') ||
      c.includes('migration') ||
      c.includes('convert')
    );

    if (migrationCalls.length > 0) {
      console.log('Migration API calls:');
      migrationCalls.forEach(c => console.log(`  ${c}`));
    } else {
      console.log('No migration API calls detected');
    }

    await page.screenshot({ path: `${SCREENSHOT_DIR}-final.png`, fullPage: true });
  });
});
