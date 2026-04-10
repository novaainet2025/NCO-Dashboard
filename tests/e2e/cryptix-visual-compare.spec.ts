import { test } from '@playwright/test';

const TASK_ID = 'dl-1766661392571-rf0oj3m';

test('cryptix 원본 vs 로컬 시각적 비교', async ({ browser }) => {
  const [origCtx, localCtx] = await Promise.all([
    browser.newContext({ viewport: { width: 1280, height: 800 } }),
    browser.newContext({ viewport: { width: 1280, height: 800 } }),
  ]);

  const [origPage, localPage] = await Promise.all([origCtx.newPage(), localCtx.newPage()]);

  // 콘솔 에러 캡처
  const localErrors: string[] = [];
  localPage.on('pageerror', (err) => localErrors.push(err.message));

  console.log('페이지 로딩...');
  await Promise.all([
    origPage.goto('https://cryptix.framer.website/', { waitUntil: 'networkidle', timeout: 60000 }),
    localPage.goto(
      `http://localhost:6260/api/downloader/preview?taskId=${TASK_ID}&file=index.html`,
      {
        waitUntil: 'networkidle',
        timeout: 30000,
      }
    ),
  ]);

  await Promise.all([origPage.waitForTimeout(3000), localPage.waitForTimeout(3000)]);

  // 초기 상태 스크린샷
  console.log('\n=== 초기 상태 ===');
  await Promise.all([
    origPage.screenshot({ path: 'temp-ing/cryptix-compare-orig-0.png', fullPage: false }),
    localPage.screenshot({ path: 'temp-ing/cryptix-compare-local-0.png', fullPage: false }),
  ]);

  // 스크롤 테스트 - 여러 위치
  const scrollPositions = [300, 600, 1000];

  for (const scrollY of scrollPositions) {
    await Promise.all([
      origPage.evaluate((y) => window.scrollTo(0, y), scrollY),
      localPage.evaluate((y) => window.scrollTo(0, y), scrollY),
    ]);

    await Promise.all([origPage.waitForTimeout(500), localPage.waitForTimeout(500)]);

    // 요소 상태 비교
    const [origState, localState] = await Promise.all([
      origPage.evaluate(() => {
        const hero = document.querySelector('h1, [class*="hero"]') as HTMLElement;
        return {
          scrollY: window.scrollY,
          heroOpacity: hero ? getComputedStyle(hero).opacity : 'N/A',
          heroTransform: hero ? getComputedStyle(hero).transform : 'N/A',
        };
      }),
      localPage.evaluate(() => {
        const hero = document.querySelector('h1, [class*="hero"]') as HTMLElement;
        return {
          scrollY: window.scrollY,
          heroOpacity: hero ? getComputedStyle(hero).opacity : 'N/A',
          heroTransform: hero ? getComputedStyle(hero).transform : 'N/A',
        };
      }),
    ]);

    console.log(`\n스크롤 ${scrollY}px:`);
    console.log(
      `  원본 - opacity: ${origState.heroOpacity}, transform: ${origState.heroTransform?.slice(0, 50)}`
    );
    console.log(
      `  로컬 - opacity: ${localState.heroOpacity}, transform: ${localState.heroTransform?.slice(0, 50)}`
    );

    // 일치 확인
    const opacityMatch = origState.heroOpacity === localState.heroOpacity;
    console.log(`  opacity 일치: ${opacityMatch ? '✓' : '✗'}`);

    await Promise.all([
      origPage.screenshot({
        path: `temp-ing/cryptix-compare-orig-${scrollY}.png`,
        fullPage: false,
      }),
      localPage.screenshot({
        path: `temp-ing/cryptix-compare-local-${scrollY}.png`,
        fullPage: false,
      }),
    ]);
  }

  // 에러 확인
  if (localErrors.length > 0) {
    console.log('\n=== 로컬 JS 에러 ===');
    localErrors.forEach((e) => console.log(e));
  } else {
    console.log('\n=== JS 에러 없음 ===');
  }

  console.log('\n=== 결과 요약 ===');
  console.log(`다운로드 taskId: ${TASK_ID}`);
  console.log('스크린샷 저장 완료: temp-ing/cryptix-compare-*.png');

  await origCtx.close();
  await localCtx.close();
});
