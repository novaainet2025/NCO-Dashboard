/**
 * 웹사이트 애니메이션 향상된 검증 테스트 (Round 3)
 *
 * 실용적 "100% 검증" 접근:
 * - 기능적 동등성: 100% 정확도 필수
 * - 시각적 동등성: 허용 오차 내 동일성
 * - 시간적 동등성: 허용 오차 내 동일성
 */

import { test, expect, Page, BrowserContext } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';

// ============================================================================
// 타입 정의
// ============================================================================

interface VerificationTolerance {
  pixelDiff: {
    threshold: number; // 픽셀 차이 임계값 (%)
    colorTolerance: number; // 색상 차이 허용 범위 (RGB)
  };
  timing: {
    duration: number; // 애니메이션 지속시간 차이 (ms)
    delay: number; // 지연시간 차이 (ms)
    fps: number; // FPS 차이 허용
  };
  functional: {
    triggerAccuracy: number; // 트리거 정확도 (%)
    stateConsistency: number; // 상태 일관성 (%)
  };
}

interface AnimationTimeline {
  keyframes: Array<{
    time: number;
    offset: number;
    computedStyles: Record<string, string>;
    transform: string;
    opacity: number;
  }>;
}

interface ComputedStyleSnapshot {
  timestamp: number;
  transform: string;
  opacity: number;
  [key: string]: string | number;
}

interface VerificationResult {
  success: boolean;
  score: number;
  details: Record<string, any>;
  tolerance: VerificationTolerance;
}

// ============================================================================
// 기본 설정
// ============================================================================

const ORIGINAL_URL = process.env.ORIGINAL_URL || 'https://wallettemplate.framer.website/';
const LOCAL_URL =
  process.env.LOCAL_URL ||
  'http://localhost:6260/api/downloader/preview?taskId=dl-1766645024572-7vnxg3n';

const DEFAULT_TOLERANCE: VerificationTolerance = {
  pixelDiff: {
    threshold: 0.5,
    colorTolerance: 2,
  },
  timing: {
    duration: 50,
    delay: 10,
    fps: 2,
  },
  functional: {
    triggerAccuracy: 100,
    stateConsistency: 100,
  },
};

// ============================================================================
// 환경 고정 유틸리티
// ============================================================================

async function fixEnvironment(page: Page) {
  await page.addInitScript(() => {
    // 시간 고정 (선택적 - 필요시 활성화)
    // const fixedTime = Date.now();
    // Date.now = () => fixedTime;
    // performance.now = () => fixedTime;

    // 랜덤 시드 고정
    let seed = 12345;
    Math.random = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };

    // 애니메이션 이벤트 추적
    (window as any).__animationEvents = [];
    (window as any).__gsapAnimations = [];
    (window as any).__scrollTriggers = [];

    // CSS 애니메이션 이벤트 리스너
    document.addEventListener('animationstart', (e: AnimationEvent) => {
      (window as any).__animationEvents.push({
        type: 'start',
        target: (e.target as Element).tagName,
        animationName: e.animationName,
        timestamp: performance.now(),
      });
    });

    document.addEventListener('animationend', (e: AnimationEvent) => {
      (window as any).__animationEvents.push({
        type: 'end',
        target: (e.target as Element).tagName,
        animationName: e.animationName,
        timestamp: performance.now(),
      });
    });

    // GSAP 후킹
    if (window.gsap) {
      const originalTo = window.gsap.to;
      window.gsap.to = function (...args: any[]) {
        const result = originalTo.apply(this, args);
        (window as any).__gsapAnimations.push({
          type: 'to',
          target: args[0],
          vars: args[1],
          timestamp: performance.now(),
        });
        return result;
      };
    }

    // Intersection Observer 후킹
    const OriginalIntersectionObserver = window.IntersectionObserver;
    window.IntersectionObserver = class extends OriginalIntersectionObserver {
      constructor(callback: any, options?: IntersectionObserverInit) {
        super((entries, observer) => {
          entries.forEach((entry) => {
            (window as any).__scrollTriggers.push({
              target: entry.target,
              isIntersecting: entry.isIntersecting,
              intersectionRatio: entry.intersectionRatio,
              timestamp: performance.now(),
            });
          });
          callback(entries, observer);
        }, options);
      }
    };
  });
}

// ============================================================================
// CSS 애니메이션 검증
// ============================================================================

