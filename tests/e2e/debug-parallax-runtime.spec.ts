/**
 * 패럴랙스 런타임 디버그 테스트
 */

import { test, expect } from '@playwright/test';

test('패럴랙스 런타임 상세 디버그', async ({ browser }) => {
  const TASK_ID = 'dl-1766470016383-atw40no';
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();

  // 콘솔 로그 캡처
  page.on('console', (msg) => {
    const text = msg.text();
    if (text.includes('Parallax') || text.includes('Scroll') || text.includes('[NCO]')) {
      console.log('[CONSOLE]', text);
    }
  });

  await page.goto(
    `http://localhost:6260/api/downloader/preview?taskId=${TASK_ID}&file=index.html`,
    {
      waitUntil: 'networkidle',
      timeout: 30000,
    }
  );

  await page.waitForTimeout(3000);

  // 런타임 상세 상태 확인
  const runtimeState = await page.evaluate(() => {
    const runtime = (window as any).framerScrollParallax;
    if (!runtime) {
      return { error: 'Runtime not found' };
    }

    // 런타임이 찾은 요소들 상세 정보
    const heroes = (runtime.heroElements || []).map((item: any) => {
      const el = item.element;
      const style = getComputedStyle(el);
      const rect = el.getBoundingClientRect();

      return {
        type: item.type,
        initialOpacity: item.initialOpacity,
        initialTop: item.initialTop,
        tagName: el.tagName,
        className: el.className.substring(0, 50),
        textContent: el.textContent?.substring(0, 50),
        rect: { top: rect.top, height: rect.height },
        inlineStyle: {
          opacity: el.style.opacity || 'none',
          transform: el.style.transform || 'none',
        },
        computedStyle: {
          opacity: style.opacity,
          transform: style.transform,
        },
        hasDataFramerAppear: el.hasAttribute('data-framer-appear-id'),
        dataFramerAppearId: el.getAttribute('data-framer-appear-id'),
      };
    });

    return {
      exists: true,
      heroCount: runtime.heroElements?.length ?? 0,
      currentScrollY: window.scrollY,
      config: runtime.config?.heroParallax,
      heroes,
    };
  });

  console.log('\n=== 런타임 상세 상태 (scrollY=0) ===');
  console.log(JSON.stringify(runtimeState, null, 2));

  // 스크롤 후 상태
  await page.evaluate(() => window.scrollTo(0, 300));
  await page.waitForTimeout(500);

  const afterScrollState = await page.evaluate(() => {
    const runtime = (window as any).framerScrollParallax;
    if (!runtime) return { error: 'Runtime not found' };

    const heroes = (runtime.heroElements || []).map((item: any) => {
      const el = item.element;
      const style = getComputedStyle(el);
      return {
        type: item.type,
        inlineOpacity: el.style.opacity || 'none',
        inlineTransform: el.style.transform || 'none',
        computedOpacity: style.opacity,
        computedTransform: style.transform,
      };
    });

    return {
      scrollY: window.scrollY,
      heroes,
    };
  });

  console.log('\n=== 스크롤 후 상태 (scrollY=300) ===');
  console.log(JSON.stringify(afterScrollState, null, 2));

  // 수동으로 스타일 적용 테스트
  const manualTest = await page.evaluate(() => {
    const runtime = (window as any).framerScrollParallax;
    if (!runtime || !runtime.heroElements || runtime.heroElements.length === 0) {
      return { error: 'No runtime or elements' };
    }

    const el = runtime.heroElements[0].element;

    // 1. 일반 스타일 적용 시도
    el.style.opacity = '0.5';
    const afterNormal = {
      opacity: el.style.opacity,
      computedOpacity: getComputedStyle(el).opacity,
    };

    // 2. setProperty 사용
    el.style.setProperty('opacity', '0.3', 'important');
    const afterSetProperty = {
      opacity: el.style.opacity,
      computedOpacity: getComputedStyle(el).opacity,
    };

    // 3. Transform 테스트
    el.style.setProperty('transform', 'scale(0.9) translateY(50px)', 'important');
    const afterTransform = {
      transform: el.style.transform,
      computedTransform: getComputedStyle(el).transform,
    };

    return {
      element: {
        tagName: el.tagName,
        className: el.className.substring(0, 50),
      },
      afterNormal,
      afterSetProperty,
      afterTransform,
    };
  });

  console.log('\n=== 수동 스타일 적용 테스트 ===');
  console.log(JSON.stringify(manualTest, null, 2));

  // 스크린샷
  await page.screenshot({ path: 'temp-ing/parallax-debug-runtime.png' });

  await context.close();
});
