/**
 * Next.js Dev Server & Comparison Test
 *
 * 프로젝트 선택 → 개발 서버 시작 → 원본 비교
 */

import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:6260';
const SCREENSHOT_DIR = 'temp-ing/devserver-compare';

test.describe('Dev Server & Comparison', () => {
  test('Start dev server and compare with original', async ({ page }) => {
    test.setTimeout(300000); // 5분

    // 1. Web Downloader 페이지 이동
    console.log('\n=== Step 1: Go to Web Downloader ===');
    await page.goto(`${BASE_URL}/web-downloader`);
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(4000);

    // 2. Next.js 탭 클릭
    console.log('\n=== Step 2: Click Next.js tab ===');
    const nextjsTab = page.locator('button').filter({ hasText: /Next\.js/ }).first();
    await nextjsTab.click();
    await page.waitForTimeout(2000);

    await page.screenshot({ path: `${SCREENSHOT_DIR}-01-nextjs-tab.png`, fullPage: true });

    // 3. 첫 번째 프로젝트 선택
    console.log('\n=== Step 3: Select first project ===');

    const projectItem = page.locator('div').filter({
      has: page.locator('text=/App Router/'),
    }).filter({
      has: page.locator('text=/https:\\/\\//'),
    }).first();

    if (await projectItem.count() > 0) {
      await projectItem.click();
      await page.waitForTimeout(2000);
      console.log('Project selected');
    }

    await page.screenshot({ path: `${SCREENSHOT_DIR}-02-project-selected.png`, fullPage: true });

    // 4. 상세 정보 패널 확인
    console.log('\n=== Step 4: Check detail panel ===');

    // 프로젝트 경로 확인
    const projectPath = await page.locator('text=/downloads.*nextjs/i').first().textContent().catch(() => 'not found');
    console.log(`Project path: ${projectPath}`);

    // 5. 개발 서버 시작 버튼 찾기
    console.log('\n=== Step 5: Find dev server controls ===');

    // Dev Server 시작 버튼 (비활성화 무시)
    const devBtn = page.locator('button').filter({
      hasText: /Dev Server|개발 서버 시작/i,
    }).first();

    if (await devBtn.count() > 0) {
      const isDisabled = await devBtn.isDisabled();
      console.log(`Dev server button found, disabled: ${isDisabled}`);

      // 버튼이 비활성화된 이유 확인
      if (isDisabled) {
        // npm install이 필요할 수 있음
        console.log('Button is disabled - checking for install status...');

        // 설치 진행 중 메시지 확인
        const installMsg = page.locator('text=/Installing|설치|npm install/i');
        if (await installMsg.count() > 0) {
          console.log('Dependencies are being installed...');

          // 설치 완료까지 대기 (최대 2분)
          for (let i = 0; i < 60; i++) {
            await page.waitForTimeout(2000);

            const stillInstalling = await page.locator('text=/Installing|설치 중/i').count();
            if (stillInstalling === 0) {
              console.log('Installation complete');
              break;
            }

            if (i % 10 === 0) {
              console.log(`Still installing... (${i * 2}s)`);
            }
          }
        }
      }

      // 버튼 다시 확인
      const newDisabled = await devBtn.isDisabled();
      if (!newDisabled) {
        console.log('Clicking dev server button...');
        await devBtn.click();
        await page.waitForTimeout(3000);
      }
    }

    await page.screenshot({ path: `${SCREENSHOT_DIR}-03-dev-server.png`, fullPage: true });

    // 6. 서버 상태 확인
    console.log('\n=== Step 6: Check server status ===');

    // 서버 URL/포트 확인
    const serverInfo = page.locator('text=/localhost:\\d+|Running|실행 중/i');
    if (await serverInfo.count() > 0) {
      const info = await serverInfo.first().textContent();
      console.log(`Server info: ${info}`);
    }

    // 7. 미리보기 확인
    console.log('\n=== Step 7: Check preview ===');

    const previewBtn = page.locator('button').filter({
      hasText: /미리보기|Preview/i,
    }).first();

    if (await previewBtn.count() > 0 && !(await previewBtn.isDisabled())) {
      await previewBtn.click();
      await page.waitForTimeout(2000);
    }

    // iframe 확인
    const iframe = page.locator('iframe');
    if (await iframe.count() > 0) {
      console.log('Preview iframe found');
      const src = await iframe.first().getAttribute('src');
      console.log(`Preview src: ${src}`);
    }

    await page.screenshot({ path: `${SCREENSHOT_DIR}-04-preview.png`, fullPage: true });

    // 8. 비교 보기 (원본과 비교)
    console.log('\n=== Step 8: Compare with original ===');

    const compareBtn = page.locator('button').filter({
      hasText: /비교|Compare/i,
    }).first();

    if (await compareBtn.count() > 0 && !(await compareBtn.isDisabled())) {
      console.log('Clicking compare button...');
      await compareBtn.click();
      await page.waitForTimeout(3000);

      // 비교 모달/화면 확인
      const compareView = page.locator('[class*="modal"], [class*="compare"], [class*="diff"]');
      if (await compareView.count() > 0) {
        console.log('Comparison view opened');
      }

      await page.screenshot({ path: `${SCREENSHOT_DIR}-05-comparison.png`, fullPage: true });
    }

    // 9. 편집 버튼으로 코드 확인
    console.log('\n=== Step 9: Check code editor ===');

    const editBtn = page.locator('button').filter({
      hasText: /편집|Edit/i,
    }).first();

    if (await editBtn.count() > 0 && !(await editBtn.isDisabled())) {
      await editBtn.click();
      await page.waitForTimeout(2000);

      // 에디터 모달 확인
      await page.screenshot({ path: `${SCREENSHOT_DIR}-06-editor.png`, fullPage: true });

      // Next.js 코드 패턴 확인
      const codeContent = page.locator('pre, code, [class*="editor"], [class*="monaco"]');
      if (await codeContent.count() > 0) {
        console.log('Code editor found');

        // Next.js 패턴 확인 ('use client', import, export default)
        const useClientPattern = page.locator('text=/use client/');
        const importPattern = page.locator('text=/import.*from/');

        console.log(`'use client' found: ${await useClientPattern.count() > 0}`);
        console.log(`import statements found: ${await importPattern.count() > 0}`);
      }
    }

    await page.screenshot({ path: `${SCREENSHOT_DIR}-final.png`, fullPage: true });
    console.log('\n=== Test Complete ===');
  });
});
