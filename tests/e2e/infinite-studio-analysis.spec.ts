import { test, expect } from '@playwright/test';

test('analyze infinite-studio download issues', async ({ page }) => {
  test.setTimeout(60000);

  // 콘솔 에러 수집
  const consoleErrors: string[] = [];
  const networkErrors: string[] = [];

  page.on('console', msg => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });

  page.on('requestfailed', request => {
    networkErrors.push(`${request.url()} - ${request.failure()?.errorText}`);
  });

  // 로컬 서버로 다운로드된 사이트 열기
  await page.goto('http://localhost:6260/api/downloader/preview/dl-1766540428537-wvj2ct2/index.html');
  await page.waitForTimeout(5000);

  // 스크린샷
  await page.screenshot({ path: 'temp-ing/infinite-analysis-1-initial.png', fullPage: false });

  // 이미지 로딩 상태 확인
  const images = await page.evaluate(() => {
    const imgs = document.querySelectorAll('img');
    return Array.from(imgs).map(img => ({
      src: img.src,
      complete: img.complete,
      naturalWidth: img.naturalWidth,
      displayed: img.offsetWidth > 0 && img.offsetHeight > 0
    })).slice(0, 10);
  });

  console.log('=== Image Status ===');
  images.forEach((img, i) => {
    console.log(`${i + 1}. ${img.src.slice(-50)}`);
    console.log(`   Complete: ${img.complete}, Width: ${img.naturalWidth}, Displayed: ${img.displayed}`);
  });

  // 스크롤해서 애니메이션 트리거
  await page.evaluate(() => window.scrollTo(0, 500));
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'temp-ing/infinite-analysis-2-scrolled.png', fullPage: false });

  // 에러 출력
  console.log('\n=== Console Errors ===');
  consoleErrors.forEach(e => console.log(e));

  console.log('\n=== Network Errors ===');
  networkErrors.forEach(e => console.log(e));

  // GSAP 확인
  const gsapLoaded = await page.evaluate(() => {
    return typeof (window as any).gsap !== 'undefined';
  });
  console.log('\n=== GSAP Loaded:', gsapLoaded);

  // Webflow 확인
  const webflowLoaded = await page.evaluate(() => {
    return typeof (window as any).Webflow !== 'undefined';
  });
  console.log('=== Webflow Loaded:', webflowLoaded);
});
