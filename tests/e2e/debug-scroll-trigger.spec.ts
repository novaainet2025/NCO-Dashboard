import { test } from '@playwright/test';

test('스크롤 패럴랙스 원본 분석', async ({ browser }) => {
  const ORIGINAL_URL = 'https://cryptix.framer.website/';
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();

  await page.goto(ORIGINAL_URL, { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(2000);

  // 스크롤 전
  await page.screenshot({ path: 'temp-ing/orig-scroll-0000.png' });

  // 스크롤 중
  for (const y of [100, 200, 300, 400, 500]) {
    await page.evaluate((scrollY) => window.scrollTo(0, scrollY), y);
    await page.waitForTimeout(300);
    await page.screenshot({ path: 'temp-ing/orig-scroll-' + String(y).padStart(4, '0') + '.png' });
  }

  console.log('Original scroll captures done');
  await context.close();
});

test('로컬 스크롤 애니메이션 확인', async ({ browser }) => {
  const TASK_ID = 'dl-1766470016383-atw40no';
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();

  await page.goto('http://localhost:6260/api/downloader/preview/' + TASK_ID + '/index.html', {
    waitUntil: 'networkidle',
    timeout: 30000,
  });
  await page.waitForTimeout(2000);

  // 스크롤 전
  await page.screenshot({ path: 'temp-ing/local-scroll-0000.png' });

  // 스크롤 중
  for (const y of [100, 200, 300, 400, 500]) {
    await page.evaluate((scrollY) => window.scrollTo(0, scrollY), y);
    await page.waitForTimeout(300);
    await page.screenshot({ path: 'temp-ing/local-scroll-' + String(y).padStart(4, '0') + '.png' });
  }

  // 라이브러리 확인
  const libs = await page.evaluate(() => ({
    gsap: typeof (window as any).gsap !== 'undefined',
    scrollTrigger: typeof (window as any).ScrollTrigger !== 'undefined',
  }));
  console.log('Libraries:', libs);
  console.log('Local scroll captures done');
  await context.close();
});
