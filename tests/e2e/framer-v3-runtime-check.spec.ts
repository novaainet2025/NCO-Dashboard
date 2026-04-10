/**
 * Framer v3 Runtime 주입 확인 테스트
 */

import { test, expect } from '@playwright/test';

test('로컬 미리보기에서 v3 런타임 주입 확인', async ({ page }) => {
  const TASK_ID = 'dl-1766470016383-atw40no';

  // 콘솔 로그 캡처
  const logs: string[] = [];
  page.on('console', (msg) => logs.push(msg.text()));

  // 로컬 미리보기 로드
  await page.goto(`http://localhost:6260/api/downloader/preview/${TASK_ID}/index.html`, {
    waitUntil: 'domcontentloaded',
    timeout: 15000,
  });

  // v3 런타임 스크립트 확인
  const runtimeScript = await page.$('#framer-appear-runtime-v3');
  console.log('Runtime script exists:', !!runtimeScript);

  // 초기 스타일 확인
  const initialStyle = await page.$('#framer-appear-initial-v3');
  console.log('Initial style exists:', !!initialStyle);

  // __framer__appearAnimationsContent 확인
  const framerData = await page.$('#__framer__appearAnimationsContent');
  console.log('Framer animation data exists:', !!framerData);

  // appear 요소 확인
  const appearElements = await page.$$('[data-framer-appear-id]');
  console.log('Appear elements count:', appearElements.length);

  // HTML 일부 출력 (디버깅용)
  const headHtml = await page.evaluate(() => {
    return document.head.innerHTML.substring(0, 2000);
  });
  console.log(
    'Head HTML preview:',
    headHtml.includes('framer-appear-runtime-v3') ? 'v3 runtime FOUND' : 'v3 runtime NOT found'
  );

  // 2초 대기 후 스크린샷
  await page.waitForTimeout(2000);

  await page.screenshot({
    path: 'temp-ing/v3-runtime-check.png',
    fullPage: false,
  });

  console.log(
    'Captured logs:',
    logs.filter((l) => l.includes('Framer'))
  );
});

test('원본과 로컬 비교 스크린샷', async ({ browser }) => {
  const TASK_ID = 'dl-1766470016383-atw40no';
  const ORIGINAL_URL = 'https://cryptix.framer.website/';

  const [originalPage, localPage] = await Promise.all([browser.newPage(), browser.newPage()]);

  try {
    // 병렬 로드
    await Promise.all([
      originalPage.goto(ORIGINAL_URL, { waitUntil: 'networkidle', timeout: 30000 }),
      localPage.goto(`http://localhost:6260/api/downloader/preview/${TASK_ID}/index.html`, {
        waitUntil: 'networkidle',
        timeout: 30000,
      }),
    ]);

    // 애니메이션 완료 대기
    await Promise.all([originalPage.waitForTimeout(2500), localPage.waitForTimeout(2500)]);

    // 스크린샷 캡처
    await Promise.all([
      originalPage.screenshot({ path: 'temp-ing/v3-final-original.png', fullPage: false }),
      localPage.screenshot({ path: 'temp-ing/v3-final-local.png', fullPage: false }),
    ]);

    console.log('Screenshots saved: v3-final-original.png, v3-final-local.png');
  } finally {
    await originalPage.close();
    await localPage.close();
  }
});
