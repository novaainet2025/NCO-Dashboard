/**
 * Final Visual Verification - 영어 UI 대응
 */

import { test } from '@playwright/test';

test('모든 채팅 모드 시각적 검증', async ({ page }) => {
  test.setTimeout(180000);

  await page.goto('http://localhost:6260/chat');
  await page.waitForTimeout(3000);

  // 1. 현재 상태 캡처 (Unified 모드)
  await page.screenshot({
    path: 'temp-ing/final-verify-1-unified.png',
    fullPage: true,
  });
  console.log('1. Unified 모드 캡처 완료');

  // 2. Individual 모드
  await page.locator('button:has-text("Individual")').first().click();
  await page.waitForTimeout(1000);
  await page.screenshot({
    path: 'temp-ing/final-verify-2-individual.png',
    fullPage: true,
  });
  console.log('2. Individual 모드 캡처 완료');

  // 3. Gemini 선택 후 메시지 전송
  const geminiBtn = page.locator('button:has-text("Gemini")').first();
  if (await geminiBtn.isVisible()) {
    await geminiBtn.click();
    await page.waitForTimeout(500);
  }

  // 입력 필드 찾기
  const input = page.locator('input[placeholder*="Message"], input[placeholder*="gemini"]').first();
  if (await input.isVisible()) {
    await input.fill('Hello! Say "Hi" in Korean.');
    await page.waitForTimeout(500);
    await page.screenshot({
      path: 'temp-ing/final-verify-3-input.png',
      fullPage: true,
    });

    // Enter 키로 전송
    await input.press('Enter');
    console.log('메시지 전송됨');

    // 응답 대기
    for (let i = 0; i < 6; i++) {
      await page.waitForTimeout(5000);
      await page.screenshot({
        path: `temp-ing/final-verify-4-response-${i + 1}.png`,
        fullPage: true,
      });

      const isLoading = await page
        .locator('.animate-spin, text=thinking')
        .first()
        .isVisible()
        .catch(() => false);
      console.log(`${(i + 1) * 5}초 경과, 로딩중: ${isLoading}`);

      if (!isLoading && i > 0) {
        console.log('응답 완료!');
        break;
      }
    }
  }

  // 4. Parallel 모드
  await page.locator('button:has-text("Parallel")').first().click();
  await page.waitForTimeout(1000);
  await page.screenshot({
    path: 'temp-ing/final-verify-5-parallel.png',
    fullPage: true,
  });
  console.log('4. Parallel 모드 캡처 완료');

  // 5. Discussion 모드
  await page.locator('button:has-text("Discussion")').first().click();
  await page.waitForTimeout(1000);
  await page.screenshot({
    path: 'temp-ing/final-verify-6-discussion.png',
    fullPage: true,
  });
  console.log('5. Discussion 모드 캡처 완료');

  // 6. Consensus 모드
  await page.locator('button:has-text("Consensus")').first().click();
  await page.waitForTimeout(1000);
  await page.screenshot({
    path: 'temp-ing/final-verify-7-consensus.png',
    fullPage: true,
  });
  console.log('6. Consensus 모드 캡처 완료');

  // 7. Delegation 모드
  await page.locator('button:has-text("Delegation")').first().click();
  await page.waitForTimeout(1000);
  await page.screenshot({
    path: 'temp-ing/final-verify-8-delegation.png',
    fullPage: true,
  });
  console.log('7. Delegation 모드 캡처 완료');

  // 8. Agent 모드
  await page.locator('button:has-text("Agent")').first().click();
  await page.waitForTimeout(1000);
  await page.screenshot({
    path: 'temp-ing/final-verify-9-agent.png',
    fullPage: true,
  });
  console.log('8. Agent 모드 캡처 완료');

  console.log('=== 모든 모드 시각적 검증 완료 ===');
});
