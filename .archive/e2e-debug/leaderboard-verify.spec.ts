/**
 * Leaderboard Visual Verification
 */

import { test } from '@playwright/test';

test('AI Leaderboard 스코어 계산 검증', async ({ page }) => {
  await page.goto('http://localhost:6260');
  await page.waitForTimeout(3000);

  // 대시보드 스크롤하여 Leaderboard 찾기
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(1000);

  // 전체 페이지 스크린샷
  await page.screenshot({
    path: 'temp-ing/leaderboard-verify-1-full.png',
    fullPage: true,
  });

  // Leaderboard 섹션 찾기
  const leaderboard = page.locator('text=AI Performance Leaderboard').first();
  if (await leaderboard.isVisible()) {
    // Leaderboard가 보이도록 스크롤
    await leaderboard.scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);

    await page.screenshot({
      path: 'temp-ing/leaderboard-verify-2-section.png',
      fullPage: true,
    });
  }

  console.log('Leaderboard 스크린샷 완료');
});
