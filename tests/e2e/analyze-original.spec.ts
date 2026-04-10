/**
 * 원본 Framer 사이트 분석
 */
import { test, expect } from '@playwright/test';

test('원본 Framer 사이트 라이브러리 분석', async ({ page }) => {
  console.log('원본 사이트 로딩...');
  await page.goto('https://cryptix.framer.website/', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(2000);

  const analysis = await page.evaluate(() => {
    // 1. 스크립트 분석
    const scripts = Array.from(document.querySelectorAll('script[src]')).map((s) =>
      s.getAttribute('src')
    );

    // 2. 스타일 분석
    const styles = Array.from(document.querySelectorAll('link[rel="stylesheet"]')).map((l) =>
      l.getAttribute('href')
    );

    // 3. Framer 관련 데이터
    const framerData = document.getElementById('__framer__appearAnimationsContent')?.textContent;

    // 4. Window 객체에서 라이브러리 확인
    const win = window as any;
    const libraries = {
      Lenis: typeof win.Lenis !== 'undefined',
      gsap: typeof win.gsap !== 'undefined',
      ScrollTrigger: typeof win.ScrollTrigger !== 'undefined',
      MotionValue: typeof win.MotionValue !== 'undefined',
      __framer__: typeof win.__framer__ !== 'undefined',
      framer: typeof win.framer !== 'undefined',
    };

    // 5. Overflow 스타일
    const bodyOverflow = getComputedStyle(document.body).overflow;
    const htmlOverflow = getComputedStyle(document.documentElement).overflow;

    // 6. 에디터 iframe
    const editorIframes = Array.from(document.querySelectorAll('iframe')).map((i) => ({
      src: i.src,
      id: i.id,
    }));

    // 7. Appear 요소
    const appearElements = document.querySelectorAll('[data-framer-appear-id]');
    const appearInfo = Array.from(appearElements).map((el) => ({
      id: el.getAttribute('data-framer-appear-id'),
      opacity: getComputedStyle(el).opacity,
      transform: getComputedStyle(el).transform,
    }));

    return {
      scripts,
      styles,
      hasFramerData: !!framerData,
      framerDataSample: framerData?.substring(0, 200),
      libraries,
      bodyOverflow,
      htmlOverflow,
      editorIframes,
      bodyHeight: document.body.scrollHeight,
      windowHeight: window.innerHeight,
      appearElements: appearInfo,
    };
  });

  console.log('\n=== 원본 사이트 분석 결과 ===');
  console.log('\n[스크립트]');
  analysis.scripts.forEach((s) => console.log('  -', s));
  console.log('\n[스타일]');
  analysis.styles.forEach((s) => console.log('  -', s));
  console.log('\n[라이브러리]', analysis.libraries);
  console.log('\n[Framer 데이터]', analysis.hasFramerData ? '있음' : '없음');
  console.log('  샘플:', analysis.framerDataSample);
  console.log('\n[Overflow]', { body: analysis.bodyOverflow, html: analysis.htmlOverflow });
  console.log('\n[스크롤 가능]', analysis.bodyHeight, '>', analysis.windowHeight);
  console.log('\n[에디터 iframe]', analysis.editorIframes);
  console.log('\n[Appear 요소]');
  analysis.appearElements.forEach((a) => console.log('  -', a));
});
