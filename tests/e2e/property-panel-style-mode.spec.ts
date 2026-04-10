/**
 * PropertyPanel 스타일 모드 테스트
 *
 * 팔레트 아이콘(스타일 모드)에서 요소 선택 후 PropertyPanel 확인
 */

import { test, expect } from '@playwright/test';

test.describe('PropertyPanel 스타일 모드', () => {
  const BASE_URL = 'http://localhost:6260';

  test('스타일 모드에서 PropertyPanel 표시', async ({ page }) => {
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

    // 툴바 버튼들 확인
    const toolbarButtons = page.locator('.bg-gray-800.rounded.p-0\\.5 button');
    const buttonCount = await toolbarButtons.count();
    console.log(`툴바 버튼 개수: ${buttonCount}`);

    // 버튼 순서: 0=선택, 1=텍스트, 2=이미지, 3=스타일(팔레트), 4=애니메이션
    // 스타일 모드(팔레트 아이콘) 클릭 - 인덱스 3
    if (buttonCount >= 4) {
      await toolbarButtons.nth(3).click();
      await page.waitForTimeout(500);
      console.log('스타일 모드 활성화');
    }

    // 스타일 모드 확인 스크린샷
    await page.screenshot({
      path: 'temp-ing/prop-style-1-mode-active.png',
      fullPage: true,
    });

    // 미리보기 영역에서 요소 클릭
    const previewArea = page.locator('.relative.overflow-hidden').first();
    if (await previewArea.count() > 0) {
      // 제목 영역 클릭 (화면 중앙 상단)
      await previewArea.click({ position: { x: 450, y: 300 } });
      await page.waitForTimeout(1000);
    }

    // 요소 선택 후 스크린샷
    await page.screenshot({
      path: 'temp-ing/prop-style-2-element-selected.png',
      fullPage: true,
    });

    // PropertyPanel 확인 (Properties 헤더)
    const propertyPanel = page.locator('text=Properties');
    const layoutTab = page.locator('button:text-is("Layout")');
    const styleTab = page.locator('button:text-is("Style")');
    const effectsTab = page.locator('button:text-is("Effects")');

    console.log(`PropertyPanel 표시: ${await propertyPanel.count() > 0}`);
    console.log(`Layout 탭: ${await layoutTab.count() > 0}`);
    console.log(`Style 탭: ${await styleTab.count() > 0}`);
    console.log(`Effects 탭: ${await effectsTab.count() > 0}`);

    // 각 탭 클릭하며 스크린샷
    if (await styleTab.count() > 0) {
      await styleTab.click();
      await page.waitForTimeout(300);
      await page.screenshot({
        path: 'temp-ing/prop-style-3-style-tab.png',
        fullPage: true,
      });
    }

    if (await layoutTab.count() > 0) {
      await layoutTab.click();
      await page.waitForTimeout(300);
      await page.screenshot({
        path: 'temp-ing/prop-style-4-layout-tab.png',
        fullPage: true,
      });
    }

    if (await effectsTab.count() > 0) {
      await effectsTab.click();
      await page.waitForTimeout(300);
      await page.screenshot({
        path: 'temp-ing/prop-style-5-effects-tab.png',
        fullPage: true,
      });
    }

    // 최종 스크린샷
    await page.screenshot({
      path: 'temp-ing/prop-style-6-final.png',
      fullPage: true,
    });
  });
});
