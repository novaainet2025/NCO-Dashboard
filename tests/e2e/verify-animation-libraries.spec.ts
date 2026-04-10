/**
 * NCO Animation Library Suite 검증 테스트
 * Framer Motion, Webflow, GSAP, Layout Animations 모두 로드 확인
 */
import { test, expect } from '@playwright/test';

test('NCO Animation Library Suite 전체 검증', async ({ page }) => {
  const TASK_ID = 'dl-1766470016383-atw40no';

  // 콘솔 로그 캡처
  const logs: string[] = [];
  const errors: string[] = [];
  page.on('console', (msg) => {
    const text = msg.text();
    if (text.includes('[NCO]')) logs.push(text);
    if (msg.type() === 'error') errors.push(text);
  });

  await page.goto(`http://localhost:6260/api/downloader/preview/${TASK_ID}/index.html`, {
    waitUntil: 'networkidle',
    timeout: 60000,
  });

  await page.waitForTimeout(3000);

  // 라이브러리 로드 상태 확인
  const libraryStatus = await page.evaluate(() => {
    return {
      // 1. jQuery
      jQuery: typeof (window as any).jQuery !== 'undefined',
      jQueryVersion: (window as any).jQuery?.fn?.jquery || null,

      // 2. GSAP Core + Plugins
      gsap: typeof (window as any).gsap !== 'undefined',
      gsapVersion: (window as any).gsap?.version || null,
      ScrollTrigger: typeof (window as any).ScrollTrigger !== 'undefined',
      ScrollToPlugin: typeof (window as any).ScrollToPlugin !== 'undefined',
      Flip: typeof (window as any).Flip !== 'undefined',
      Observer: typeof (window as any).Observer !== 'undefined',
      Draggable: typeof (window as any).Draggable !== 'undefined',
      MotionPathPlugin: typeof (window as any).MotionPathPlugin !== 'undefined',
      TextPlugin: typeof (window as any).TextPlugin !== 'undefined',
      CustomEase: typeof (window as any).CustomEase !== 'undefined',
      EasePack: typeof (window as any).EasePack !== 'undefined',

      // 3. Lottie
      lottie: typeof (window as any).lottie !== 'undefined',

      // 4. Webflow
      Webflow: typeof (window as any).Webflow !== 'undefined',
      WebflowRequire: typeof (window as any).Webflow?.require === 'function',

      // 5. Framer Motion Polyfill
      FramerMotion: typeof (window as any).FramerMotion !== 'undefined',
      motion: typeof (window as any).motion !== 'undefined',
      motionHooks: {
        spring: typeof (window as any).FramerMotion?.spring === 'function',
        tween: typeof (window as any).FramerMotion?.tween === 'function',
        useInView: typeof (window as any).FramerMotion?.useInView === 'function',
        useAnimation: typeof (window as any).FramerMotion?.useAnimation === 'function',
        useMotionValue: typeof (window as any).FramerMotion?.useMotionValue === 'function',
        useTransform: typeof (window as any).FramerMotion?.useTransform === 'function',
        useScroll: typeof (window as any).FramerMotion?.useScroll === 'function',
        useDrag: typeof (window as any).FramerMotion?.useDrag === 'function',
        AnimatePresence: typeof (window as any).FramerMotion?.AnimatePresence === 'function',
        layoutAnimation: typeof (window as any).FramerMotion?.layoutAnimation === 'function',
      },

      // 6. Webflow IX2 Engine
      IX2Runtime: typeof (window as any).IX2Runtime !== 'undefined',
      IX2_EVENTS: typeof (window as any).IX2_EVENTS !== 'undefined',
      IX2_ACTIONS: typeof (window as any).IX2_ACTIONS !== 'undefined',

      // 7. Layout Animations
      LayoutAnimations: typeof (window as any).LayoutAnimations !== 'undefined',
      layoutMethods: {
        saveState: typeof (window as any).LayoutAnimations?.saveState === 'function',
        animate: typeof (window as any).LayoutAnimations?.animate === 'function',
        autoLayout: typeof (window as any).LayoutAnimations?.autoLayout === 'function',
        sharedElement: typeof (window as any).LayoutAnimations?.sharedElement === 'function',
      },

      // 8. NCO Spring Physics
      NCOSpring: typeof (window as any).NCOSpring !== 'undefined',
      springMethods: {
        simulate: typeof (window as any).NCOSpring?.simulate === 'function',
        toGSAPEase: typeof (window as any).NCOSpring?.toGSAPEase === 'function',
        animate: typeof (window as any).NCOSpring?.animate === 'function',
      },
    };
  });

  console.log('\n═══════════════════════════════════════════════════════════════');
  console.log('NCO ANIMATION LIBRARY SUITE - 로드 상태');
  console.log('═══════════════════════════════════════════════════════════════\n');

  console.log('1. jQuery:', libraryStatus.jQuery ? `✅ v${libraryStatus.jQueryVersion}` : '❌');
  console.log('\n2. GSAP Core + Plugins:');
  console.log('   - gsap:', libraryStatus.gsap ? `✅ v${libraryStatus.gsapVersion}` : '❌');
  console.log('   - ScrollTrigger:', libraryStatus.ScrollTrigger ? '✅' : '❌');
  console.log('   - ScrollToPlugin:', libraryStatus.ScrollToPlugin ? '✅' : '❌');
  console.log('   - Flip:', libraryStatus.Flip ? '✅' : '❌');
  console.log('   - Observer:', libraryStatus.Observer ? '✅' : '❌');
  console.log('   - Draggable:', libraryStatus.Draggable ? '✅' : '❌');
  console.log('   - MotionPathPlugin:', libraryStatus.MotionPathPlugin ? '✅' : '❌');
  console.log('   - TextPlugin:', libraryStatus.TextPlugin ? '✅' : '❌');
  console.log('   - CustomEase:', libraryStatus.CustomEase ? '✅' : '❌');
  console.log('   - EasePack:', libraryStatus.EasePack ? '✅' : '❌');

  console.log('\n3. Lottie:', libraryStatus.lottie ? '✅' : '❌');

  console.log('\n4. Webflow:');
  console.log('   - Webflow:', libraryStatus.Webflow ? '✅' : '❌');
  console.log('   - Webflow.require:', libraryStatus.WebflowRequire ? '✅' : '❌');

  console.log('\n5. Framer Motion Polyfill:');
  console.log('   - FramerMotion:', libraryStatus.FramerMotion ? '✅' : '❌');
  console.log('   - motion:', libraryStatus.motion ? '✅' : '❌');
  Object.entries(libraryStatus.motionHooks).forEach(([hook, loaded]) => {
    console.log(`   - ${hook}:`, loaded ? '✅' : '❌');
  });

  console.log('\n6. Webflow IX2 Engine:');
  console.log('   - IX2Runtime:', libraryStatus.IX2Runtime ? '✅' : '❌');
  console.log('   - IX2_EVENTS:', libraryStatus.IX2_EVENTS ? '✅' : '❌');
  console.log('   - IX2_ACTIONS:', libraryStatus.IX2_ACTIONS ? '✅' : '❌');

  console.log('\n7. Layout Animations:');
  console.log('   - LayoutAnimations:', libraryStatus.LayoutAnimations ? '✅' : '❌');
  Object.entries(libraryStatus.layoutMethods).forEach(([method, loaded]) => {
    console.log(`   - ${method}:`, loaded ? '✅' : '❌');
  });

  console.log('\n8. NCO Spring Physics:');
  console.log('   - NCOSpring:', libraryStatus.NCOSpring ? '✅' : '❌');
  Object.entries(libraryStatus.springMethods).forEach(([method, loaded]) => {
    console.log(`   - ${method}:`, loaded ? '✅' : '❌');
  });

  console.log('\n═══════════════════════════════════════════════════════════════');
  console.log('NCO Console Logs:');
  logs.forEach((log) => console.log('  ', log));

  if (errors.length > 0) {
    console.log('\nErrors:');
    errors.forEach((err) => console.log('  ❌', err));
  }
  console.log('═══════════════════════════════════════════════════════════════\n');

  // 핵심 라이브러리 검증
  expect(libraryStatus.jQuery).toBe(true);
  expect(libraryStatus.gsap).toBe(true);
  expect(libraryStatus.FramerMotion).toBe(true);
  expect(libraryStatus.LayoutAnimations).toBe(true);
  expect(libraryStatus.NCOSpring).toBe(true);
});

