/**
 * PropertyPanel 요소 선택 테스트
 *
 * iframe 내 요소를 클릭하여 PropertyPanel 표시 확인
 */

import { test, expect } from '@playwright/test';

test.describe('PropertyPanel 요소 선택', () => {
  const BASE_URL = 'http://localhost:6260';

  test('요소 선택 시 PropertyPanel 표시', async ({ page }) => {
    await page.goto(`${BASE_URL}/web-downloader`);
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);

    // 완료된 작업 클릭
    const taskCard = page.locator('.bg-gray-800.rounded-lg.border').filter({ hasText: 'completed' }).first();
    if (await taskCard.count() === 0) {
      console.log('완료된 작업이 없습니다');
      return;
    }
    await taskCard.click();
    await page.waitForTimeout(500);

    // 편집 버튼 클릭
    const editButton = page.locator('button').filter({ hasText: '편집' }).first();
    await editButton.click();
    await page.waitForTimeout(2000);

    // 스타일 모드 활성화 (4번째 버튼)
    const toolbarButtons = page.locator('.bg-gray-800.rounded.p-0\\.5 button');
    await toolbarButtons.nth(3).click();
    await page.waitForTimeout(500);

    // 스타일 모드 활성화 확인
    await page.screenshot({
      path: 'temp-ing/prop-element-1-style-mode.png',
      fullPage: true,
    });

    // iframe 내 요소 클릭 시도
    const iframe = page.frameLocator('iframe[title="Page Preview"]');

    // 여러 요소 시도
    const selectors = ['h1', 'h2', 'span', 'p', 'div', 'button', 'a'];

    for (const selector of selectors) {
      try {
        const element = iframe.locator(selector).first();
        if (await element.count() > 0) {
          console.log(`Trying to click: ${selector}`);
          await element.click({ force: true, timeout: 3000 });
          await page.waitForTimeout(1000);

          // PropertyPanel 확인
          const propertyPanel = page.locator('text=Properties');
          if (await propertyPanel.count() > 0) {
            console.log(`PropertyPanel appeared after clicking ${selector}`);
            await page.screenshot({
              path: 'temp-ing/prop-element-2-panel-visible.png',
              fullPage: true,
            });

            // 탭 클릭 테스트
            const layoutTab = page.locator('button:text-is("Layout")');
            if (await layoutTab.count() > 0) {
              await layoutTab.click();
              await page.waitForTimeout(300);
              await page.screenshot({
                path: 'temp-ing/prop-element-3-layout-tab.png',
                fullPage: true,
              });
            }

            const effectsTab = page.locator('button:text-is("Effects")');
            if (await effectsTab.count() > 0) {
              await effectsTab.click();
              await page.waitForTimeout(300);
              await page.screenshot({
                path: 'temp-ing/prop-element-4-effects-tab.png',
                fullPage: true,
              });
            }

            break;
          }
        }
      } catch (e) {
        console.log(`Failed to click ${selector}: ${e}`);
      }
    }

    // 최종 스크린샷
    await page.screenshot({
      path: 'temp-ing/prop-element-5-final.png',
      fullPage: true,
    });

    // 미리보기 영역 직접 클릭 시도
    const previewArea = page.locator('.bg-white.relative').first();
    if (await previewArea.count() > 0) {
      await previewArea.click({ position: { x: 400, y: 300 } });
      await page.waitForTimeout(1000);
      await page.screenshot({
        path: 'temp-ing/prop-element-6-after-click.png',
        fullPage: true,
      });
    }
  });
});
