import { test, expect } from '@playwright/test';

test('로컬 프리뷰 스크롤 테스트', async ({ page }) => {
  // 로컬 서버 접속 (포트 8113)
  await page.goto('http://localhost:8113');
  await page.waitForLoadState('load');
  await page.waitForTimeout(3000);

  // 초기 스크롤 위치
  const initialY = await page.evaluate(() => window.scrollY);
  console.log('Initial scroll position:', initialY);

  // 스크롤 시도
  await page.evaluate(() => window.scrollTo(0, 500));
  await page.waitForTimeout(1000);

  const afterScrollY = await page.evaluate(() => window.scrollY);
  console.log('After scrollTo position:', afterScrollY);

  // 휠 이벤트로 스크롤
  await page.mouse.wheel(0, 500);
  await page.waitForTimeout(1000);

  const afterWheelY = await page.evaluate(() => window.scrollY);
  console.log('After wheel scroll position:', afterWheelY);

  // 스크린샷 저장
  await page.screenshot({
    path: 'temp-ing/local-preview-scroll-test.png',
    fullPage: false,
  });

  // 결과 판정
  const scrollWorking = afterScrollY > initialY || afterWheelY > initialY;
  console.log(scrollWorking ? '✅ SCROLL IS WORKING!' : '❌ SCROLL NOT WORKING');

  expect(scrollWorking).toBe(true);
});
