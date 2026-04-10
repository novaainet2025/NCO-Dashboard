/**
 * PropertyPanel 시각적 확인 테스트
 *
 * PreviewEditor에서 PropertyPanel이 올바르게 표시되는지 확인
 */

import { test, expect } from '@playwright/test';

test.describe('PropertyPanel 시각적 확인', () => {
  const BASE_URL = 'http://localhost:6260';

  test('PropertyPanel 전체 기능 확인', async ({ page }) => {
    // 1. Web Downloader 페이지로 이동
    await page.goto(`${BASE_URL}/web-downloader`);
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);

    // 초기 화면 스크린샷
    await page.screenshot({
      path: 'temp-ing/prop-visual-1-initial.png',
      fullPage: true,
    });

    // 2. 완료된 작업 카드 찾기
    const taskCards = page.locator('.bg-gray-800.rounded-lg.border');
    const taskCount = await taskCards.count();
    console.log(`Found ${taskCount} task cards`);

    if (taskCount === 0) {
      console.log('No tasks found. Taking screenshot of empty state.');
      await page.screenshot({
        path: 'temp-ing/prop-visual-2-no-tasks.png',
        fullPage: true,
      });
      return;
    }

    // 완료된 작업 클릭
    const completedTask = taskCards.filter({ hasText: 'completed' }).first();
    if (await completedTask.count() > 0) {
      await completedTask.click();
      await page.waitForTimeout(500);

      // 작업 선택 후 스크린샷
      await page.screenshot({
        path: 'temp-ing/prop-visual-2-task-selected.png',
        fullPage: true,
      });

      // 3. 편집 버튼 클릭
      const editButton = page.locator('button').filter({ hasText: '편집' }).first();
      if (await editButton.count() > 0) {
        await editButton.click();
        await page.waitForTimeout(2000);

        // PreviewEditor 스크린샷
        await page.screenshot({
          path: 'temp-ing/prop-visual-3-editor.png',
          fullPage: true,
        });

        // 4. 스타일 모드 버튼 찾기 (Palette 아이콘)
        // 툴바에서 스타일 모드 버튼 클릭
        const toolbarButtons = page.locator('.bg-gray-800.rounded.p-0\\.5 button');
        const buttonCount = await toolbarButtons.count();
        console.log(`Found ${buttonCount} toolbar buttons`);

        if (buttonCount >= 4) {
          // 스타일 버튼은 보통 4번째 (0-indexed: 3)
          await toolbarButtons.nth(3).click();
          await page.waitForTimeout(500);

          // 스타일 모드 활성화 스크린샷
          await page.screenshot({
            path: 'temp-ing/prop-visual-4-style-mode.png',
            fullPage: true,
          });
        }

        // 5. PropertyPanel 표시 확인
        const propertyPanel = page.locator('text=Properties');
        const isPanelVisible = await propertyPanel.count() > 0;
        console.log(`PropertyPanel visible: ${isPanelVisible}`);

        // 탭 버튼 확인
        const styleTab = page.locator('button:text-is("Style")');
        const layoutTab = page.locator('button:text-is("Layout")');
        const effectsTab = page.locator('button:text-is("Effects")');

        console.log(`Style tab: ${await styleTab.count() > 0}`);
        console.log(`Layout tab: ${await layoutTab.count() > 0}`);
        console.log(`Effects tab: ${await effectsTab.count() > 0}`);

        // 6. 각 탭 클릭하며 스크린샷
        if (await styleTab.count() > 0) {
          await styleTab.click();
          await page.waitForTimeout(300);
          await page.screenshot({
            path: 'temp-ing/prop-visual-5-style-tab.png',
            fullPage: true,
          });
        }

        if (await layoutTab.count() > 0) {
          await layoutTab.click();
          await page.waitForTimeout(300);
          await page.screenshot({
            path: 'temp-ing/prop-visual-6-layout-tab.png',
            fullPage: true,
          });
        }

        if (await effectsTab.count() > 0) {
          await effectsTab.click();
          await page.waitForTimeout(300);
          await page.screenshot({
            path: 'temp-ing/prop-visual-7-effects-tab.png',
            fullPage: true,
          });
        }

        // 7. 속성 패널 토글 버튼 확인
        const toggleButton = page.locator('button:has-text("속성 패널")');
        if (await toggleButton.count() > 0) {
          console.log('Found property panel toggle button');
          await toggleButton.click();
          await page.waitForTimeout(300);
          await page.screenshot({
            path: 'temp-ing/prop-visual-8-panel-toggled.png',
            fullPage: true,
          });
        }
      }
    } else {
      // 첫 번째 작업 클릭 (완료 여부 무관)
      await taskCards.first().click();
      await page.waitForTimeout(500);
      await page.screenshot({
        path: 'temp-ing/prop-visual-2-first-task.png',
        fullPage: true,
      });
    }
  });
});
