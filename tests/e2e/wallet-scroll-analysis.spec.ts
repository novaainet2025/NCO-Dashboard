import { test } from '@playwright/test';

test('wallettemplate 스크롤 애니메이션 분석', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();

  // 콘솔 로그 캡처
  const logs: string[] = [];
  page.on('console', (msg) => logs.push(`[${msg.type()}] ${msg.text()}`));
  page.on('pageerror', (err) => logs.push(`[error] ${err.message}`));

  await page.goto('https://wallettemplate.framer.website/', {
    waitUntil: 'networkidle',
    timeout: 60000,
  });

  await page.waitForTimeout(3000);

  // 초기 상태 스크린샷
  await page.screenshot({ path: 'temp-ing/wallet-analysis-0.png' });

  // 스크롤 애니메이션 관련 정보 수집
  const animationInfo = await page.evaluate(() => {
    const result: any = {
      hasGSAP: !!(window as any).gsap,
      hasScrollTrigger: !!(window as any).ScrollTrigger,
      hasLenis: !!(window as any).lenis || !!(window as any).Lenis,
      hasFramerMotion:
        !!(window as any).__FRAMER_MOTION_VERSION ||
        document.querySelector('[data-framer-appear-id]'),
      scrollHeight: document.documentElement.scrollHeight,
      viewportHeight: window.innerHeight,

      // data-framer-appear-id 요소들
      framerAppearElements: Array.from(document.querySelectorAll('[data-framer-appear-id]'))
        .map((el) => ({
          id: el.getAttribute('data-framer-appear-id'),
          tag: el.tagName,
          classes: el.className,
          style: (el as HTMLElement).style.cssText,
          computedOpacity: getComputedStyle(el).opacity,
          computedTransform: getComputedStyle(el).transform,
        }))
        .slice(0, 10),

      // Scroll trigger 관련 요소들
      scrollTriggerElements: Array.from(
        document.querySelectorAll('[data-scroll], [data-scroll-trigger]')
      ).length,

      // 스크롤 관련 스크립트 확인
      scripts: Array.from(document.querySelectorAll('script'))
        .map((s) => s.src || s.textContent?.slice(0, 100) + '...')
        .filter((s) => s.includes('scroll') || s.includes('gsap') || s.includes('trigger')),
    };

    return result;
  });

  console.log('\n=== wallettemplate 애니메이션 정보 ===');
  console.log(JSON.stringify(animationInfo, null, 2));

  // 여러 스크롤 위치에서 요소 상태 확인
  const scrollPositions = [0, 200, 400, 600, 800];

  for (const scrollY of scrollPositions) {
    await page.evaluate((y) => window.scrollTo(0, y), scrollY);
    await page.waitForTimeout(500);

    const state = await page.evaluate(() => {
      const appearElements = document.querySelectorAll('[data-framer-appear-id]');
      return Array.from(appearElements)
        .slice(0, 5)
        .map((el) => ({
          id: el.getAttribute('data-framer-appear-id'),
          opacity: getComputedStyle(el).opacity,
          transform: getComputedStyle(el).transform,
          visibility: getComputedStyle(el).visibility,
        }));
    });

    console.log(`\n스크롤 ${scrollY}px:`);
    console.log(JSON.stringify(state, null, 2));

    await page.screenshot({ path: `temp-ing/wallet-analysis-${scrollY}.png` });
  }

  // 콘솔 에러 확인
  const errors = logs.filter((l) => l.includes('[error]'));
  if (errors.length > 0) {
    console.log('\n=== 콘솔 에러 ===');
    errors.slice(0, 5).forEach((e) => console.log(e));
  }

  await context.close();
});
