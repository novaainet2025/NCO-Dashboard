/**
 * Next.js Full Verification Test
 *
 * 1. 완료된 다운로드에서 Next.js 마이그레이션 실행
 * 2. 개발 서버 시작
 * 3. 원본과 비교 확인
 */

import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:6260';
const SCREENSHOT_DIR = 'temp-ing/nextjs-full-verify';

test.describe('Next.js Full Verification', () => {
  test('Complete migration flow with dev server and comparison', async ({ page, context }) => {
    test.setTimeout(300000); // 5분 타임아웃

    // API 모니터링
    page.on('request', (req) => {
      const url = req.url();
      if (url.includes('parallel-nextjs') || url.includes('nextjs-dev')) {
        console.log(`[API] ${req.method()} ${url}`);
      }
    });

    page.on('response', async (res) => {
      const url = res.url();
      if (url.includes('parallel-nextjs') || url.includes('nextjs-dev')) {
        console.log(`[Response] ${res.status()} ${url}`);
      }
    });

    // 1. Web Downloader 페이지 이동
    console.log('\n=== Step 1: Navigate to Web Downloader ===');
    await page.goto(`${BASE_URL}/web-downloader`);
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(4000);

    await page.screenshot({ path: `${SCREENSHOT_DIR}-01-page.png`, fullPage: true });

    // 2. 완료된 다운로드 작업 선택
    console.log('\n=== Step 2: Select completed download task ===');

    // 다운로드 탭 클릭
    const downloadsTab = page.locator('button').filter({ hasText: /다운로드 작업/ }).first();
    if (await downloadsTab.count() > 0) {
      await downloadsTab.click();
      await page.waitForTimeout(1000);
    }

    // 완료된 작업 찾기 (녹색 체크 아이콘 또는 completed 텍스트)
    const taskItems = page.locator('[class*="cursor-pointer"]').filter({
      has: page.locator('text=/https:\\/\\//'),
    });

    const taskCount = await taskItems.count();
    console.log(`Found ${taskCount} task items`);

    // 첫 번째 완료된 작업 선택
    if (taskCount > 0) {
      await taskItems.first().click();
      await page.waitForTimeout(1500);
      console.log('Task selected');
    }

    await page.screenshot({ path: `${SCREENSHOT_DIR}-02-selected.png`, fullPage: true });

    // 3. 선택된 작업의 URL 확인
    const urlText = await page.locator('text=/https:\\/\\/.*\\.(framer|website|media)/').first().textContent();
    console.log(`Selected task URL: ${urlText}`);

    // 4. Next.js 마이그레이션 버튼 찾기 및 클릭
    console.log('\n=== Step 3: Find and click Next.js migration button ===');

    // title 속성으로 버튼 찾기
    let migrationBtn = page.locator('button[title*="Next.js 마이그레이션"]').first();

    if (await migrationBtn.count() === 0) {
      // ArrowUpCircle 아이콘이 있는 버튼 찾기
      const buttons = page.locator('button');
      const btnCount = await buttons.count();

      for (let i = 0; i < btnCount; i++) {
        const btn = buttons.nth(i);
        const title = await btn.getAttribute('title');
        if (title && title.includes('Next.js')) {
          migrationBtn = btn;
          console.log(`Found button with title: ${title}`);
          break;
        }
      }
    }

    const hasMigrationBtn = await migrationBtn.count() > 0;
    console.log(`Migration button found: ${hasMigrationBtn}`);

    if (hasMigrationBtn) {
      const isDisabled = await migrationBtn.isDisabled();
      console.log(`Button disabled: ${isDisabled}`);

      if (!isDisabled) {
        await migrationBtn.scrollIntoViewIfNeeded();
        await page.screenshot({ path: `${SCREENSHOT_DIR}-03-before-click.png`, fullPage: true });

        console.log('Clicking migration button...');
        await migrationBtn.click();

        // 마이그레이션 진행 모니터링
        console.log('\n=== Step 4: Monitor migration progress ===');

        for (let i = 0; i < 60; i++) {
          await page.waitForTimeout(2000);

          // 토스트/알림 확인
          const notifications = page.locator('[class*="toast"], [class*="notification"], [role="alert"]');
          const notifCount = await notifications.count();

          if (notifCount > 0) {
            for (let j = 0; j < notifCount; j++) {
              const text = await notifications.nth(j).textContent();
              if (text && text.length > 0) {
                console.log(`Notification: ${text.substring(0, 100)}`);
              }
            }
          }

          // 진행 상황 텍스트 확인
          const progressText = page.locator('text=/Phase|변환|Converting|Processing|마이그레이션/');
          if (await progressText.count() > 0) {
            const pText = await progressText.first().textContent();
            console.log(`Progress: ${pText}`);
          }

          // 완료 확인
          if (await page.locator('text=/완료|Complete|Success/i').count() > 0) {
            console.log('Migration appears to be complete!');
            break;
          }

          // 20초마다 스크린샷
          if (i % 10 === 0 && i > 0) {
            await page.screenshot({ path: `${SCREENSHOT_DIR}-04-progress-${i}s.png`, fullPage: true });
          }
        }

        await page.screenshot({ path: `${SCREENSHOT_DIR}-05-after-migration.png`, fullPage: true });
      }
    }

    // 5. Next.js 탭으로 이동
    console.log('\n=== Step 5: Navigate to Next.js tab ===');

    const nextjsTab = page.locator('button').filter({ hasText: /Next\.js/ }).first();
    if (await nextjsTab.count() > 0) {
      await nextjsTab.click();
      await page.waitForTimeout(2000);
    }

    await page.screenshot({ path: `${SCREENSHOT_DIR}-06-nextjs-tab.png`, fullPage: true });

    // 6. Next.js 프로젝트 선택
    console.log('\n=== Step 6: Select Next.js project ===');

    const projectItems = page.locator('div').filter({
      hasText: /App Router|pages|페이지/,
    }).filter({
      has: page.locator('text=/https:\\/\\//'),
    });

    const projectCount = await projectItems.count();
    console.log(`Found ${projectCount} Next.js projects`);

    if (projectCount > 0) {
      await projectItems.first().click();
      await page.waitForTimeout(1000);
    }

    await page.screenshot({ path: `${SCREENSHOT_DIR}-07-project-selected.png`, fullPage: true });

    // 7. 개발 서버 시작 버튼 찾기
    console.log('\n=== Step 7: Start dev server ===');

    const devServerBtn = page.locator('button').filter({
      hasText: /Dev Server|개발 서버|시작|Start/i,
    }).first();

    // 또는 Play 아이콘 버튼
    let startBtn = devServerBtn;
    if (await startBtn.count() === 0) {
      startBtn = page.locator('button[title*="Dev"], button[title*="서버"]').first();
    }

    if (await startBtn.count() > 0) {
      console.log('Found dev server button, clicking...');
      await startBtn.click();

      // 서버 시작 대기
      for (let i = 0; i < 30; i++) {
        await page.waitForTimeout(2000);

        // 서버 상태 확인
        const serverStatus = page.locator('text=/Running|실행 중|Started|Port/i');
        if (await serverStatus.count() > 0) {
          const statusText = await serverStatus.first().textContent();
          console.log(`Server status: ${statusText}`);
          break;
        }

        // npm install 진행 중
        const installing = page.locator('text=/Installing|설치 중|npm/i');
        if (await installing.count() > 0) {
          console.log('Dependencies installing...');
        }
      }

      await page.screenshot({ path: `${SCREENSHOT_DIR}-08-dev-server.png`, fullPage: true });
    }

    // 8. 미리보기 확인 (있는 경우)
    console.log('\n=== Step 8: Check preview ===');

    const previewFrame = page.locator('iframe[src*="localhost"]');
    if (await previewFrame.count() > 0) {
      console.log('Preview iframe found');
      await page.screenshot({ path: `${SCREENSHOT_DIR}-09-preview.png`, fullPage: true });

      // iframe 내용 확인
      const frame = previewFrame.first();
      const src = await frame.getAttribute('src');
      console.log(`Preview URL: ${src}`);
    }

    // 9. 원본과 비교 (비교 버튼이 있는 경우)
    console.log('\n=== Step 9: Compare with original ===');

    const compareBtn = page.locator('button').filter({
      hasText: /비교|Compare|차이/i,
    }).first();

    if (await compareBtn.count() > 0) {
      await compareBtn.click();
      await page.waitForTimeout(2000);
      await page.screenshot({ path: `${SCREENSHOT_DIR}-10-comparison.png`, fullPage: true });
    }

    // 최종 스크린샷
    await page.screenshot({ path: `${SCREENSHOT_DIR}-final.png`, fullPage: true });

    console.log('\n=== Test Complete ===');
  });
});
