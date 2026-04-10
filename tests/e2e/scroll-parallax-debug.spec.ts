/**
 * 스크롤 패럴랙스 디버그 테스트
 */

import { test, expect } from '@playwright/test';

test('스크롤 패럴랙스 디버그', async ({ browser }) => {
  const TASK_ID = 'dl-1766470016383-atw40no';
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();

  // 콘솔 로그 캡처
  const consoleLogs: string[] = [];
  page.on('console', (msg) => {
    if (msg.text().includes('Scroll Parallax')) {
      consoleLogs.push(msg.text());
    }
  });

  await page.goto(`http://localhost:6260/api/downloader/preview/${TASK_ID}/index.html`, {
    waitUntil: 'networkidle',
    timeout: 30000,
  });

  // 런타임 초기화 대기
  await page.waitForTimeout(3000);

  // 콘솔 로그 출력
  console.log('\n=== Console Logs ===');
  consoleLogs.forEach((log) => console.log(log));

  // 런타임 상태 확인
  const runtimeState = await page.evaluate(() => {
    const runtime = (window as any).framerScrollParallax;
    if (!runtime) return { exists: false };

    return {
      exists: true,
      heroCount: runtime.heroElements?.length ?? 0,
      heroes:
        runtime.heroElements?.map((item: any) => ({
          className: item.element.className,
          type: item.type,
          initialOpacity: item.initialOpacity,
          currentStyle: {
            opacity: item.element.style.opacity,
            transform: item.element.style.transform,
          },
          computedStyle: {
            opacity: getComputedStyle(item.element).opacity,
            transform: getComputedStyle(item.element).transform,
          },
        })) ?? [],
    };
  });

  console.log('\n=== Runtime State (scrollY=0) ===');
  console.log(JSON.stringify(runtimeState, null, 2));

  // 스크롤
  await page.evaluate(() => window.scrollTo(0, 300));
  await page.waitForTimeout(500);

  const afterScrollState = await page.evaluate(() => {
    const runtime = (window as any).framerScrollParallax;
    if (!runtime) return { exists: false };

    return {
      scrollY: window.scrollY,
      heroes:
        runtime.heroElements?.map((item: any) => ({
          className: item.element.className.substring(0, 40),
          inlineOpacity: item.element.style.opacity,
          inlineTransform: item.element.style.transform,
          computedOpacity: getComputedStyle(item.element).opacity,
          computedTransform: getComputedStyle(item.element).transform.substring(0, 50),
        })) ?? [],
    };
  });

  console.log('\n=== After Scroll (scrollY=300) ===');
  console.log(JSON.stringify(afterScrollState, null, 2));

  // 수동으로 패럴랙스 적용 테스트
  const manualTest = await page.evaluate(() => {
    const runtime = (window as any).framerScrollParallax;
    if (!runtime || !runtime.heroElements || runtime.heroElements.length === 0) {
      return { error: 'No runtime or elements' };
    }

    // 수동으로 스타일 적용 테스트
    const el = runtime.heroElements[0].element;
    el.style.opacity = '0.5';
    el.style.transform = 'scale(0.9) translateY(50px)';

    return {
      manualOpacity: el.style.opacity,
      manualTransform: el.style.transform,
      computedOpacity: getComputedStyle(el).opacity,
      computedTransform: getComputedStyle(el).transform,
    };
  });

  console.log('\n=== Manual Style Test ===');
  console.log(JSON.stringify(manualTest, null, 2));

  // 스크린샷
  await page.screenshot({ path: 'temp-ing/parallax-debug-manual.png' });

  await context.close();
});
