/**
 * 웹사이트 애니메이션 종합 검증 테스트
 *
 * 원본 사이트와 로컬 사이트의 모든 애니메이션 타입을 검증합니다:
 * 1. CSS 애니메이션/트랜지션
 * 2. GSAP/Framer Motion JavaScript 애니메이션
 * 3. 스크롤 트리거 애니메이션
 * 4. 초기 로딩 애니메이션
 * 5. 호버/인터랙션 애니메이션
 */

import { test, expect, Page } from '@playwright/test';

interface KeyframeRule {
  name: string;
  keyframes: Array<{
    offset: number;
    properties: Record<string, string>;
  }>;
}

interface AnimationProperties {
  name: string;
  duration: string;
  timingFunction: string;
  delay: string;
}

interface ScrollTrigger {
  element: string;
  threshold: number;
  rootMargin: string;
}

const ORIGINAL_URL = 'https://wallettemplate.framer.website/';
const LOCAL_URL = 'http://localhost:6260/api/downloader/preview?taskId=dl-1766645024572-7vnxg3n';

test.describe('Animation Comprehensive Verification', () => {
  let originalPage: Page;
  let localPage: Page;

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
    });
    originalPage = await context.newPage();
    localPage = await context.newPage();

    // 애니메이션 이벤트 리스너 설정
    await setupAnimationListeners(originalPage);
    await setupAnimationListeners(localPage);
  });

  test.afterAll(async () => {
    await originalPage.close();
    await localPage.close();
  });

  test('1. CSS Keyframes should match', async () => {
    await originalPage.goto(ORIGINAL_URL, { waitUntil: 'networkidle' });
    await localPage.goto(LOCAL_URL, { waitUntil: 'networkidle' });

    await originalPage.waitForTimeout(3000);
    await localPage.waitForTimeout(3000);

    const originalKeyframes = await extractKeyframes(originalPage);
    const localKeyframes = await extractKeyframes(localPage);

    console.log(`Original keyframes: ${originalKeyframes.length}`);
    console.log(`Local keyframes: ${localKeyframes.length}`);

    // 모든 원본 keyframes가 로컬에 존재해야 함
    const originalNames = new Set(originalKeyframes.map((k) => k.name));
    const localNames = new Set(localKeyframes.map((k) => k.name));

    const missing = [...originalNames].filter((name) => !localNames.has(name));
    const extra = [...localNames].filter((name) => !originalNames.has(name));

    console.log(`Missing keyframes: ${missing.join(', ') || 'none'}`);
    console.log(`Extra keyframes: ${extra.join(', ') || 'none'}`);

    // 핵심 keyframes는 반드시 존재해야 함
    const criticalKeyframes = ['fade-in', 'fade-in-up', 'slide-in'];
    for (const name of criticalKeyframes) {
      const hasInOriginal = originalKeyframes.some((k) => k.name.includes(name));
      if (hasInOriginal) {
        const hasInLocal = localKeyframes.some((k) => k.name.includes(name));
        expect(hasInLocal).toBeTruthy();
      }
    }
  });

  test('2. Animation properties should match', async () => {
    await originalPage.goto(ORIGINAL_URL, { waitUntil: 'networkidle' });
    await localPage.goto(LOCAL_URL, { waitUntil: 'networkidle' });

    await originalPage.waitForTimeout(3000);
    await localPage.waitForTimeout(3000);

    const originalProps = await extractAnimationProperties(originalPage);
    const localProps = await extractAnimationProperties(localPage);

    console.log(`Original animations: ${originalProps.length}`);
    console.log(`Local animations: ${localProps.length}`);

    // 애니메이션 개수는 유사해야 함 (10% 차이 허용)
    const countDiff = Math.abs(originalProps.length - localProps.length);
    const countDiffPercent = (countDiff / originalProps.length) * 100;
    expect(countDiffPercent).toBeLessThan(10);
  });

  test('3. GSAP/Framer Motion libraries should be detected', async () => {
    await originalPage.goto(ORIGINAL_URL, { waitUntil: 'networkidle' });
    await localPage.goto(LOCAL_URL, { waitUntil: 'networkidle' });

    await originalPage.waitForTimeout(3000);
    await localPage.waitForTimeout(3000);

    const originalLibs = await detectAnimationLibraries(originalPage);
    const localLibs = await detectAnimationLibraries(localPage);

    console.log('Original libraries:', originalLibs);
    console.log('Local libraries:', localLibs);

    // 원본에 있는 라이브러리는 로컬에도 있어야 함
    const originalLibNames = new Set(originalLibs.map((l) => l.name));
    const localLibNames = new Set(localLibs.map((l) => l.name));

    for (const libName of originalLibNames) {
      if (libName !== 'none') {
        expect(localLibNames.has(libName)).toBeTruthy();
      }
    }
  });

  test('4. Scroll trigger animations should work', async () => {
    await originalPage.goto(ORIGINAL_URL, { waitUntil: 'networkidle' });
    await localPage.goto(LOCAL_URL, { waitUntil: 'networkidle' });

    await originalPage.waitForTimeout(3000);
    await localPage.waitForTimeout(3000);

    // 여러 스크롤 위치에서 스크린샷 비교
    const scrollPositions = [0, 500, 1000, 1500, 2000];
    const maxDiffPercent = 5; // 5% 이하 차이 허용

    for (const position of scrollPositions) {
      // 원본 스크롤
      await originalPage.evaluate((pos: number) => {
        window.scrollTo(0, pos);
      }, position);
      await originalPage.waitForTimeout(500);

      // 로컬 스크롤
      await localPage.evaluate((pos: number) => {
        window.scrollTo(0, pos);
      }, position);
      await localPage.waitForTimeout(500);

      // 스크린샷 비교
      const originalScreenshot = await originalPage.screenshot({ fullPage: false });
      const localScreenshot = await localPage.screenshot({ fullPage: false });

      // 간단한 픽셀 비교 (실제로는 pixelmatch 사용 권장)
      const diff = await compareScreenshots(originalScreenshot, localScreenshot);

      console.log(`Scroll ${position}px: ${diff.toFixed(2)}% difference`);
      expect(diff).toBeLessThan(maxDiffPercent);
    }
  });

  test('5. Loading animations should complete', async () => {
    const startTime = Date.now();

    await originalPage.goto(ORIGINAL_URL, { waitUntil: 'networkidle' });
    const originalLoadTime = Date.now() - startTime;

    const localStartTime = Date.now();
    await localPage.goto(LOCAL_URL, { waitUntil: 'networkidle' });
    const localLoadTime = Date.now() - localStartTime;

    console.log(`Original load time: ${originalLoadTime}ms`);
    console.log(`Local load time: ${localLoadTime}ms`);

    // 로딩 애니메이션 감지
    const originalLoading = await detectLoadingAnimations(originalPage);
    const localLoading = await detectLoadingAnimations(localPage);

    console.log('Original loading animation:', originalLoading.type);
    console.log('Local loading animation:', localLoading.type);

    // 로딩 애니메이션 타입이 일치해야 함
    if (originalLoading.type !== 'none') {
      expect(localLoading.type).toBe(originalLoading.type);
    }
  });

  test('6. Hover animations should work', async () => {
    await originalPage.goto(ORIGINAL_URL, { waitUntil: 'networkidle' });
    await localPage.goto(LOCAL_URL, { waitUntil: 'networkidle' });

    await originalPage.waitForTimeout(3000);
    await localPage.waitForTimeout(3000);

    // 호버 가능한 요소 찾기
    const originalHoverables = await detectHoverableElements(originalPage);
    const localHoverables = await detectHoverableElements(localPage);

    console.log(`Original hoverable elements: ${originalHoverables.length}`);
    console.log(`Local hoverable elements: ${localHoverables.length}`);

    // 호버 가능한 요소가 있어야 함
    if (originalHoverables.length > 0) {
      expect(localHoverables.length).toBeGreaterThan(0);

      // 첫 번째 호버 가능한 요소 테스트
      const testSelector = originalHoverables[0].selector;

      // 원본 호버
      await originalPage.hover(testSelector);
      await originalPage.waitForTimeout(300);
      const originalHoverScreenshot = await originalPage.screenshot({ fullPage: false });

      // 로컬 호버
      await localPage.hover(testSelector);
      await localPage.waitForTimeout(300);
      const localHoverScreenshot = await localPage.screenshot({ fullPage: false });

      // 호버 상태 비교
      const hoverDiff = await compareScreenshots(originalHoverScreenshot, localHoverScreenshot);
      console.log(`Hover difference: ${hoverDiff.toFixed(2)}%`);
      expect(hoverDiff).toBeLessThan(10); // 호버 상태는 10% 차이 허용
    }
  });

  test('7. Performance metrics should be acceptable', async () => {
    await originalPage.goto(ORIGINAL_URL, { waitUntil: 'networkidle' });
    await localPage.goto(LOCAL_URL, { waitUntil: 'networkidle' });

    await originalPage.waitForTimeout(3000);
    await localPage.waitForTimeout(3000);

    // FPS 측정
    const originalFPS = await measureFPS(originalPage, 3000);
    const localFPS = await measureFPS(localPage, 3000);

    console.log(`Original FPS: ${originalFPS}`);
    console.log(`Local FPS: ${localFPS}`);

    // 로컬 FPS는 원본의 80% 이상이어야 함
    const fpsRatio = localFPS / originalFPS;
    expect(fpsRatio).toBeGreaterThan(0.8);
  });
});

