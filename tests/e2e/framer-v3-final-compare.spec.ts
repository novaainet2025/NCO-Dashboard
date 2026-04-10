/**
 * Framer v3 최종 비교 테스트 - 동일 뷰포트 크기
 */

import { test, expect } from '@playwright/test';

test.describe('Framer v3 Final Visual Comparison', () => {
  const TASK_ID = 'dl-1766470016383-atw40no';
  const ORIGINAL_URL = 'https://cryptix.framer.website/';
  const VIEWPORT = { width: 1280, height: 720 };

  test('동일 뷰포트에서 원본과 로컬 비교', async ({ browser }) => {
    // 동일한 뷰포트로 두 페이지 생성
    const originalContext = await browser.newContext({ viewport: VIEWPORT });
    const localContext = await browser.newContext({ viewport: VIEWPORT });

    const originalPage = await originalContext.newPage();
    const localPage = await localContext.newPage();

    try {
      // 병렬 로드
      await Promise.all([
        originalPage.goto(ORIGINAL_URL, { waitUntil: 'networkidle', timeout: 30000 }),
        localPage.goto(`http://localhost:6260/api/downloader/preview/${TASK_ID}/index.html`, {
          waitUntil: 'networkidle',
          timeout: 30000,
        }),
      ]);

      // 애니메이션 완료 대기
      await Promise.all([originalPage.waitForTimeout(3000), localPage.waitForTimeout(3000)]);

      // 로컬에서 runtime 상태 확인
      const localRuntime = await localPage.evaluate(() => {
        const runtime = (window as any).framerAppearRuntime;
        const completedElements = document.querySelectorAll('.framer-appear-complete');
        return {
          hasRuntime: !!runtime,
          completedCount: completedElements.length,
          animationDataKeys: runtime?.animationData ? Object.keys(runtime.animationData).length : 0,
        };
      });
      console.log('Local runtime state:', localRuntime);

      // 스크린샷 캡처
      await originalPage.screenshot({
        path: 'temp-ing/v3-compare-original-1280.png',
        fullPage: false,
      });
      await localPage.screenshot({
        path: 'temp-ing/v3-compare-local-1280.png',
        fullPage: false,
      });

      console.log('1280x720 viewport comparison screenshots saved');

      // 요소별 opacity 확인
      const localOpacity = await localPage.evaluate(() => {
        const elements = document.querySelectorAll('[data-framer-appear-id]');
        return Array.from(elements).map((el) => ({
          id: el.getAttribute('data-framer-appear-id'),
          opacity: getComputedStyle(el).opacity,
          hasComplete: el.classList.contains('framer-appear-complete'),
        }));
      });
      console.log('Local element opacity states:', localOpacity);
    } finally {
      await originalContext.close();
      await localContext.close();
    }
  });

  test('스크롤 후 하단 콘텐츠 비교', async ({ browser }) => {
    const originalContext = await browser.newContext({ viewport: VIEWPORT });
    const localContext = await browser.newContext({ viewport: VIEWPORT });

    const originalPage = await originalContext.newPage();
    const localPage = await localContext.newPage();

    try {
      await Promise.all([
        originalPage.goto(ORIGINAL_URL, { waitUntil: 'networkidle', timeout: 30000 }),
        localPage.goto(`http://localhost:6260/api/downloader/preview/${TASK_ID}/index.html`, {
          waitUntil: 'networkidle',
          timeout: 30000,
        }),
      ]);

      // 초기 대기
      await Promise.all([originalPage.waitForTimeout(2000), localPage.waitForTimeout(2000)]);

      // 스크롤
      await Promise.all([
        originalPage.evaluate(() => window.scrollTo(0, 800)),
        localPage.evaluate(() => window.scrollTo(0, 800)),
      ]);

      // 스크롤 애니메이션 대기
      await Promise.all([originalPage.waitForTimeout(2000), localPage.waitForTimeout(2000)]);

      await Promise.all([
        originalPage.screenshot({ path: 'temp-ing/v3-scroll-original.png', fullPage: false }),
        localPage.screenshot({ path: 'temp-ing/v3-scroll-local.png', fullPage: false }),
      ]);

      console.log('Scroll comparison screenshots saved');
    } finally {
      await originalContext.close();
      await localContext.close();
    }
  });
});
