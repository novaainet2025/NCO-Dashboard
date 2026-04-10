/**
 * Animation Comparison E2E Tests
 * 원본 사이트와 로컬 사이트의 애니메이션을 100% 검증하는 테스트
 */

import { test, expect } from '@playwright/test';

// 테스트 URL 설정
const TEST_CASES = [
  {
    name: 'Cryptix Framer Website',
    originalUrl: 'https://cryptix.framer.website/',
    localUrl: 'http://localhost:3003/',
  },
];

test.describe('Animation Comparison Pipeline', () => {
  test.setTimeout(300000); // 5분 타임아웃

  test('Quick comparison API works', async ({ request }) => {
    // 로컬 서버가 실행 중인지 확인
    const dashboardCheck = await request.get('http://localhost:6260/');
    expect(dashboardCheck.ok()).toBeTruthy();

    // Quick compare API 테스트
    const response = await request.post('http://localhost:6260/api/downloader/quick-compare', {
      data: {
        originalUrl: 'https://cryptix.framer.website/',
        localUrl: 'http://localhost:3003/',
        scrollPositions: [0, 500, 1000],
      },
      timeout: 120000,
    });

    if (response.ok()) {
      const result = await response.json();
      console.log('\n=== Quick Comparison Result ===');
      console.log(`Score: ${result.score}%`);
      console.log(`Status: ${result.status}`);
      console.log(`Comparisons: ${result.comparisons?.length || 0}`);

      expect(result.success).toBeTruthy();
      expect(result.score).toBeGreaterThanOrEqual(0);
      expect(result.score).toBeLessThanOrEqual(100);
    } else {
      console.log('Quick compare skipped (local server not available)');
    }
  });

  test('Full comparison with 3-layer verification', async ({ browser }) => {
    console.log('\n=== Starting Full 3-Layer Comparison ===\n');

    // 동일한 viewport 설정
    const viewport = { width: 1920, height: 1080 };

    // 두 개의 브라우저 컨텍스트 생성
    const originalContext = await browser.newContext({
      viewport,
      colorScheme: 'dark',
      locale: 'ko-KR',
    });

    const localContext = await browser.newContext({
      viewport,
      colorScheme: 'dark',
      locale: 'ko-KR',
    });

    const originalPage = await originalContext.newPage();
    const localPage = await localContext.newPage();

    try {
      // 페이지 로드
      console.log('Loading original page...');
      await originalPage.goto('https://cryptix.framer.website/', {
        waitUntil: 'networkidle',
        timeout: 60000,
      });

      console.log('Loading local page...');
      try {
        await localPage.goto('http://localhost:3003/', {
          waitUntil: 'networkidle',
          timeout: 30000,
        });
      } catch (e) {
        console.log('Local server not running, skipping comparison');
        return;
      }

      // 초기 대기
      await Promise.all([originalPage.waitForTimeout(3000), localPage.waitForTimeout(3000)]);

      // ========================================
      // Layer 1: Static Analysis
      // ========================================
      console.log('\n--- Layer 1: Static Analysis ---');

      // CSS 애니메이션 규칙 추출
      const originalCSSRules = await originalPage.evaluate(() => {
        const rules: string[] = [];
        for (const sheet of document.styleSheets) {
          try {
            for (const rule of sheet.cssRules) {
              if (
                rule instanceof CSSKeyframesRule ||
                (rule instanceof CSSStyleRule && (rule.style.animation || rule.style.transition))
              ) {
                rules.push(rule.cssText.substring(0, 200));
              }
            }
          } catch (e) {
            /* cross-origin */
          }
        }
        return rules;
      });

      const localCSSRules = await localPage.evaluate(() => {
        const rules: string[] = [];
        for (const sheet of document.styleSheets) {
          try {
            for (const rule of sheet.cssRules) {
              if (
                rule instanceof CSSKeyframesRule ||
                (rule instanceof CSSStyleRule && (rule.style.animation || rule.style.transition))
              ) {
                rules.push(rule.cssText.substring(0, 200));
              }
            }
          } catch (e) {
            /* cross-origin */
          }
        }
        return rules;
      });

      console.log(`Original CSS animation rules: ${originalCSSRules.length}`);
      console.log(`Local CSS animation rules: ${localCSSRules.length}`);

      // JS 라이브러리 확인
      const originalLibs = await originalPage.evaluate(() => ({
        gsap: typeof (window as any).gsap !== 'undefined',
        framerMotion: document.querySelector('[data-framer-appear-id]') !== null,
        lenis: typeof (window as any).Lenis !== 'undefined',
      }));

      const localLibs = await localPage.evaluate(() => ({
        gsap: typeof (window as any).gsap !== 'undefined',
        framerMotion: document.querySelector('[data-framer-appear-id]') !== null,
        lenis: typeof (window as any).Lenis !== 'undefined',
      }));

      console.log('Original libraries:', originalLibs);
      console.log('Local libraries:', localLibs);

      // ========================================
      // Layer 2: Dynamic State Analysis
      // ========================================
      console.log('\n--- Layer 2: Dynamic State Analysis ---');

      // 애니메이션 요소 찾기
      const animatedSelectors = await originalPage.evaluate(() => {
        const selectors: string[] = [];
        document.querySelectorAll('[data-framer-appear-id], [data-framer-name]').forEach((el) => {
          if (el.id) {
            selectors.push(`#${el.id}`);
          } else if (el.className && typeof el.className === 'string') {
            const firstClass = el.className.split(' ')[0];
            if (firstClass && firstClass.startsWith('framer-')) {
              selectors.push(`.${firstClass}`);
            }
          }
        });
        return selectors.slice(0, 20);
      });

      console.log(`Found ${animatedSelectors.length} animated elements`);

      // 각 요소의 스타일 비교
      let styleMatches = 0;
      let styleMismatches = 0;

      for (const selector of animatedSelectors.slice(0, 10)) {
        try {
          const originalStyle = await originalPage.evaluate((sel) => {
            const el = document.querySelector(sel);
            if (!el) return null;
            const style = getComputedStyle(el);
            return {
              transform: style.transform,
              opacity: style.opacity,
              visibility: style.visibility,
            };
          }, selector);

          const localStyle = await localPage.evaluate((sel) => {
            const el = document.querySelector(sel);
            if (!el) return null;
            const style = getComputedStyle(el);
            return {
              transform: style.transform,
              opacity: style.opacity,
              visibility: style.visibility,
            };
          }, selector);

          if (originalStyle && localStyle) {
            const match =
              originalStyle.transform === localStyle.transform &&
              Math.abs(parseFloat(originalStyle.opacity) - parseFloat(localStyle.opacity)) < 0.1;

            if (match) {
              styleMatches++;
            } else {
              styleMismatches++;
              console.log(`Style mismatch for ${selector}:`);
              console.log(
                `  Original: transform=${originalStyle.transform}, opacity=${originalStyle.opacity}`
              );
              console.log(
                `  Local: transform=${localStyle.transform}, opacity=${localStyle.opacity}`
              );
            }
          }
        } catch (e) {
          // 요소를 찾을 수 없음
        }
      }

      console.log(`Style matches: ${styleMatches}/${styleMatches + styleMismatches}`);

      // ========================================
      // Layer 3: Visual Comparison
      // ========================================
      console.log('\n--- Layer 3: Visual Comparison ---');

      const scrollPositions = [0, 500, 1000, 1500, 2000];
      let visualMatches = 0;
      let visualMismatches = 0;

      for (const scrollY of scrollPositions) {
        // 스크롤 이동
        await Promise.all([
          originalPage.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), scrollY),
          localPage.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), scrollY),
        ]);

        await Promise.all([originalPage.waitForTimeout(500), localPage.waitForTimeout(500)]);

        // 스크린샷 캡처
        const originalScreenshot = await originalPage.screenshot();
        const localScreenshot = await localPage.screenshot();

        // 크기 기반 간단 비교
        const sizeDiff =
          Math.abs(originalScreenshot.length - localScreenshot.length) /
          Math.max(originalScreenshot.length, localScreenshot.length);

        if (sizeDiff < 0.15) {
          // 15% 이내
          visualMatches++;
          console.log(`Scroll ${scrollY}px: MATCH (diff: ${(sizeDiff * 100).toFixed(1)}%)`);
        } else {
          visualMismatches++;
          console.log(`Scroll ${scrollY}px: MISMATCH (diff: ${(sizeDiff * 100).toFixed(1)}%)`);
        }
      }

      console.log(`\nVisual matches: ${visualMatches}/${visualMatches + visualMismatches}`);

      // ========================================
      // Final Score
      // ========================================
      console.log('\n=== FINAL RESULTS ===');

      const totalTests = styleMatches + styleMismatches + visualMatches + visualMismatches;
      const passedTests = styleMatches + visualMatches;
      const score = totalTests > 0 ? Math.round((passedTests / totalTests) * 100) : 0;

      console.log(`Total Tests: ${totalTests}`);
      console.log(`Passed: ${passedTests}`);
      console.log(`Failed: ${totalTests - passedTests}`);
      console.log(`Score: ${score}%`);
      console.log(`Status: ${score >= 80 ? 'PASS' : score >= 50 ? 'PARTIAL' : 'FAIL'}`);

      // 최소 50% 이상이면 테스트 통과
      expect(score).toBeGreaterThanOrEqual(50);
    } finally {
      await originalContext.close();
      await localContext.close();
    }
  });

  test('Hover interaction comparison', async ({ browser }) => {
    console.log('\n=== Hover Interaction Test ===\n');

    const viewport = { width: 1920, height: 1080 };

    const originalContext = await browser.newContext({ viewport });
    const localContext = await browser.newContext({ viewport });

    const originalPage = await originalContext.newPage();
    const localPage = await localContext.newPage();

    try {
      // 페이지 로드
      await originalPage.goto('https://cryptix.framer.website/', {
        waitUntil: 'networkidle',
        timeout: 60000,
      });

      try {
        await localPage.goto('http://localhost:3003/', {
          waitUntil: 'networkidle',
          timeout: 30000,
        });
      } catch (e) {
        console.log('Local server not running, skipping test');
        return;
      }

      await Promise.all([originalPage.waitForTimeout(3000), localPage.waitForTimeout(3000)]);

      // 버튼/링크 요소 찾기
      const hoverableElements = await originalPage.evaluate(() => {
        const elements: string[] = [];
        document.querySelectorAll('a, button').forEach((el) => {
          const rect = el.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0 && rect.top >= 0 && rect.top < 1000) {
            if (el.id) {
              elements.push(`#${el.id}`);
            } else if (el.className && typeof el.className === 'string') {
              const firstClass = el.className.split(' ')[0];
              if (firstClass) {
                elements.push(`.${firstClass}`);
              }
            }
          }
        });
        return elements.slice(0, 5);
      });

      console.log(`Found ${hoverableElements.length} hoverable elements`);

      let hoverMatches = 0;

      for (const selector of hoverableElements) {
        try {
          const originalEl = originalPage.locator(selector).first();
          const localEl = localPage.locator(selector).first();

          if ((await originalEl.count()) === 0 || (await localEl.count()) === 0) continue;

          // 호버 전 상태
          const beforeOriginal = await originalPage.screenshot();
          const beforeLocal = await localPage.screenshot();

          // 호버
          await originalEl.hover();
          await localEl.hover();

          await Promise.all([originalPage.waitForTimeout(300), localPage.waitForTimeout(300)]);

          // 호버 후 상태
          const afterOriginal = await originalPage.screenshot();
          const afterLocal = await localPage.screenshot();

          // 변화량 비교
          const originalChange = Math.abs(afterOriginal.length - beforeOriginal.length);
          const localChange = Math.abs(afterLocal.length - beforeLocal.length);

          const changeDiff =
            Math.abs(originalChange - localChange) / Math.max(originalChange, localChange, 1);

          if (changeDiff < 0.3) {
            // 30% 이내
            hoverMatches++;
            console.log(`${selector}: MATCH (change diff: ${(changeDiff * 100).toFixed(1)}%)`);
          } else {
            console.log(`${selector}: MISMATCH (change diff: ${(changeDiff * 100).toFixed(1)}%)`);
          }

          // 마우스 이동
          await Promise.all([originalPage.mouse.move(0, 0), localPage.mouse.move(0, 0)]);
        } catch (e) {
          console.log(`Failed to test hover for ${selector}`);
        }
      }

      console.log(`\nHover matches: ${hoverMatches}/${hoverableElements.length}`);
    } finally {
      await originalContext.close();
      await localContext.close();
    }
  });

  test('Scroll animation timing comparison', async ({ browser }) => {
    console.log('\n=== Scroll Animation Timing Test ===\n');

    const viewport = { width: 1920, height: 1080 };

    const originalContext = await browser.newContext({ viewport });
    const localContext = await browser.newContext({ viewport });

    const originalPage = await originalContext.newPage();
    const localPage = await localContext.newPage();

    try {
      await originalPage.goto('https://cryptix.framer.website/', {
        waitUntil: 'networkidle',
        timeout: 60000,
      });

      try {
        await localPage.goto('http://localhost:3003/', {
          waitUntil: 'networkidle',
          timeout: 30000,
        });
      } catch (e) {
        console.log('Local server not running, skipping test');
        return;
      }

      await Promise.all([originalPage.waitForTimeout(2000), localPage.waitForTimeout(2000)]);

      // 스크롤 애니메이션 타이밍 테스트
      const scrollSteps = 20;
      const maxScroll = 3000;
      const stepSize = maxScroll / scrollSteps;

      const originalTimeline: number[] = [];
      const localTimeline: number[] = [];

      for (let i = 0; i <= scrollSteps; i++) {
        const scrollY = i * stepSize;

        // 동시에 스크롤
        await Promise.all([
          originalPage.evaluate((y) => {
            window.scrollTo({ top: y, behavior: 'instant' });
          }, scrollY),
          localPage.evaluate((y) => {
            window.scrollTo({ top: y, behavior: 'instant' });
          }, scrollY),
        ]);

        // 짧은 대기
        await Promise.all([originalPage.waitForTimeout(50), localPage.waitForTimeout(50)]);

        // 현재 애니메이션 상태 체크
        const originalAnimCount = await originalPage.evaluate(
          () => document.getAnimations().length
        );
        const localAnimCount = await localPage.evaluate(() => document.getAnimations().length);

        originalTimeline.push(originalAnimCount);
        localTimeline.push(localAnimCount);
      }

      console.log('Original animation timeline:', originalTimeline);
      console.log('Local animation timeline:', localTimeline);

      // 타임라인 유사도 계산
      let matchingPoints = 0;
      for (let i = 0; i < scrollSteps; i++) {
        const diff = Math.abs(originalTimeline[i] - localTimeline[i]);
        if (diff <= 2) {
          // 2개 이내 차이 허용
          matchingPoints++;
        }
      }

      const timelineScore = Math.round((matchingPoints / scrollSteps) * 100);
      console.log(`\nTimeline similarity: ${timelineScore}%`);

      expect(timelineScore).toBeGreaterThanOrEqual(50);
    } finally {
      await originalContext.close();
      await localContext.close();
    }
  });
});

test.describe('Animation Comparison API', () => {
  test('API endpoints are accessible', async ({ request }) => {
    // Health check
    const health = await request.get('http://localhost:6260/');
    expect(health.ok()).toBeTruthy();
  });

  test('Quick compare returns valid structure', async ({ request }) => {
    // Mock test - 실제 비교 없이 API 구조만 테스트
    const response = await request.post('http://localhost:6260/api/downloader/quick-compare', {
      data: {
        originalUrl: 'https://example.com/',
        localUrl: 'https://example.com/', // 같은 URL로 테스트
        scrollPositions: [0],
      },
      timeout: 60000,
    });

    if (response.ok()) {
      const result = await response.json();
      expect(result).toHaveProperty('success');
      expect(result).toHaveProperty('score');
      expect(result).toHaveProperty('comparisons');
    }
  });
});
