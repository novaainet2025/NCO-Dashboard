import { test } from '@playwright/test';

const TASK_ID = 'dl-1766661735550-4zfd4vb';

test('cryptix 최종 시각적 비교', async ({ browser }) => {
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

  // 스크롤 테스트 - 여러 위치
  const scrollPositions = [0, 300, 500];

  for (const scrollY of scrollPositions) {
    await Promise.all([
      origPage.evaluate((y) => window.scrollTo(0, y), scrollY),
      localPage.evaluate((y) => window.scrollTo(0, y), scrollY),
    ]);

    await Promise.all([origPage.waitForTimeout(500), localPage.waitForTimeout(500)]);

    // h1 요소 상태 비교
    const [origState, localState] = await Promise.all([
      origPage.evaluate(() => {
        const h1 = document.querySelector('h1');
        if (!h1) return { found: false };
        return {
          found: true,
          opacity: getComputedStyle(h1).opacity,
          transform: getComputedStyle(h1).transform,
        };
      }),
      localPage.evaluate(() => {
        const h1 = document.querySelector('h1');
        if (!h1) return { found: false };
        return {
          found: true,
          opacity: getComputedStyle(h1).opacity,
          transform: getComputedStyle(h1).transform,
        };
      }),
    ]);

    console.log(`\n스크롤 ${scrollY}px:`);
    console.log(
      `  원본 - opacity: ${origState.opacity}, transform: ${origState.transform?.slice(0, 30)}`
    );
    console.log(
      `  로컬 - opacity: ${localState.opacity}, transform: ${localState.transform?.slice(0, 30)}`
    );

    // 일치 확인
    const opacityMatch = origState.opacity === localState.opacity;
    const transformMatch = origState.transform === localState.transform;
    console.log(
      `  opacity 일치: ${opacityMatch ? '✓' : '✗'}, transform 일치: ${transformMatch ? '✓' : '✗'}`
    );

    await Promise.all([
      origPage.screenshot({ path: `temp-ing/cryptix-final-orig-${scrollY}.png`, fullPage: false }),
      localPage.screenshot({
        path: `temp-ing/cryptix-final-local-${scrollY}.png`,
        fullPage: false,
      }),
    ]);
  }

  // 에러 확인
  if (localErrors.length > 0) {
    console.log('\n=== 로컬 JS 에러 ===');
    localErrors.slice(0, 5).forEach((e) => console.log(e));
  } else {
    console.log('\n=== JS 에러 없음 ===');
  }

  console.log('\n=== 결과 요약 ===');
  console.log(`다운로드 taskId: ${TASK_ID}`);
  console.log('스크린샷 저장: temp-ing/cryptix-final-*.png');

  await origCtx.close();
  await localCtx.close();
});
