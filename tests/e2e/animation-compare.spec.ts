import { test } from '@playwright/test';

test('원본 vs 로컬 애니메이션 비교', async ({ page, context }) => {
  console.log('=== 원본 vs 로컬 애니메이션 비교 ===\n');

  // 원본 사이트 애니메이션 확인
  console.log('1. 원본 사이트 애니메이션...');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('https://wallettemplate.framer.website/', { timeout: 30000 });
  await page.waitForTimeout(3000);

  const origAnimations = await page.evaluate(() => {
    const results: any[] = [];
    document.querySelectorAll('*').forEach((el) => {
      const style = getComputedStyle(el);
      if (style.animationName && style.animationName !== 'none') {
        results.push({
          animation: style.animationName,
          duration: style.animationDuration,
          state: style.animationPlayState,
        });
      }
    });
    return results.slice(0, 15);
  });

  console.log('   원본 애니메이션:', origAnimations.length + '개');
  const origAnimNames = [...new Set(origAnimations.map((a) => a.animation))];
  console.log('   애니메이션 종류:', origAnimNames.join(', '));

  // 스크롤 시 애니메이션 확인 (원본)
  await page.evaluate(() => window.scrollBy(0, 500));
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'temp-ing/orig-scroll.png', fullPage: false });

  // 로컬 사이트 애니메이션 확인
  console.log('\n2. 로컬 프리뷰 애니메이션...');
  const localPage = await context.newPage();
  await localPage.setViewportSize({ width: 1440, height: 900 });
  await localPage.goto(
    'http://localhost:6260/api/downloader/preview?taskId=dl-1766645024572-7vnxg3n',
    { timeout: 30000 }
  );
  await localPage.waitForTimeout(3000);

  const localAnimations = await localPage.evaluate(() => {
    const results: any[] = [];
    document.querySelectorAll('*').forEach((el) => {
      const style = getComputedStyle(el);
      if (style.animationName && style.animationName !== 'none') {
        results.push({
          animation: style.animationName,
          duration: style.animationDuration,
          state: style.animationPlayState,
        });
      }
    });
    return results.slice(0, 15);
  });

  console.log('   로컬 애니메이션:', localAnimations.length + '개');
  const localAnimNames = [...new Set(localAnimations.map((a) => a.animation))];
  console.log('   애니메이션 종류:', localAnimNames.join(', '));

  // 스크롤 시 애니메이션 확인 (로컬)
  await localPage.evaluate(() => window.scrollBy(0, 500));
  await localPage.waitForTimeout(1000);
  await localPage.screenshot({ path: 'temp-ing/local-scroll.png', fullPage: false });

  // 3. @keyframes 규칙 비교
  console.log('\n3. @keyframes 규칙 비교...');

  const origKeyframes = await page.evaluate(() => {
    const keyframes: string[] = [];
    for (const sheet of document.styleSheets) {
      try {
        for (const rule of sheet.cssRules) {
          if (rule.type === CSSRule.KEYFRAMES_RULE) {
            keyframes.push((rule as CSSKeyframesRule).name);
          }
        }
      } catch (e) {}
    }
    return keyframes.slice(0, 10);
  });

  const localKeyframes = await localPage.evaluate(() => {
    const keyframes: string[] = [];
    for (const sheet of document.styleSheets) {
      try {
        for (const rule of sheet.cssRules) {
          if (rule.type === CSSRule.KEYFRAMES_RULE) {
            keyframes.push((rule as CSSKeyframesRule).name);
          }
        }
      } catch (e) {}
    }
    return keyframes.slice(0, 10);
  });

  console.log('   원본 @keyframes:', origKeyframes.join(', ') || '없음');
  console.log('   로컬 @keyframes:', localKeyframes.join(', ') || '없음');

  // 4. Framer hydration 상태
  console.log('\n4. Framer 하이드레이션 상태...');
  const origHydrated = await page.evaluate(() => {
    return document.querySelector('[data-framer-hydrate-v2]') !== null;
  });
  const localHydrated = await localPage.evaluate(() => {
    return document.querySelector('[data-framer-hydrate-v2]') !== null;
  });

  console.log('   원본 hydrate-v2:', origHydrated);
  console.log('   로컬 hydrate-v2:', localHydrated);

  await localPage.close();
  console.log('\n=== 비교 완료 ===');
});
