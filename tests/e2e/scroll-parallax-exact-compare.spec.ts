/**
 * 원본 vs 로컬 스크롤 패럴랙스 정확한 비교
 */

import { test, expect } from '@playwright/test';

test('원본 사이트 스크롤 위치별 정확한 opacity/transform 측정', async ({ browser }) => {
  const ORIGINAL_URL = 'https://cryptix.framer.website/';
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();

  await page.goto(ORIGINAL_URL, { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(3000);

  console.log('\n=== 원본 사이트 스크롤별 상태 ===\n');

  // 히어로 텍스트 찾기 함수
  const findHeroText = async () => {
    return page.evaluate(() => {
      // "Take Control" 또는 히어로 텍스트가 포함된 요소 찾기
      const allElements = Array.from(document.querySelectorAll('*'));

      for (const el of allElements) {
        const text = el.textContent?.trim() || '';
        // 첫 번째 주요 텍스트 (Take Control of Your Digital Assets)
        if (text.startsWith('Take Control') && text.length < 100) {
          const style = getComputedStyle(el);
          const rect = el.getBoundingClientRect();
          return {
            found: true,
            text: text.substring(0, 50),
            className: el.className.toString().substring(0, 50),
            rect: { top: rect.top, height: rect.height },
            opacity: style.opacity,
            transform: style.transform,
            willChange: style.willChange,
          };
        }
      }

      // data-framer-component-type="Text" 로 찾기
      const textElements = document.querySelectorAll('[data-framer-component-type="Text"]');
      for (const el of Array.from(textElements)) {
        const rect = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        if (rect.top < 300 && rect.top >= 0 && parseFloat(style.fontSize || '0') > 30) {
          return {
            found: true,
            text: el.textContent?.substring(0, 50) || '',
            className: el.className.toString().substring(0, 50),
            rect: { top: rect.top, height: rect.height },
            opacity: style.opacity,
            transform: style.transform,
            willChange: style.willChange,
          };
        }
      }

      return { found: false };
    });
  };

  // 스크롤 위치별 측정
  const measurements: any[] = [];

  for (const scrollY of [0, 50, 100, 150, 200, 250, 300, 400, 500, 600]) {
    await page.evaluate((y) => window.scrollTo(0, y), scrollY);
    await page.waitForTimeout(300);

    const state = await findHeroText();
    const actualScrollY = await page.evaluate(() => window.scrollY);

    measurements.push({
      scrollY: actualScrollY,
      ...state,
    });

    if (state.found) {
      console.log(
        `ScrollY ${scrollY.toString().padStart(3)}: opacity=${state.opacity}, transform=${state.transform?.substring(0, 60) || 'none'}`
      );
    }
  }

  // 스크린샷
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'temp-ing/parallax-orig-exact-0.png' });

  await page.evaluate(() => window.scrollTo(0, 300));
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'temp-ing/parallax-orig-exact-300.png' });

  console.log('\n=== 측정 완료 ===');
  console.log(
    JSON.stringify(
      measurements.filter((m) => m.found),
      null,
      2
    )
  );

  await context.close();
});

test('로컬 미리보기 스크롤 위치별 상태 측정', async ({ browser }) => {
  const TASK_ID = 'dl-1766470016383-atw40no';
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();

  // 콘솔 로그 캡처
  page.on('console', (msg) => {
    if (msg.text().includes('Parallax') || msg.text().includes('Scroll')) {
      console.log('[CONSOLE]', msg.text());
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

  console.log('\n=== 로컬 미리보기 스크롤별 상태 ===\n');

  // 런타임 상태 확인
  const runtimeCheck = await page.evaluate(() => {
    const runtime = (window as any).framerScrollParallax;
    return {
      exists: !!runtime,
      heroCount: runtime?.heroElements?.length ?? 0,
      config: runtime?.config?.heroParallax ?? null,
    };
  });

  console.log('Runtime check:', JSON.stringify(runtimeCheck));

  // 히어로 텍스트 찾기 (원본과 동일한 방식)
  const findHeroText = async () => {
    return page.evaluate(() => {
      const allElements = Array.from(document.querySelectorAll('*'));

      for (const el of allElements) {
        const text = el.textContent?.trim() || '';
        if (text.startsWith('Take Control') && text.length < 100) {
          const style = getComputedStyle(el);
          const rect = el.getBoundingClientRect();
          return {
            found: true,
            text: text.substring(0, 50),
            className: el.className.toString().substring(0, 50),
            rect: { top: rect.top, height: rect.height },
            opacity: style.opacity,
            transform: style.transform,
            inlineStyle: {
              opacity: (el as HTMLElement).style.opacity,
              transform: (el as HTMLElement).style.transform,
            },
          };
        }
      }

      // data-framer-component-type="Text" 로 찾기
      const textElements = document.querySelectorAll('[data-framer-component-type="Text"]');
      for (const el of Array.from(textElements)) {
        const rect = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        if (rect.top < 300 && rect.top >= 0 && parseFloat(style.fontSize || '0') > 30) {
          return {
            found: true,
            text: el.textContent?.substring(0, 50) || '',
            className: el.className.toString().substring(0, 50),
            rect: { top: rect.top, height: rect.height },
            opacity: style.opacity,
            transform: style.transform,
            inlineStyle: {
              opacity: (el as HTMLElement).style.opacity,
              transform: (el as HTMLElement).style.transform,
            },
          };
        }
      }

      return { found: false };
    });
  };

  // 스크롤 위치별 측정
  for (const scrollY of [0, 50, 100, 150, 200, 250, 300, 400, 500, 600]) {
    await page.evaluate((y) => window.scrollTo(0, y), scrollY);
    await page.waitForTimeout(300);

    const state = await findHeroText();

    if (state.found) {
      console.log(
        `ScrollY ${scrollY.toString().padStart(3)}: opacity=${state.opacity}, transform=${state.transform?.substring(0, 60) || 'none'}`
      );
      if (state.inlineStyle) {
        console.log(
          `         inline: opacity=${state.inlineStyle.opacity || 'none'}, transform=${state.inlineStyle.transform?.substring(0, 40) || 'none'}`
        );
      }
    }
  }

  // 스크린샷
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'temp-ing/parallax-local-exact-0.png' });

  await page.evaluate(() => window.scrollTo(0, 300));
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'temp-ing/parallax-local-exact-300.png' });

  await context.close();
});