test('GSAP 애니메이션 실행 테스트', async ({ page }) => {
  const TASK_ID = 'dl-1766470016383-atw40no';

  await page.goto(`http://localhost:6260/api/downloader/preview/${TASK_ID}/index.html`, {
    waitUntil: 'networkidle',
    timeout: 60000,
  });

  await page.waitForTimeout(2000);

  // GSAP 애니메이션 실행 테스트
  const animationResult = await page.evaluate(() => {
    if (!window.gsap) return { success: false, error: 'GSAP not loaded' };

    try {
      // 테스트 요소 생성
      const testEl = document.createElement('div');
      testEl.id = 'gsap-test-element';
      testEl.style.cssText =
        'width:100px;height:100px;background:red;position:fixed;top:0;left:-200px;z-index:99999;';
      document.body.appendChild(testEl);

      // GSAP 애니메이션 실행
      window.gsap.to(testEl, {
        x: 100,
        duration: 0.5,
        onComplete: () => {
          testEl.remove();
        },
      });

      return { success: true, gsapVersion: window.gsap.version };
    } catch (e) {
      return { success: false, error: (e as Error).message };
    }
  });

  console.log('GSAP Animation Test:', animationResult);
  expect(animationResult.success).toBe(true);
});

test('Framer Motion 스프링 애니메이션 테스트', async ({ page }) => {
  const TASK_ID = 'dl-1766470016383-atw40no';

  await page.goto(`http://localhost:6260/api/downloader/preview/${TASK_ID}/index.html`, {
    waitUntil: 'networkidle',
    timeout: 60000,
  });

  await page.waitForTimeout(2000);

  // Framer Motion 스프링 테스트
  const springResult = await page.evaluate(() => {
    const FM = (window as any).FramerMotion;
    if (!FM) return { success: false, error: 'FramerMotion not loaded' };

    try {
      // 스프링 생성
      const springConfig = FM.spring({ stiffness: 200, damping: 20 });

      // 모션 값 테스트
      const motionValue = FM.useMotionValue(0);
      motionValue.set(100);

      // 스크롤 훅 테스트
      const scroll = FM.useScroll();

      return {
        success: true,
        springType: springConfig.type,
        motionValueResult: motionValue.get(),
        scrollHookLoaded: !!scroll.scrollY,
      };
    } catch (e) {
      return { success: false, error: (e as Error).message };
    }
  });

  console.log('Framer Motion Spring Test:', springResult);
  expect(springResult.success).toBe(true);
});
