/**
 * PropertyPanel 토글 버튼 테스트
 *
 * 스타일 모드에서 사이드바의 "속성 패널" 토글 버튼 확인
 */

import { test, expect } from '@playwright/test';

test.describe('PropertyPanel 토글 버튼', () => {
  const BASE_URL = 'http://localhost:6260';

  test('스타일 모드에서 속성 패널 토글 버튼', async ({ page }) => {
    await page.goto(`${BASE_URL}/web-downloader`);
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);

    // 완료된 작업 클릭
    const taskCard = page.locator('.bg-gray-800.rounded-lg.border').filter({ hasText: 'completed' }).first();
    if (await taskCard.count() === 0) {
      console.log('완료된 작업이 없습니다');
      await page.screenshot({ path: 'temp-ing/prop-toggle-no-tasks.png', fullPage: true });
      return;
    }
    await taskCard.click();
    await page.waitForTimeout(500);

    // 편집 버튼 클릭
    const editButton = page.locator('button').filter({ hasText: '편집' }).first();
    await editButton.click();
    await page.waitForTimeout(2000);

    // 모드 버튼들 확인
    const modeButtons = page.locator('.bg-gray-800.rounded.p-0\\.5 button');
    const count = await modeButtons.count();
    console.log(`모드 버튼 수: ${count}`);

    // 각 버튼의 title 확인
    for (let i = 0; i < count; i++) {
      const title = await modeButtons.nth(i).getAttribute('title');
      console.log(`버튼 ${i}: ${title}`);
    }

    // 스크린샷 - 기본 모드
    await page.screenshot({ path: 'temp-ing/prop-toggle-1-default.png', fullPage: true });

    // 스타일 버튼 찾기 (title="스타일" 또는 Palette 아이콘)
    const styleButton = page.locator('button[title="스타일"]');
    if (await styleButton.count() > 0) {
      await styleButton.click();
      await page.waitForTimeout(500);
      console.log('스타일 모드 버튼 클릭');
    } else {
      // 인덱스로 시도 (보통 3번째)
      await modeButtons.nth(3).click();
      await page.waitForTimeout(500);
      console.log('인덱스 3 버튼 클릭');
    }

    // 스크린샷 - 스타일 모드
    await page.screenshot({ path: 'temp-ing/prop-toggle-2-style-mode.png', fullPage: true });

    // "속성 패널 열기" 버튼 찾기
    const toggleButton = page.locator('button:has-text("속성 패널")');
    const hasToggle = await toggleButton.count() > 0;
    console.log(`속성 패널 토글 버튼 발견: ${hasToggle}`);

    if (hasToggle) {
      // 버튼 텍스트 확인
      const buttonText = await toggleButton.textContent();
      console.log(`버튼 텍스트: ${buttonText}`);

      // 스크린샷 - 토글 버튼 표시
      await page.screenshot({ path: 'temp-ing/prop-toggle-3-button-visible.png', fullPage: true });
    }

    // Webflow/Figma 설명 텍스트 확인
    const description = page.locator('text=Webflow/Figma');
    const hasDescription = await description.count() > 0;
    console.log(`Webflow/Figma 설명 표시: ${hasDescription}`);

    // 최종 스크린샷
    await page.screenshot({ path: 'temp-ing/prop-toggle-4-final.png', fullPage: true });
  });
});
