/**
 * 스크롤 패럴랙스 효과 검증 테스트
 */

import { test, expect } from '@playwright/test';

test.describe('Scroll Parallax Verification', () => {
  const TASK_ID = 'dl-1766470016383-atw40no';
  const ORIGINAL_URL = 'https://cryptix.framer.website/';
  const VIEWPORT = { width: 1280, height: 720 };

  test('로컬 미리보기 스크롤 패럴랙스 런타임 주입 확인', async ({ browser }) => {
    const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1 });
    const page = await context.newPage();

    await page.goto(`http://localhost:6260/api/downloader/preview/${TASK_ID}/index.html`, {
      waitUntil: 'networkidle',
      timeout: 30000,
    });

    await page.waitForTimeout(2000);

    // 1. 스크롤 패럴랙스 런타임 주입 확인
    const hasScrollParallax = await page.evaluate(() => {
      return {
        scriptExists: !!document.getElementById('framer-scroll-parallax'),
        runtimeExists: !!(window as any).framerScrollParallax,
        heroElementsCount: (window as any).framerScrollParallax?.heroElements?.length ?? 0,
      };
    });

    console.log('Scroll parallax runtime:', hasScrollParallax);
    expect(hasScrollParallax.scriptExists).toBe(true);

    // 2. 스크롤 전 상태 캡처
    const beforeScroll = await page.evaluate(() => {
      const runtime = (window as any).framerScrollParallax;
      if (!runtime || !runtime.heroElements) return { elements: [] };

      return {
        scrollY: window.scrollY,
        elements: runtime.heroElements.map((item: any) => ({
          class: item.element.className.substring(0, 30),
          opacity: getComputedStyle(item.element).opacity,
          transform: getComputedStyle(item.element).transform.substring(0, 50),
        })),
      };
    });

    console.log('Before scroll:', JSON.stringify(beforeScroll, null, 2));

    // 3. 스크롤 후 상태 캡처
    await page.evaluate(() => window.scrollTo(0, 300));
    await page.waitForTimeout(500);

    const afterScroll = await page.evaluate(() => {
      const runtime = (window as any).framerScrollParallax;
      if (!runtime || !runtime.heroElements) return { elements: [] };

      return {
        scrollY: window.scrollY,
        elements: runtime.heroElements.map((item: any) => ({
          class: item.element.className.substring(0, 30),
          opacity: getComputedStyle(item.element).opacity,
          transform: getComputedStyle(item.element).transform.substring(0, 50),
        })),
      };
    });

    console.log('After scroll (300px):', JSON.stringify(afterScroll, null, 2));

    // 4. 스크린샷 비교
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(300);
    await page.screenshot({ path: 'temp-ing/parallax-local-0.png' });

    await page.evaluate(() => window.scrollTo(0, 200));
    await page.waitForTimeout(300);
    await page.screenshot({ path: 'temp-ing/parallax-local-200.png' });

    await page.evaluate(() => window.scrollTo(0, 400));
    await page.waitForTimeout(300);
    await page.screenshot({ path: 'temp-ing/parallax-local-400.png' });

    console.log(
      'Screenshots saved: parallax-local-0.png, parallax-local-200.png, parallax-local-400.png'
    );

    await context.close();
  });

  test('원본과 로컬 스크롤 패럴랙스 비교', async ({ browser }) => {
    // 두 페이지 동시 로드
    const originalContext = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1 });
    const localContext = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1 });

    const originalPage = await originalContext.newPage();
    const localPage = await localContext.newPage();

    await Promise.all([
      originalPage.goto(ORIGINAL_URL, { waitUntil: 'networkidle', timeout: 30000 }),
      localPage.goto(`http://localhost:6260/api/downloader/preview/${TASK_ID}/index.html`, {
        waitUntil: 'networkidle',
        timeout: 30000,
      }),
    ]);

    await Promise.all([originalPage.waitForTimeout(2000), localPage.waitForTimeout(2000)]);

    // 스크롤 위치별 비교
    for (const scrollY of [0, 200, 400]) {
      await Promise.all([
        originalPage.evaluate((y) => window.scrollTo(0, y), scrollY),
        localPage.evaluate((y) => window.scrollTo(0, y), scrollY),
      ]);

      await Promise.all([originalPage.waitForTimeout(400), localPage.waitForTimeout(400)]);

      await Promise.all([
        originalPage.screenshot({ path: `temp-ing/parallax-orig-${scrollY}.png` }),
        localPage.screenshot({ path: `temp-ing/parallax-local-${scrollY}.png` }),
      ]);
    }

    console.log('Comparison screenshots saved');

    await originalContext.close();
    await localContext.close();
  });
});
