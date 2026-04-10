/**
 * 히어로 섹션 그라데이션 및 스크롤 디버그
 */

import { test } from '@playwright/test';

test('히어로 섹션 그라데이션 비교', async ({ browser }) => {
  const TASK_ID = 'dl-1766470016383-atw40no';
  const ORIGINAL_URL = 'https://cryptix.framer.website/';
  const VIEWPORT = { width: 1280, height: 720 };

  // deviceScaleFactor를 1로 설정하여 동일한 스케일 보장
  const originalContext = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: 1,
  });
  const localContext = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: 1,
  });

  const originalPage = await originalContext.newPage();
  const localPage = await localContext.newPage();

  try {
    // 병렬 로드
    await Promise.all([
      originalPage.goto(ORIGINAL_URL, { waitUntil: 'networkidle', timeout: 30000 }),
      localPage.goto(`http://localhost:6260/api/downloader/preview/${TASK_ID}/index.html`, {
        waitUntil: 'networkidle',
        timeout: 30000,
      }),
    ]);

    // 애니메이션 대기
    await Promise.all([originalPage.waitForTimeout(3000), localPage.waitForTimeout(3000)]);

    // 스크린샷 (deviceScaleFactor: 1)
    await originalPage.screenshot({ path: 'temp-ing/v3-final-original.png', fullPage: false });
    await localPage.screenshot({ path: 'temp-ing/v3-final-local.png', fullPage: false });

    // 스크롤 테스트
    console.log('\n=== 스크롤 테스트 ===');
    const localScrollTest = await localPage.evaluate(() => {
      const scrollBefore = window.scrollY;
      window.scrollTo(0, 500);
      return {
        scrollBefore,
        scrollAfter: window.scrollY,
        bodyScrollHeight: document.body.scrollHeight,
        windowHeight: window.innerHeight,
      };
    });
    console.log('Local scroll test:', localScrollTest);

    await localPage.waitForTimeout(1000);

    const scrollAfterDelay = await localPage.evaluate(() => window.scrollY);
    console.log('Scroll after delay:', scrollAfterDelay);

    console.log('Screenshots saved with deviceScaleFactor: 1');
  } finally {
    await originalContext.close();
    await localContext.close();
  }
});
