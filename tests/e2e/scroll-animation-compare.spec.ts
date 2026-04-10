import { test, expect } from '@playwright/test';

test('Compare scroll animations - Original vs Local', async ({ page, context }) => {
  const taskId = 'dl-1766655937657-w5dgmgt';
  const originalUrl = 'https://wallettemplate.framer.website/';

  console.log('=== Comparing Scroll Animations ===\n');

  // 1. Check original site animations
  console.log('1. Analyzing ORIGINAL site animations...');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(originalUrl, { timeout: 30000, waitUntil: 'networkidle' });
  await page.waitForTimeout(3000);

  // Scroll and capture animation states on original
  const originalAnimations: any[] = [];

  for (let scrollPos of [0, 500, 1000, 1500, 2000, 3000]) {
    await page.evaluate((pos) => window.scrollTo(0, pos), scrollPos);
    await page.waitForTimeout(800);

    const state = await page.evaluate((pos) => {
      const elements = document.querySelectorAll(
        '[data-framer-appear-id], [style*="transform"], [style*="opacity"], section, h1, h2, p'
      );
      const visible: string[] = [];
      const transforms: string[] = [];

      elements.forEach((el, i) => {
        if (i > 20) return;
        const rect = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        const inView = rect.top < window.innerHeight && rect.bottom > 0;

        if (inView && el.tagName) {
          visible.push(
            el.tagName + (el.className ? '.' + String(el.className).split(' ')[0].slice(0, 15) : '')
          );
          if (style.transform !== 'none') {
            transforms.push(style.transform.slice(0, 50));
          }
        }
      });

      return {
        scrollY: pos,
        visibleCount: visible.length,
        hasTransforms: transforms.length > 0,
        sampleTransforms: transforms.slice(0, 3),
      };
    }, scrollPos);

    originalAnimations.push(state);
    console.log(
      `   Scroll ${scrollPos}: ${state.visibleCount} elements, transforms: ${state.hasTransforms}`
    );
  }

  await page.screenshot({ path: 'temp-ing/orig-scroll-mid.png' });

  // 2. Check local preview animations
  console.log('\n2. Analyzing LOCAL preview animations...');
  const localPage = await context.newPage();
  await localPage.setViewportSize({ width: 1440, height: 900 });
  await localPage.goto(`http://localhost:6260/api/downloader/preview?taskId=${taskId}`, {
    timeout: 30000,
    waitUntil: 'networkidle',
  });
  await localPage.waitForTimeout(3000);

  const localAnimations: any[] = [];

  for (let scrollPos of [0, 500, 1000, 1500, 2000, 3000]) {
    await localPage.evaluate((pos) => window.scrollTo(0, pos), scrollPos);
    await localPage.waitForTimeout(800);

    const state = await localPage.evaluate((pos) => {
      const elements = document.querySelectorAll(
        '[data-framer-appear-id], [style*="transform"], [style*="opacity"], section, h1, h2, p'
      );
      const visible: string[] = [];
      const transforms: string[] = [];
      const opacities: number[] = [];

      elements.forEach((el, i) => {
        if (i > 20) return;
        const rect = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        const inView = rect.top < window.innerHeight && rect.bottom > 0;

        if (inView && el.tagName) {
          visible.push(
            el.tagName + (el.className ? '.' + String(el.className).split(' ')[0].slice(0, 15) : '')
          );
          if (style.transform !== 'none') {
            transforms.push(style.transform.slice(0, 50));
          }
          opacities.push(parseFloat(style.opacity));
        }
      });

      return {
        scrollY: pos,
        visibleCount: visible.length,
        hasTransforms: transforms.length > 0,
        avgOpacity: opacities.length
          ? (opacities.reduce((a, b) => a + b, 0) / opacities.length).toFixed(2)
          : '0',
        sampleTransforms: transforms.slice(0, 3),
      };
    }, scrollPos);

    localAnimations.push(state);
    console.log(
      `   Scroll ${scrollPos}: ${state.visibleCount} elements, transforms: ${state.hasTransforms}, avgOpacity: ${state.avgOpacity}`
    );
  }

  await localPage.screenshot({ path: 'temp-ing/local-scroll-mid.png' });

  // 3. Check for GSAP/Framer animation libraries
  console.log('\n3. Checking animation libraries...');
  const libs = await localPage.evaluate(() => {
    return {
      gsap: typeof (window as any).gsap !== 'undefined',
      ScrollTrigger: typeof (window as any).ScrollTrigger !== 'undefined',
      Framer: typeof (window as any).__framer_importFromPackage !== 'undefined',
      FramerMotion: typeof (window as any).MotionValue !== 'undefined',
      Lenis: typeof (window as any).Lenis !== 'undefined',
      IntersectionObserver: typeof IntersectionObserver !== 'undefined',
    };
  });
  console.log('   Libraries:', JSON.stringify(libs));

  // 4. Check CSS animations
  console.log('\n4. Checking CSS animations...');
  const cssAnimations = await localPage.evaluate(() => {
    const styles = Array.from(document.styleSheets);
    let animationCount = 0;
    let keyframeCount = 0;

    styles.forEach((sheet) => {
      try {
        const rules = Array.from(sheet.cssRules || []);
        rules.forEach((rule) => {
          if (rule instanceof CSSKeyframesRule) {
            keyframeCount++;
          }
          if (rule instanceof CSSStyleRule && rule.style.animation) {
            animationCount++;
          }
        });
      } catch (e) {}
    });

    return { animationCount, keyframeCount };
  });
  console.log('   CSS animations:', cssAnimations);

  await localPage.close();

  // Summary
  console.log('\n=== Summary ===');
  console.log(
    'Original has transforms:',
    originalAnimations.some((a) => a.hasTransforms)
  );
  console.log(
    'Local has transforms:',
    localAnimations.some((a) => a.hasTransforms)
  );
  console.log('IntersectionObserver available:', libs.IntersectionObserver);
});
