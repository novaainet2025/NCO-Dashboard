import { test, expect } from '@playwright/test';

test.describe('Content-Type Fix Verification', () => {
  test('GSAP and Webflow libraries load correctly', async ({ page }) => {
    test.setTimeout(60000);

    // 콘솔 에러 수집
    const consoleErrors: string[] = [];
    const networkErrors: string[] = [];
    const loadedScripts: string[] = [];

    page.on('console', msg => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    page.on('requestfailed', request => {
      networkErrors.push(`${request.url()} - ${request.failure()?.errorText}`);
    });

    page.on('response', response => {
      const url = response.url();
      const contentType = response.headers()['content-type'] || '';
      if (url.includes('.js') && response.status() === 200) {
        loadedScripts.push(`${url.split('/').pop()}: ${contentType}`);
      }
    });

    // 다운로드된 사이트 열기
    await page.goto('http://localhost:6260/api/downloader/preview/dl-1766540428537-wvj2ct2/index.html');
    await page.waitForTimeout(3000);

    // 초기 스크린샷
    await page.screenshot({ path: 'temp-ing/content-type-1-initial.png', fullPage: false });

    // GSAP 로딩 확인
    const gsapLoaded = await page.evaluate(() => {
      return typeof (window as any).gsap !== 'undefined';
    });
    console.log('GSAP loaded:', gsapLoaded);

    // Webflow 로딩 확인
    const webflowLoaded = await page.evaluate(() => {
      return typeof (window as any).Webflow !== 'undefined';
    });
    console.log('Webflow loaded:', webflowLoaded);

    // ScrollTrigger 확인
    const scrollTriggerLoaded = await page.evaluate(() => {
      const gsap = (window as any).gsap;
      return gsap && typeof gsap.registerPlugin === 'function';
    });
    console.log('ScrollTrigger available:', scrollTriggerLoaded);

    // 스크롤 테스트 (애니메이션 트리거)
    await page.evaluate(() => window.scrollTo(0, 500));
    await page.waitForTimeout(1000);
    await page.screenshot({ path: 'temp-ing/content-type-2-scrolled.png', fullPage: false });

    // 결과 출력
    console.log('\n=== Loaded Scripts (Content-Type) ===');
    loadedScripts.forEach(s => console.log(s));

    console.log('\n=== Console Errors ===');
    consoleErrors.forEach(e => console.log(e));

    console.log('\n=== Network Errors ===');
    networkErrors.forEach(e => console.log(e));

    // 검증
    expect(gsapLoaded).toBe(true);
    expect(webflowLoaded).toBe(true);
    expect(consoleErrors.filter(e =>
      e.includes('MIME type') ||
      e.includes('text/html') ||
      e.includes('Failed to load')
    )).toHaveLength(0);
  });
});
