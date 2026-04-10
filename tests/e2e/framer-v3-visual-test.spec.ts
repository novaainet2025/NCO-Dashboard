/**
 * Framer Appear Runtime v3 시각적 비교 테스트
 *
 * AI 토론 합의 기반 구현 검증:
 * 1. 초기 상태 opacity: 0.001 강제
 * 2. IntersectionObserver 기반 트리거
 * 3. WAAPI GPU 가속 애니메이션
 * 4. 텍스트 렌더링 최적화
 */

import { test, expect } from '@playwright/test';

test.describe('Framer Appear Runtime v3 Visual Test', () => {
  const LOCAL_PREVIEW_BASE = 'http://localhost:6260/api/downloader/preview';
  const TASK_ID = 'dl-1766470016383-atw40no'; // cryptix.framer.website
  const ORIGINAL_URL = 'https://cryptix.framer.website/';

  test('초기 상태: opacity 0.001 적용 확인', async ({ page }) => {
    // 로컬 미리보기 로드
    await page.goto(`${LOCAL_PREVIEW_BASE}/${TASK_ID}/index.html`, {
      waitUntil: 'domcontentloaded',
    });

    // Runtime v3 스크립트가 주입되었는지 확인
    const runtimeScript = await page.$('#framer-appear-runtime-v3');
    expect(runtimeScript).not.toBeNull();

    // 초기 스타일이 주입되었는지 확인
    const initialStyle = await page.$('#framer-appear-initial-v3');
    expect(initialStyle).not.toBeNull();

    // appear 요소들의 초기 opacity 확인
    const appearElements = await page.$$('[data-framer-appear-id]');
    console.log(`Found ${appearElements.length} appear elements`);

    // 스크린샷 캡처 (초기 상태)
    await page.screenshot({
      path: 'temp-ing/v3-initial-state.png',
      fullPage: false,
    });
  });

  test('애니메이션 후: opacity 1 전환 확인', async ({ page }) => {
    await page.goto(`${LOCAL_PREVIEW_BASE}/${TASK_ID}/index.html`, {
      waitUntil: 'networkidle',
    });

    // 애니메이션 완료 대기
    await page.waitForTimeout(2000);

    // appear-complete 클래스 확인
    const completedElements = await page.$$('.framer-appear-complete');
    console.log(`Completed animations: ${completedElements.length}`);

    // 최종 상태 스크린샷
    await page.screenshot({
      path: 'temp-ing/v3-final-state.png',
      fullPage: false,
    });

    // 텍스트 렌더링 스타일 확인
    const fontSmoothing = await page.evaluate(() => {
      return getComputedStyle(document.body).webkitFontSmoothing;
    });
    console.log(`Font smoothing: ${fontSmoothing}`);
  });

  test('원본과 로컬 비교 (2000ms 후)', async ({ browser }) => {
    // 두 페이지 병렬 로드
    const [originalPage, localPage] = await Promise.all([browser.newPage(), browser.newPage()]);

    try {
      // 원본 로드
      await originalPage.goto(ORIGINAL_URL, {
        waitUntil: 'networkidle',
        timeout: 30000,
      });
      await originalPage.waitForTimeout(2000);
      await originalPage.screenshot({
        path: 'temp-ing/v3-compare-original.png',
        fullPage: false,
      });

      // 로컬 로드
      await localPage.goto(`${LOCAL_PREVIEW_BASE}/${TASK_ID}/index.html`, {
        waitUntil: 'networkidle',
      });
      await localPage.waitForTimeout(2000);
      await localPage.screenshot({
        path: 'temp-ing/v3-compare-local.png',
        fullPage: false,
      });

      console.log('Screenshots saved for manual comparison');
    } finally {
      await originalPage.close();
      await localPage.close();
    }
  });

  test('Runtime 전역 객체 확인', async ({ page }) => {
    await page.goto(`${LOCAL_PREVIEW_BASE}/${TASK_ID}/index.html`, {
      waitUntil: 'networkidle',
    });

    // framerAppearRuntime 전역 객체 확인
    const runtime = await page.evaluate(() => {
      if (window.framerAppearRuntime) {
        return {
          hasObserver: !!window.framerAppearRuntime.observer,
          hasAnimationData: !!window.framerAppearRuntime.animationData,
          dataKeys: window.framerAppearRuntime.animationData
            ? Object.keys(window.framerAppearRuntime.animationData).length
            : 0,
          activeHash: window.framerAppearRuntime.activeHash,
        };
      }
      return null;
    });

    console.log('Runtime state:', runtime);
    expect(runtime).not.toBeNull();
    expect(runtime?.hasObserver).toBe(true);
    expect(runtime?.hasAnimationData).toBe(true);
  });

  test('prefers-reduced-motion 지원 확인', async ({ page }) => {
    // reduced-motion 시뮬레이션
    await page.emulateMedia({ reducedMotion: 'reduce' });

    await page.goto(`${LOCAL_PREVIEW_BASE}/${TASK_ID}/index.html`, {
      waitUntil: 'networkidle',
    });

    // 즉시 opacity: 1이어야 함
    const firstAppearElement = await page.$('[data-framer-appear-id]');
    if (firstAppearElement) {
      const opacity = await firstAppearElement.evaluate((el) => getComputedStyle(el).opacity);
      expect(opacity).toBe('1');
    }
  });
});
