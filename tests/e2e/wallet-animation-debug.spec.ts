import { test, expect } from '@playwright/test';

test('wallettemplate 초기 애니메이션 분석', async ({ browser }) => {
  const context = await browser.newContext();
  const originalPage = await context.newPage();
  const localPage = await context.newPage();

  console.log('=== 초기 애니메이션 분석 ===\n');

  // 원본 - 페이지 로드 직후 상태 캡처
  console.log('1. 원본 사이트 분석');
  await originalPage.goto('https://wallettemplate.framer.website/', {
    waitUntil: 'domcontentloaded',
  });

  // 로드 직후 스크린샷
  await originalPage.screenshot({ path: 'temp-ing/anim-orig-0ms.png' });

  await originalPage.waitForTimeout(500);
  await originalPage.screenshot({ path: 'temp-ing/anim-orig-500ms.png' });

  await originalPage.waitForTimeout(500);
  await originalPage.screenshot({ path: 'temp-ing/anim-orig-1000ms.png' });

  await originalPage.waitForTimeout(1000);
  await originalPage.screenshot({ path: 'temp-ing/anim-orig-2000ms.png' });

  // 원본의 초기 요소 상태 확인
  const origInitialState = await originalPage.evaluate(() => {
    const title = document.querySelector('h1, [class*="title"], [class*="heading"]');
    const phone = document.querySelector('[class*="phone"], [class*="device"], img[src*="phone"]');

    const getElementInfo = (el: Element | null) => {
      if (!el) return null;
      const style = getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      return {
        tag: el.tagName,
        className: el.className?.toString().substring(0, 50),
        opacity: style.opacity,
        transform: style.transform,
        visibility: style.visibility,
        top: rect.top,
        text: el.textContent?.substring(0, 30),
      };
    };

    return {
      title: getElementInfo(title),
      phone: getElementInfo(phone),
      bodyClasses: document.body.className,
      htmlClasses: document.documentElement.className,
    };
  });
  console.log('   원본 초기 상태:', JSON.stringify(origInitialState, null, 2));

  // 로컬 - 페이지 로드 직후 상태 캡처
  console.log('\n2. 로컬 미리보기 분석');
  await localPage.goto(
    'http://localhost:6260/api/downloader/preview?taskId=dl-1766636139435-1puvpy1',
    { waitUntil: 'domcontentloaded' }
  );

  await localPage.screenshot({ path: 'temp-ing/anim-local-0ms.png' });

  await localPage.waitForTimeout(500);
  await localPage.screenshot({ path: 'temp-ing/anim-local-500ms.png' });

  await localPage.waitForTimeout(500);
  await localPage.screenshot({ path: 'temp-ing/anim-local-1000ms.png' });

  await localPage.waitForTimeout(1000);
  await localPage.screenshot({ path: 'temp-ing/anim-local-2000ms.png' });

  // 로컬의 초기 요소 상태 확인
  const localInitialState = await localPage.evaluate(() => {
    const title = document.querySelector('h1, [class*="title"], [class*="heading"]');
    const phone = document.querySelector('[class*="phone"], [class*="device"], img[src*="phone"]');

    const getElementInfo = (el: Element | null) => {
      if (!el) return null;
      const style = getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      return {
        tag: el.tagName,
        className: el.className?.toString().substring(0, 50),
        opacity: style.opacity,
        transform: style.transform,
        visibility: style.visibility,
        top: rect.top,
        text: el.textContent?.substring(0, 30),
      };
    };

    return {
      title: getElementInfo(title),
      phone: getElementInfo(phone),
      bodyClasses: document.body.className,
      htmlClasses: document.documentElement.className,
    };
  });
  console.log('   로컬 초기 상태:', JSON.stringify(localInitialState, null, 2));

  // Framer 애니메이션 관련 요소 확인
  console.log('\n3. Framer 애니메이션 요소 비교');

  const origAnimInfo = await originalPage.evaluate(() => {
    const appearElements = document.querySelectorAll('[data-framer-appear-id]');
    const hiddenElements = document.querySelectorAll('[style*="opacity: 0"], [style*="opacity:0"]');
    const transformedElements = document.querySelectorAll('[style*="transform"]');

    return {
      appearElements: appearElements.length,
      hiddenElements: hiddenElements.length,
      transformedElements: transformedElements.length,
      firstAppear: appearElements[0]?.getAttribute('data-framer-appear-id'),
      sampleHidden: Array.from(hiddenElements)
        .slice(0, 3)
        .map((el) => ({
          tag: el.tagName,
          class: el.className?.toString().substring(0, 30),
        })),
    };
  });

  const localAnimInfo = await localPage.evaluate(() => {
    const appearElements = document.querySelectorAll('[data-framer-appear-id]');
    const hiddenElements = document.querySelectorAll('[style*="opacity: 0"], [style*="opacity:0"]');
    const transformedElements = document.querySelectorAll('[style*="transform"]');

    return {
      appearElements: appearElements.length,
      hiddenElements: hiddenElements.length,
      transformedElements: transformedElements.length,
      firstAppear: appearElements[0]?.getAttribute('data-framer-appear-id'),
      sampleHidden: Array.from(hiddenElements)
        .slice(0, 3)
        .map((el) => ({
          tag: el.tagName,
          class: el.className?.toString().substring(0, 30),
        })),
    };
  });

  console.log('   원본:', JSON.stringify(origAnimInfo));
  console.log('   로컬:', JSON.stringify(localAnimInfo));

  await context.close();
});
