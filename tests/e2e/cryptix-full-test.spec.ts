import { test, expect } from '@playwright/test';

test('cryptix.framer.website 다운로드 및 시각적 비교', async ({ browser, request }) => {
  // 1. 다운로드 API 호출
  console.log('=== 1. 다운로드 시작 ===');
  const downloadResponse = await request.post('http://localhost:6260/api/downloader/download', {
    data: {
      url: 'https://cryptix.framer.website/',
      options: {
        includeAssets: true,
        includeScripts: true,
        includeStyles: true,
        followLinks: false,
        maxDepth: 0,
      },
    },
  });

  expect(downloadResponse.ok()).toBeTruthy();
  const downloadResult = await downloadResponse.json();
  console.log('다운로드 결과:', JSON.stringify(downloadResult, null, 2));

  const taskId = downloadResult.taskId;
  expect(taskId).toBeTruthy();

  // 2. 다운로드 완료 대기
  console.log('\n=== 2. 다운로드 완료 대기 ===');
  let status = 'pending';
  let attempts = 0;
  const maxAttempts = 60;

  while (status !== 'completed' && status !== 'failed' && attempts < maxAttempts) {
    await new Promise((r) => setTimeout(r, 2000));
    const statusResponse = await request.get(
      `http://localhost:6260/api/downloader/status/${taskId}`
    );
    const statusData = await statusResponse.json();
    status = statusData.status;
    console.log(`[${attempts}] 상태: ${status}`);
    attempts++;
  }

  expect(status).toBe('completed');

  // 3. 브라우저 컨텍스트 생성
  console.log('\n=== 3. 시각적 비교 시작 ===');
  const [origCtx, localCtx] = await Promise.all([
    browser.newContext({ viewport: { width: 1280, height: 800 } }),
    browser.newContext({ viewport: { width: 1280, height: 800 } }),
  ]);

  const [origPage, localPage] = await Promise.all([origCtx.newPage(), localCtx.newPage()]);

  // 콘솔 에러 캡처
  const localErrors: string[] = [];
  localPage.on('pageerror', (err) => localErrors.push(err.message));

  // 4. 페이지 로드
  console.log('페이지 로딩...');
  await Promise.all([
    origPage.goto('https://cryptix.framer.website/', { waitUntil: 'networkidle', timeout: 60000 }),
    localPage.goto(
      `http://localhost:6260/api/downloader/preview?taskId=${taskId}&file=index.html`,
      {
        waitUntil: 'networkidle',
        timeout: 30000,
      }
    ),
  ]);

  await Promise.all([origPage.waitForTimeout(3000), localPage.waitForTimeout(3000)]);

  // 5. 초기 상태 스크린샷
  console.log('\n초기 상태 캡처...');
  await Promise.all([
    origPage.screenshot({ path: 'temp-ing/cryptix-test-orig-0.png', fullPage: false }),
    localPage.screenshot({ path: 'temp-ing/cryptix-test-local-0.png', fullPage: false }),
  ]);

  // 6. 스크롤 후 스크린샷
  console.log('스크롤 500px 후 캡처...');
  await Promise.all([
    origPage.evaluate(() => window.scrollTo(0, 500)),
    localPage.evaluate(() => window.scrollTo(0, 500)),
  ]);

  await Promise.all([origPage.waitForTimeout(500), localPage.waitForTimeout(500)]);

  await Promise.all([
    origPage.screenshot({ path: 'temp-ing/cryptix-test-orig-500.png', fullPage: false }),
    localPage.screenshot({ path: 'temp-ing/cryptix-test-local-500.png', fullPage: false }),
  ]);

  // 7. 요소 상태 비교
  console.log('\n=== 요소 상태 비교 ===');
  const origState = await origPage.evaluate(() => {
    const hero = document.querySelector('h1, [class*="hero"]') as HTMLElement;
    return {
      scrollY: window.scrollY,
      heroOpacity: hero ? getComputedStyle(hero).opacity : 'N/A',
      heroTransform: hero ? getComputedStyle(hero).transform : 'N/A',
    };
  });

  const localState = await localPage.evaluate(() => {
    const hero = document.querySelector('h1, [class*="hero"]') as HTMLElement;
    return {
      scrollY: window.scrollY,
      heroOpacity: hero ? getComputedStyle(hero).opacity : 'N/A',
      heroTransform: hero ? getComputedStyle(hero).transform : 'N/A',
    };
  });

  console.log('원본:', JSON.stringify(origState, null, 2));
  console.log('로컬:', JSON.stringify(localState, null, 2));

  // 8. 에러 확인
  if (localErrors.length > 0) {
    console.log('\n=== 로컬 에러 ===');
    localErrors.forEach((e) => console.log(e));
  }

  // 9. 결과 요약
  console.log('\n=== 결과 요약 ===');
  console.log(`다운로드 taskId: ${taskId}`);
  console.log(`스크린샷:`);
  console.log(`  - temp-ing/cryptix-test-orig-0.png`);
  console.log(`  - temp-ing/cryptix-test-local-0.png`);
  console.log(`  - temp-ing/cryptix-test-orig-500.png`);
  console.log(`  - temp-ing/cryptix-test-local-500.png`);

  await origCtx.close();
  await localCtx.close();
});
