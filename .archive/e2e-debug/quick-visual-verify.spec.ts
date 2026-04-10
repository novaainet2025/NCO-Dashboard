/**
 * Quick Visual Verification - 실제 AI 응답 확인
 */

import { test } from '@playwright/test';

test('Individual 모드 - 완전한 AI 응답 캡처', async ({ page }) => {
  test.setTimeout(120000); // 2분

  await page.goto('http://localhost:6260/chat');
  await page.waitForTimeout(2000);

  // Individual 모드 클릭
  await page.locator('button:has-text("개별")').first().click();
  await page.waitForTimeout(500);

  // Gemini 선택 (첫번째 AI)
  const geminiBtn = page.locator('button:has-text("Gemini")').first();
  if (await geminiBtn.isVisible()) {
    await geminiBtn.click();
    await page.waitForTimeout(300);
  }

  // 간단한 질문 입력
  const input = page.locator('input[type="text"]').last();
  await input.fill('1+1은?');

  // 전송
  await page.keyboard.press('Enter');

  // 응답 대기 (최대 60초)
  console.log('AI 응답 대기 중...');

  for (let i = 0; i < 12; i++) {
    await page.waitForTimeout(5000);

    // 스크린샷 캡처
    await page.screenshot({
      path: `temp-ing/quick-verify-${i + 1}.png`,
      fullPage: true,
    });

    // 로딩 상태 확인
    const isLoading = await page
      .locator('text=생각 중, text=thinking')
      .first()
      .isVisible()
      .catch(() => false);
    console.log(`${(i + 1) * 5}초 경과, 로딩: ${isLoading}`);

    if (!isLoading && i > 1) {
      console.log('응답 완료!');
      break;
    }
  }

  // 최종 스크린샷
  await page.screenshot({
    path: 'temp-ing/quick-verify-final.png',
    fullPage: true,
  });

  console.log('테스트 완료');
});