async function extractKeyframes(page: Page) {
  return await page.evaluate(() => {
    const keyframes: Array<{
      name: string;
      keyframes: Array<{ offset: number; properties: Record<string, string> }>;
    }> = [];

    for (const sheet of document.styleSheets) {
      try {
        for (const rule of sheet.cssRules) {
          if (rule.type === CSSRule.KEYFRAMES_RULE) {
            const keyframeRule = rule as CSSKeyframesRule;
            const frames: Array<{ offset: number; properties: Record<string, string> }> = [];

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

async function captureAnimationTimeline(
  page: Page,
  selector: string,
  duration: number = 1000
): Promise<AnimationTimeline> {
  return await page.evaluate(
    ({ sel, dur }) => {
      return new Promise<AnimationTimeline>((resolve) => {
        const element = document.querySelector(sel) as HTMLElement;
        if (!element) {
          resolve({ keyframes: [] });
          return;
        }

        const timeline: AnimationTimeline['keyframes'] = [];
        const startTime = performance.now();
        const interval = 50; // 50ms 간격

        const capture = () => {
          const elapsed = performance.now() - startTime;
          if (elapsed >= dur) {
            resolve({ keyframes: timeline });
            return;
          }

          const style = getComputedStyle(element);
          const offset = elapsed / dur;

          timeline.push({
            time: elapsed,
            offset,
            computedStyles: {
              transform: style.transform,
              opacity: style.opacity,
            },
            transform: style.transform,
            opacity: parseFloat(style.opacity) || 1,
          });

          setTimeout(capture, interval);
        };

        capture();
      });
    },
    { sel: selector, dur: duration }
  );
}

async function trackComputedStyles(
  page: Page,
  selector: string,
  properties: string[],
  interval: number = 50
): Promise<ComputedStyleSnapshot[]> {
  return await page.evaluate(
    ({ sel, props, intv }) => {
      return new Promise<ComputedStyleSnapshot[]>((resolve) => {
        const element = document.querySelector(sel) as HTMLElement;
        if (!element) {
          resolve([]);
          return;
        }

        const snapshots: ComputedStyleSnapshot[] = [];
        const startTime = performance.now();
        const duration = 1000; // 1초간 추적

        const capture = () => {
          const elapsed = performance.now() - startTime;
          if (elapsed >= duration) {
            resolve(snapshots);
            return;
          }

          const style = getComputedStyle(element);
          const snapshot: ComputedStyleSnapshot = {
            timestamp: elapsed,
          };

          props.forEach((prop) => {
            snapshot[prop] = style.getPropertyValue(prop) || (style as any)[prop] || '';
          });

          snapshots.push(snapshot);
          setTimeout(capture, intv);
        };

        capture();
      });
    },
    { sel: selector, props: properties, intv: interval }
  );
}

async function verifyCSSAnimation(
  originalPage: Page,
  localPage: Page,
  selector: string,
  tolerance: VerificationTolerance
): Promise<VerificationResult> {
  // 1. Keyframes 추출 및 비교
  const [origKeyframes, localKeyframes] = await Promise.all([
    extractKeyframes(originalPage),
    extractKeyframes(localPage),
  ]);

  const origNames = new Set(origKeyframes.map((k) => k.name));
  const localNames = new Set(localKeyframes.map((k) => k.name));
  const missing = [...origNames].filter((name) => !localNames.has(name));
  const keyframeMatch = missing.length === 0;

  // 2. 애니메이션 타임라인 캡처
  const [origTimeline, localTimeline] = await Promise.all([
    captureAnimationTimeline(originalPage, selector, 1000),
    captureAnimationTimeline(localPage, selector, 1000),
  ]);

  // 3. 타임라인 비교
  let timelineMatch = true;
  const timelineDiffs: number[] = [];

  if (origTimeline.keyframes.length > 0 && localTimeline.keyframes.length > 0) {
    const minLength = Math.min(origTimeline.keyframes.length, localTimeline.keyframes.length);

    for (let i = 0; i < minLength; i++) {
      const orig = origTimeline.keyframes[i];
      const local = localTimeline.keyframes[i];
      const timeDiff = Math.abs(orig.time - local.time);
      timelineDiffs.push(timeDiff);

      if (timeDiff > tolerance.timing.duration) {
        timelineMatch = false;
      }
    }
  }

  // 4. 계산된 스타일 변화 추적
  const [origStyles, localStyles] = await Promise.all([
    trackComputedStyles(originalPage, selector, ['transform', 'opacity'], 50),
    trackComputedStyles(localPage, selector, ['transform', 'opacity'], 50),
  ]);

  let styleMatch = true;
  const styleDiffs: number[] = [];

  if (origStyles.length > 0 && localStyles.length > 0) {
    const minLength = Math.min(origStyles.length, localStyles.length);
    for (let i = 0; i < minLength; i++) {
      const origOpacity = parseFloat(String(origStyles[i].opacity || 1));
      const localOpacity = parseFloat(String(localStyles[i].opacity || 1));
      const opacityDiff = Math.abs(origOpacity - localOpacity);
      styleDiffs.push(opacityDiff);

      if (opacityDiff > 0.1) {
        // opacity 차이 0.1 이상 시 불일치
        styleMatch = false;
      }
    }
  }

  const success = keyframeMatch && timelineMatch && styleMatch;
  const score = success
    ? 100
    : (keyframeMatch ? 40 : 0) + (timelineMatch ? 30 : 0) + (styleMatch ? 30 : 0);

  return {
    success,
    score,
    details: {
      keyframeMatch,
      timelineMatch,
      styleMatch,
      missingKeyframes: missing,
      timelineDiffs: timelineDiffs.slice(0, 5), // 처음 5개만
      styleDiffs: styleDiffs.slice(0, 5),
    },
    tolerance,
  };
}

// ============================================================================
// 스크롤 트리거 검증
// ============================================================================

async function extractIntersectionObservers(page: Page) {
  return await page.evaluate(() => {
    return (window as any).__scrollTriggers || [];
  });
}

async function simulateScrollAndCapture(
  page: Page,
  scrollPath: number[]
): Promise<Array<{ scrollY: number; triggers: any[] }>> {
  const results: Array<{ scrollY: number; triggers: any[] }> = [];

  for (const scrollY of scrollPath) {
    await page.evaluate((y) => {
      window.scrollTo(0, y);
    }, scrollY);

    await page.waitForTimeout(100);

    const triggers = await page.evaluate(() => {
      return (window as any).__scrollTriggers || [];
    });

    results.push({ scrollY, triggers });
  }

  return results;
}

async function captureElementStates(page: Page): Promise<
  Array<{
    selector: string;
    transform: string;
    opacity: number;
  }>
> {
  return await page.evaluate(() => {
    const states: Array<{ selector: string; transform: string; opacity: number }> = [];
    const animatedElements = document.querySelectorAll('[style*="transform"], [class*="animate"]');

    animatedElements.forEach((el, idx) => {
      const style = getComputedStyle(el);
      states.push({
        selector: `${el.tagName.toLowerCase()}[${idx}]`,
        transform: style.transform,
        opacity: parseFloat(style.opacity) || 1,
      });
    });

    return states;
  });
}

async function verifyScrollTriggers(
  originalPage: Page,
  localPage: Page,
  scrollPath: number[],
  tolerance: VerificationTolerance
): Promise<VerificationResult> {
  // Intersection Observer 설정 추출
  const [origObservers, localObservers] = await Promise.all([
    extractIntersectionObservers(originalPage),
    extractIntersectionObservers(localPage),
  ]);

  // 스크롤 시뮬레이션 및 트리거 캡처
  const [origTriggers, localTriggers] = await Promise.all([
    simulateScrollAndCapture(originalPage, scrollPath),
    simulateScrollAndCapture(localPage, scrollPath),
  ]);

  // 트리거 정확도 검증
  let triggerMatch = true;
  const triggerDiffs: number[] = [];

  for (let i = 0; i < scrollPath.length; i++) {
    const origCount = origTriggers[i]?.triggers?.length || 0;
    const localCount = localTriggers[i]?.triggers?.length || 0;
    const diff = Math.abs(origCount - localCount);
    triggerDiffs.push(diff);

    if (diff > 0) {
      triggerMatch = false;
    }
  }

  // 각 스크롤 위치에서 요소 상태 비교
  const stateComparisons: boolean[] = [];

  for (const scrollY of scrollPath) {
    await Promise.all([
      originalPage.evaluate((y) => window.scrollTo(0, y), scrollY),
      localPage.evaluate((y) => window.scrollTo(0, y), scrollY),
    ]);

    await Promise.all([originalPage.waitForTimeout(100), localPage.waitForTimeout(100)]);

    const [origState, localState] = await Promise.all([
      captureElementStates(originalPage),
      captureElementStates(localPage),
    ]);

    // 상태 일치 확인
    const stateMatch =
      origState.length === localState.length &&
      origState.every((orig, idx) => {
        const local = localState[idx];
        if (!local) return false;
        const opacityMatch = Math.abs(orig.opacity - local.opacity) < 0.1;
        return opacityMatch;
      });

    stateComparisons.push(stateMatch);
  }

  const allStatesMatch = stateComparisons.every((match) => match);
  const success = triggerMatch && allStatesMatch;
  const score = success ? 100 : (triggerMatch ? 50 : 0) + (allStatesMatch ? 50 : 0);

  return {
    success,
    score,
    details: {
      triggerMatch,
      stateMatch: allStatesMatch,
      triggerDiffs,
      stateComparisons,
    },
    tolerance,
  };
}

// ============================================================================
// 호버 애니메이션 검증
// ============================================================================

async function captureComputedStyle(page: Page, selector: string): Promise<ComputedStyleSnapshot> {
  return await page.evaluate((sel) => {
    const element = document.querySelector(sel) as HTMLElement;
    if (!element) {
      return { timestamp: Date.now(), transform: '', opacity: 1 };
    }

    const style = getComputedStyle(element);
    return {
      timestamp: Date.now(),
      transform: style.transform,
      opacity: parseFloat(style.opacity) || 1,
    };
  }, selector);
}

async function captureHoverAnimation(
  page: Page,
  selector: string
): Promise<{
  before: ComputedStyleSnapshot;
  transition: ComputedStyleSnapshot[];
  after: ComputedStyleSnapshot;
  duration: number;
}> {
  const before = await captureComputedStyle(page, selector);

  await page.hover(selector);

  const transition: ComputedStyleSnapshot[] = [];
  const startTime = Date.now();

  // 트랜지션 중간 상태 캡처 (10ms 간격, 최대 1초)
  for (let i = 0; i < 100; i++) {
    await page.waitForTimeout(10);
    const state = await captureComputedStyle(page, selector);
    transition.push(state);

    if (Date.now() - startTime >= 1000) break;
  }

  const after = await captureComputedStyle(page, selector);
  const duration = Date.now() - startTime;

  return { before, transition, after, duration };
}

async function verifyHoverAnimation(
  originalPage: Page,
  localPage: Page,
  selector: string,
  tolerance: VerificationTolerance
): Promise<VerificationResult> {
  const [origHover, localHover] = await Promise.all([
    captureHoverAnimation(originalPage, selector),
    captureHoverAnimation(localPage, selector),
  ]);

  // 트랜지션 중간 상태 비교
  let transitionMatch = true;
  const transitionDiffs: number[] = [];

  if (origHover.transition.length > 0 && localHover.transition.length > 0) {
    const minLength = Math.min(origHover.transition.length, localHover.transition.length);
    for (let i = 0; i < minLength; i++) {
      const opacityDiff = Math.abs(
        origHover.transition[i].opacity - localHover.transition[i].opacity
      );
      transitionDiffs.push(opacityDiff);

      if (opacityDiff > 0.1) {
        transitionMatch = false;
      }
    }
  }

  // 최종 상태 비교
  const finalOpacityDiff = Math.abs(origHover.after.opacity - localHover.after.opacity);
  const finalStateMatch = finalOpacityDiff < 0.1;

  // 응답 시간 비교
  const responseTimeDiff = Math.abs(origHover.duration - localHover.duration);
  const responseTimeMatch = responseTimeDiff < tolerance.timing.delay;

  const success = transitionMatch && finalStateMatch && responseTimeMatch;
  const score = success
    ? 100
    : (transitionMatch ? 40 : 0) + (finalStateMatch ? 40 : 0) + (responseTimeMatch ? 20 : 0);

  return {
    success,
    score,
    details: {
      transitionMatch,
      finalStateMatch,
      responseTimeMatch,
      transitionDiffs: transitionDiffs.slice(0, 5),
      finalOpacityDiff,
      responseTimeDiff,
    },
    tolerance,
  };
}

// ============================================================================
// 통합 검증 테스트
// ============================================================================

test.describe('Enhanced Animation Verification (Round 3)', () => {
  let originalPage: Page;
  let localPage: Page;
  let context: BrowserContext;

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      deviceScaleFactor: 1,
    });

    originalPage = await context.newPage();
    localPage = await context.newPage();

    // 환경 고정
    await fixEnvironment(originalPage);
    await fixEnvironment(localPage);
  });

  test.afterAll(async () => {
    await originalPage.close();
    await localPage.close();
    await context.close();
  });

  test('1. CSS 애니메이션 검증 (Keyframes + Timeline + Computed Styles)', async () => {
    await Promise.all([
      originalPage.goto(ORIGINAL_URL, { waitUntil: 'networkidle' }),
      localPage.goto(LOCAL_URL, { waitUntil: 'networkidle' }),
    ]);

    await Promise.all([originalPage.waitForTimeout(3000), localPage.waitForTimeout(3000)]);

    // 애니메이션 요소 찾기
    const animatedSelector = await originalPage.evaluate(() => {
      const el = document.querySelector('[class*="animate"], [style*="animation"]') as HTMLElement;
      return el
        ? `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}${el.className ? `.${el.className.split(' ')[0]}` : ''}`
        : 'body';
    });

    const result = await verifyCSSAnimation(
      originalPage,
      localPage,
      animatedSelector,
      DEFAULT_TOLERANCE
    );

    console.log('CSS Animation Verification:', {
      success: result.success,
      score: result.score,
      details: result.details,
    });

    expect(result.success).toBe(true);
    expect(result.score).toBeGreaterThan(80);
  });

  test('2. 스크롤 트리거 애니메이션 검증', async () => {
    await Promise.all([
      originalPage.goto(ORIGINAL_URL, { waitUntil: 'networkidle' }),
      localPage.goto(LOCAL_URL, { waitUntil: 'networkidle' }),
    ]);

    await Promise.all([originalPage.waitForTimeout(3000), localPage.waitForTimeout(3000)]);

    const scrollPath = [0, 300, 600, 1000, 1500];

    const result = await verifyScrollTriggers(
      originalPage,
      localPage,
      scrollPath,
      DEFAULT_TOLERANCE
    );

    console.log('Scroll Trigger Verification:', {
      success: result.success,
      score: result.score,
      details: result.details,
    });

    expect(result.success).toBe(true);
    expect(result.score).toBeGreaterThan(80);
  });

  test('3. 호버 애니메이션 검증 (트랜지션 중간 상태 포함)', async () => {
    await Promise.all([
      originalPage.goto(ORIGINAL_URL, { waitUntil: 'networkidle' }),
      localPage.goto(LOCAL_URL, { waitUntil: 'networkidle' }),
    ]);

    await Promise.all([originalPage.waitForTimeout(3000), localPage.waitForTimeout(3000)]);

    // 호버 가능한 요소 찾기
    const hoverableSelector = await originalPage.evaluate(() => {
      const buttons = document.querySelectorAll('button, a, [class*="hover"]');
      return buttons.length > 0
        ? `${buttons[0].tagName.toLowerCase()}${buttons[0].id ? `#${buttons[0].id}` : ''}`
        : 'body';
    });

    const result = await verifyHoverAnimation(
      originalPage,
      localPage,
      hoverableSelector,
      DEFAULT_TOLERANCE
    );

    console.log('Hover Animation Verification:', {
      success: result.success,
      score: result.score,
      details: result.details,
    });

    expect(result.success).toBe(true);
    expect(result.score).toBeGreaterThan(80);
  });

  test('4. 종합 검증 리포트 생성', async () => {
    await Promise.all([
      originalPage.goto(ORIGINAL_URL, { waitUntil: 'networkidle' }),
      localPage.goto(LOCAL_URL, { waitUntil: 'networkidle' }),
    ]);

    await Promise.all([originalPage.waitForTimeout(3000), localPage.waitForTimeout(3000)]);

    const results = {
      css: await verifyCSSAnimation(originalPage, localPage, 'body', DEFAULT_TOLERANCE),
      scrollTriggers: await verifyScrollTriggers(
        originalPage,
        localPage,
        [0, 500, 1000],
        DEFAULT_TOLERANCE
      ),
      hover: await verifyHoverAnimation(originalPage, localPage, 'body', DEFAULT_TOLERANCE),
    };

    const overallSuccess = Object.values(results).every((r) => r.success);
    const overallScore = Math.round(
      Object.values(results).reduce((sum, r) => sum + r.score, 0) / Object.keys(results).length
    );

    const report = {
      timestamp: new Date().toISOString(),
      originalUrl: ORIGINAL_URL,
      localUrl: LOCAL_URL,
      overall: {
        success: overallSuccess,
        score: overallScore,
      },
      results,
      tolerance: DEFAULT_TOLERANCE,
    };

    // 리포트 저장
    const reportPath = path.join(
      process.cwd(),
      'test-results',
      'animation-verification-report.json'
    );
    fs.mkdirSync(path.dirname(reportPath), { recursive: true });
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));

    console.log('\n=== 종합 검증 리포트 ===');
    console.log(`전체 성공: ${overallSuccess ? '✓' : '✗'}`);
    console.log(`전체 점수: ${overallScore}/100`);
    console.log(`리포트 저장: ${reportPath}`);

    expect(overallSuccess).toBe(true);
    expect(overallScore).toBeGreaterThan(85);
  });
});
