import { test, expect } from '@playwright/test';

const TASK_ID = 'dl-1766662076605-fq2302p';

test('cryptix Lenis 재정의 에러 수정 검증', async ({ browser }) => {
  const [origCtx, localCtx] = await Promise.all([
    browser.newContext({ viewport: { width: 1280, height: 800 } }),
    browser.newContext({ viewport: { width: 1280, height: 800 } }),
  ]);

  const [origPage, localPage] = await Promise.all([origCtx.newPage(), localCtx.newPage()]);

  // 에러 캡처
  const localErrors: string[] = [];
  localPage.on('pageerror', (err) => localErrors.push(err.message));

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

  // 스크롤 300px
  await Promise.all([
    origPage.evaluate(() => window.scrollTo(0, 300)),
    localPage.evaluate(() => window.scrollTo(0, 300)),
  ]);
  await Promise.all([origPage.waitForTimeout(500), localPage.waitForTimeout(500)]);

  // h1 비교
  const [origH1, localH1] = await Promise.all([
    origPage.evaluate(() => {
      const h1 = document.querySelector('h1');
      return h1
        ? { opacity: getComputedStyle(h1).opacity, transform: getComputedStyle(h1).transform }
        : null;
    }),
    localPage.evaluate(() => {
      const h1 = document.querySelector('h1');
      return h1
        ? { opacity: getComputedStyle(h1).opacity, transform: getComputedStyle(h1).transform }
        : null;
    }),
  ]);

  console.log('\n=== h1 상태 (스크롤 300px) ===');
  console.log('원본:', origH1);
  console.log('로컬:', localH1);

  // 시각적 검증
  expect(localH1?.opacity).toBe(origH1?.opacity);
  expect(localH1?.transform).toBe(origH1?.transform);
  console.log('✓ 시각적 상태 일치');

  // Lenis 에러 확인
  const lenisErrors = localErrors.filter((e) => e.includes('Lenis'));
  console.log('\n=== Lenis 관련 에러 ===');
  if (lenisErrors.length === 0) {
    console.log('✓ Lenis 재정의 에러 없음');
  } else {
    console.log('✗ Lenis 에러 발견:', lenisErrors);
  }

  // Critical 에러 확인
  const criticalErrors = localErrors.filter(
    (e) => !e.includes('Lenis') && !e.includes("undefined (reading 'add')")
  );
  console.log('\n=== 기타 에러 ===');
  console.log(criticalErrors.length === 0 ? '없음' : criticalErrors);

  // Lenis 에러가 없어야 함
  expect(lenisErrors.length).toBe(0);

  console.log('\n=== 결과: 모든 검증 통과 ===');

  await origCtx.close();
  await localCtx.close();
});