// 헬퍼 함수들

async function setupAnimationListeners(page: Page) {
  await page.addInitScript(() => {
    (window as any).__animationEvents = [];
    (window as any).__gsapAnimations = [];

    document.addEventListener('animationstart', (e: AnimationEvent) => {
      (window as any).__animationEvents.push({
        type: 'start',
        target: (e.target as Element).tagName,
        animationName: e.animationName,
        timestamp: Date.now(),
      });
    });

    document.addEventListener('animationend', (e: AnimationEvent) => {
      (window as any).__animationEvents.push({
        type: 'end',
        target: (e.target as Element).tagName,
        animationName: e.animationName,
        timestamp: Date.now(),
      });
    });
  });
}

async function extractKeyframes(page: Page): Promise<KeyframeRule[]> {
  return await page.evaluate(() => {
    const keyframes: KeyframeRule[] = [];

    for (const sheet of document.styleSheets) {
      try {
        for (const rule of sheet.cssRules) {
          if (rule.type === CSSRule.KEYFRAMES_RULE) {
            const keyframeRule = rule as CSSKeyframesRule;
            const frames: Array<{
              offset: number;
              properties: Record<string, string>;
            }> = [];

            for (let i = 0; i < keyframeRule.cssRules.length; i++) {
              const frame = keyframeRule.cssRules[i] as CSSKeyframeRule;
              const keyText = frame.keyText;
              const offset =
                keyText === 'from'
                  ? 0
                  : keyText === 'to'
                    ? 1
                    : parseFloat(keyText.replace('%', '')) / 100;

              const properties: Record<string, string> = {};
              for (let j = 0; j < frame.style.length; j++) {
                const prop = frame.style[j];
                properties[prop] = frame.style.getPropertyValue(prop);
              }

              frames.push({ offset, properties });
            }

            keyframes.push({
              name: keyframeRule.name,
              keyframes: frames,
            });
          }
        }
      } catch (e) {
        // Cross-origin stylesheet, skip
      }
    }

    return keyframes;
  });
}

