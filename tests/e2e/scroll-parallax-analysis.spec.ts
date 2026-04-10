/**
 * 원본 Framer 사이트 스크롤 패럴랙스 분석
 */

import { test, expect } from '@playwright/test';

test('원본 사이트 스크롤 애니메이션 분석', async ({ browser }) => {
  const ORIGINAL_URL = 'https://cryptix.framer.website/';
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();

  await page.goto(ORIGINAL_URL, { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(2000);

  // 1. 히어로 섹션 요소 및 스타일 분석
  console.log('\n=== 히어로 섹션 분석 ===');

  const heroAnalysis = await page.evaluate(() => {
    // 히어로 텍스트 찾기 (Take Control of Your Digital Assets)
    const allElements = document.querySelectorAll('*');
    const heroTexts: any[] = [];

    allElements.forEach((el) => {
      const text = el.textContent?.trim() || '';
      if (text.includes('Take Control') || text.includes('Digital Assets')) {
        const style = getComputedStyle(el);
        heroTexts.push({
          tag: el.tagName,
          className: el.className,
          transform: style.transform,
          opacity: style.opacity,
          position: style.position,
          attrs: Array.from(el.attributes)
            .map((a) => `${a.name}="${a.value.substring(0, 50)}"`)
            .join(' '),
        });
      }
    });

    return heroTexts.slice(0, 5); // 상위 5개만
  });

  console.log('Hero text elements:', JSON.stringify(heroAnalysis, null, 2));

  // 2. 스크롤 전 상태 캡처
  const beforeScroll = await page.evaluate(() => {
    const heroSection =
      document.querySelector('[data-framer-name]') ||
      document.querySelector('.framer-*') ||
      document.body.children[0];
    const children = heroSection?.querySelectorAll('*') || [];
    const scrollableElements: any[] = [];

    children.forEach((el: Element) => {
      const style = getComputedStyle(el);
      if (style.transform !== 'none' || parseFloat(style.opacity) < 1) {
        scrollableElements.push({
          tag: el.tagName,
          id: el.id || '',
          class: el.className.toString().substring(0, 50),
          transform: style.transform,
          opacity: style.opacity,
        });
      }
    });

    return {
      scrollY: window.scrollY,
      scrollHeight: document.body.scrollHeight,
      elements: scrollableElements.slice(0, 10),
    };
  });

  console.log('\nBefore scroll:', JSON.stringify(beforeScroll, null, 2));

  // 3. 스크롤 후 상태 캡처
  await page.evaluate(() => window.scrollTo(0, 300));
  await page.waitForTimeout(500);

  const afterScroll = await page.evaluate(() => {
    const allElements = document.querySelectorAll('*');
    const changedElements: any[] = [];

    allElements.forEach((el) => {
      const style = getComputedStyle(el);
      const transform = style.transform;
      const opacity = parseFloat(style.opacity);

      // 변형된 요소 찾기
      if ((transform !== 'none' && transform.includes('matrix')) || opacity < 0.99) {
        const rect = el.getBoundingClientRect();
        if (rect.top < 500 && rect.top > -500) {
          // 화면 근처 요소만
          changedElements.push({
            tag: el.tagName,
            class: el.className.toString().substring(0, 50),
            transform: transform.substring(0, 100),
            opacity: opacity.toFixed(2),
            top: rect.top.toFixed(0),
          });
        }
      }
    });

    return {
      scrollY: window.scrollY,
      elements: changedElements.slice(0, 15),
    };
  });

  console.log('\nAfter scroll (300px):', JSON.stringify(afterScroll, null, 2));

  // 4. Framer 스크롤 관련 데이터 확인
  const framerData = await page.evaluate(() => {
    const w = window as any;
    return {
      hasFramer: !!w.Framer,
      hasFramerMotion: !!w.framerMotion,
      hasGSAP: !!w.gsap,
      hasScrollTrigger: !!w.ScrollTrigger,
      framerKeys: w.Framer ? Object.keys(w.Framer).slice(0, 10) : [],
      // 스크롤 관련 스타일 확인
      scrollStyles: Array.from(document.styleSheets)
        .reduce((acc: string[], sheet) => {
          try {
            Array.from(sheet.cssRules || []).forEach((rule) => {
              const text = rule.cssText || '';
              if (text.includes('scroll') || text.includes('parallax')) {
                acc.push(text.substring(0, 200));
              }
            });
          } catch (e) {}
          return acc;
        }, [])
        .slice(0, 5),
    };
  });

  console.log('\nFramer data:', JSON.stringify(framerData, null, 2));

  // 5. 스크롤 위치별 특정 요소의 transform 변화 추적
  console.log('\n=== 스크롤별 transform 변화 ===');

  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(500);

  for (const scrollY of [0, 100, 200, 300, 400, 500]) {
    await page.evaluate((y) => window.scrollTo(0, y), scrollY);
    await page.waitForTimeout(200);

    const state = await page.evaluate(() => {
      // 모든 요소에서 transform이 matrix를 포함하는 것 찾기
      const elements = document.querySelectorAll('*');
      const transforms: any[] = [];

      elements.forEach((el) => {
        const style = getComputedStyle(el);
        if (style.transform.includes('matrix')) {
          const rect = el.getBoundingClientRect();
          // 화면 상단 근처 요소
          if (rect.top > -200 && rect.top < 400) {
            transforms.push({
              class: el.className.toString().substring(0, 30),
              transform: style.transform,
              opacity: style.opacity,
            });
          }
        }
      });

      return transforms.slice(0, 3);
    });

    console.log(
      `ScrollY ${scrollY}:`,
      state.map((s) => `${s.class}: ${s.transform.substring(0, 50)} opacity:${s.opacity}`)
    );
  }

  await context.close();
});

test('로컬 미리보기 스크롤 상태 확인', async ({ browser }) => {
  const TASK_ID = 'dl-1766470016383-atw40no';
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();

  await page.goto(`http://localhost:6260/api/downloader/preview/${TASK_ID}/index.html`, {
    waitUntil: 'networkidle',
    timeout: 30000,
  });
  await page.waitForTimeout(2000);

  console.log('\n=== 로컬 미리보기 스크롤 상태 ===');

  // 스크롤 위치별 transform 확인
  for (const scrollY of [0, 100, 200, 300, 400, 500]) {
    await page.evaluate((y) => window.scrollTo(0, y), scrollY);
    await page.waitForTimeout(200);

    const state = await page.evaluate(() => {
      const elements = document.querySelectorAll('*');
      const transforms: any[] = [];

      elements.forEach((el) => {
        const style = getComputedStyle(el);
        if (style.transform.includes('matrix')) {
          const rect = el.getBoundingClientRect();
          if (rect.top > -200 && rect.top < 400) {
            transforms.push({
              class: el.className.toString().substring(0, 30),
              transform: style.transform,
              opacity: style.opacity,
            });
          }
        }
      });

      return transforms.slice(0, 3);
    });

    console.log(
      `ScrollY ${scrollY}:`,
      state.map((s) => `${s.class}: ${s.transform.substring(0, 50)} opacity:${s.opacity}`)
    );
  }

  await context.close();
});
