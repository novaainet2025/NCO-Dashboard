import { test } from '@playwright/test';

test('원본 vs 로컬 나란히 비교', async ({ browser }) => {
  const [origCtx, localCtx] = await Promise.all([
    browser.newContext({ viewport: { width: 1280, height: 720 } }),
    browser.newContext({ viewport: { width: 1280, height: 720 } }),
  ]);

  const [origPage, localPage] = await Promise.all([origCtx.newPage(), localCtx.newPage()]);

  await Promise.all([
    origPage.goto('https://cryptix.framer.website/', { waitUntil: 'networkidle', timeout: 60000 }),
    localPage.goto(
      'http://localhost:6260/api/downloader/preview?taskId=dl-1766470016383-atw40no&file=index.html',
      { waitUntil: 'networkidle', timeout: 30000 }
    ),
  ]);

  await Promise.all([origPage.waitForTimeout(3000), localPage.waitForTimeout(3000)]);

  // 초기 상태
  await Promise.all([
    origPage.screenshot({ path: 'temp-ing/side-orig-0.png' }),
    localPage.screenshot({ path: 'temp-ing/side-local-0.png' }),
  ]);

  // 스크롤 후
  await Promise.all([
    origPage.evaluate(() => window.scrollTo(0, 500)),
    localPage.evaluate(() => window.scrollTo(0, 500)),
  ]);

  await Promise.all([origPage.waitForTimeout(500), localPage.waitForTimeout(500)]);

  await Promise.all([
    origPage.screenshot({ path: 'temp-ing/side-orig-500.png' }),
    localPage.screenshot({ path: 'temp-ing/side-local-500.png' }),
  ]);

  console.log('Screenshots saved:');
  console.log('  temp-ing/side-orig-0.png, temp-ing/side-local-0.png');
  console.log('  temp-ing/side-orig-500.png, temp-ing/side-local-500.png');

  await origCtx.close();
  await localCtx.close();
});