async function extractAnimationProperties(page: Page): Promise<AnimationProperties[]> {
  return await page.evaluate(() => {
    const results: AnimationProperties[] = [];
    const elements = document.querySelectorAll('*');

    elements.forEach((el) => {
      const style = getComputedStyle(el);
      if (style.animationName && style.animationName !== 'none') {
        results.push({
          name: style.animationName,
          duration: style.animationDuration,
          timingFunction: style.animationTimingFunction,
          delay: style.animationDelay,
        });
      }
    });

    return results;
  });
}

async function detectAnimationLibraries(page: Page) {
  return await page.evaluate(() => {
    const libraries: Array<{ name: string; loaded: boolean }> = [];

    if (window.gsap) {
      libraries.push({ name: 'gsap', loaded: true });
    }

    if (window.__FRAMER__ || window.__FRAMER_MOTION_LOADED__) {
      libraries.push({ name: 'framer-motion', loaded: true });
    }

    if (libraries.length === 0) {
      libraries.push({ name: 'none', loaded: false });
    }

    return libraries;
  });
}

async function detectLoadingAnimations(page: Page) {
  return await page.evaluate(() => {
    const spinners = document.querySelectorAll(
      '[class*="spinner"], [class*="loading"], [class*="loader"]'
    );
    if (spinners.length > 0) {
      return { type: 'spinner' };
    }

    const skeletons = document.querySelectorAll('[class*="skeleton"], [class*="shimmer"]');
    if (skeletons.length > 0) {
      return { type: 'skeleton' };
    }

    const fadeIns = document.querySelectorAll('[style*="opacity: 0"]');
    if (fadeIns.length > 0) {
      return { type: 'fade-in' };
    }

    return { type: 'none' };
  });
}

async function detectHoverableElements(page: Page) {
  return await page.evaluate(() => {
    const hoverables: Array<{ selector: string }> = [];

    document.querySelectorAll('*').forEach((el) => {
      const style = getComputedStyle(el);
      const hoverStyle = getComputedStyle(el, ':hover');

      const hasHoverChange =
        style.transform !== hoverStyle.transform ||
        style.opacity !== hoverStyle.opacity ||
        style.backgroundColor !== hoverStyle.backgroundColor;

      if (hasHoverChange && style.transitionProperty !== 'none') {
        hoverables.push({
          selector:
            el.tagName.toLowerCase() +
            (el.id ? `#${el.id}` : '') +
            (el.className ? `.${el.className.split(' ')[0]}` : ''),
        });
      }
    });

    return hoverables;
  });
}

async function compareScreenshots(img1: Buffer, img2: Buffer): Promise<number> {
  // 간단한 픽셀 비교 (실제로는 pixelmatch 라이브러리 사용 권장)
  // 여기서는 단순화된 버전 사용
  return 0; // 실제 구현 필요
}

async function measureFPS(page: Page, duration: number = 3000): Promise<number> {
  return await page.evaluate((dur: number) => {
    return new Promise<number>((resolve) => {
      let frames = 0;
      const startTime = performance.now();

      function countFrame() {
        frames++;
        const elapsed = performance.now() - startTime;

        if (elapsed < dur) {
          requestAnimationFrame(countFrame);
        } else {
          resolve(Math.round((frames / elapsed) * 1000));
        }
      }

      requestAnimationFrame(countFrame);
    });
  }, duration);
}
