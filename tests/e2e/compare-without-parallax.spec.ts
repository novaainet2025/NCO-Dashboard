/**
 * 원본과 로컬 비교 - 스크롤 패럴랙스 없이
 */

import { test, expect } from '@playwright/test';

test('원본과 로컬 초기 상태 비교', async ({ browser }) => {
  const TASK_ID = 'dl-1766470016383-atw40no';
  const ORIGINAL_URL = 'https://cryptix.framer.website/';

  // 두 페이지 동시 로드
  const originalContext = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
  });
  const localContext = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
  });

  const originalPage = await originalContext.newPage();
  const localPage = await localContext.newPage();

  await Promise.all([
    originalPage.goto(ORIGINAL_URL, { waitUntil: 'networkidle', timeout: 60000 }),
    localPage.goto(
      `http://localhost:6260/api/downloader/preview?taskId=${TASK_ID}&file=index.html`,
      {
        waitUntil: 'networkidle',
        timeout: 30000,
      }
    ),
  ]);

  await Promise.all([originalPage.waitForTimeout(3000), localPage.waitForTimeout(3000)]);

  // 초기 상태 (scrollY=0) 스크린샷
  console.log('\n=== 초기 상태 (scrollY=0) ===');
  await Promise.all([
    originalPage.screenshot({ path: 'temp-ing/compare-orig-0.png' }),
    localPage.screenshot({ path: 'temp-ing/compare-local-0.png' }),
  ]);

  // 히어로 텍스트 상태 비교
  const getHeroState = async (page: any, name: string) => {
    return page.evaluate((label: string) => {
      // "Take Control" 텍스트 찾기
      const allElements = Array.from(document.querySelectorAll('*'));
      for (const el of allElements) {
        const text = el.textContent?.trim() || '';
        if (text.startsWith('Take Control') && text.length < 100) {
          const style = getComputedStyle(el);
          const rect = el.getBoundingClientRect();
          return {
            label,
            found: true,
            rect: { top: rect.top.toFixed(0), left: rect.left.toFixed(0) },
            opacity: style.opacity,
            transform: style.transform,
            visibility: style.visibility,
            display: style.display,
          };
        }
      }
      return { label, found: false };
    }, name);
  };

  const [origState, localState] = await Promise.all([
    getHeroState(originalPage, 'original'),
    getHeroState(localPage, 'local'),
  ]);

  console.log('Original:', JSON.stringify(origState, null, 2));
  console.log('Local:', JSON.stringify(localState, null, 2));

  // 스크롤 후 상태 비교 (300px)
  console.log('\n=== 스크롤 후 (scrollY=300) ===');
  await Promise.all([
    originalPage.evaluate(() => window.scrollTo(0, 300)),
    localPage.evaluate(() => window.scrollTo(0, 300)),
  ]);

  await Promise.all([originalPage.waitForTimeout(500), localPage.waitForTimeout(500)]);

  await Promise.all([
    originalPage.screenshot({ path: 'temp-ing/compare-orig-300.png' }),
    localPage.screenshot({ path: 'temp-ing/compare-local-300.png' }),
  ]);

  const [origState300, localState300] = await Promise.all([
    getHeroState(originalPage, 'original'),
    getHeroState(localPage, 'local'),
  ]);

  console.log('Original (300px):', JSON.stringify(origState300, null, 2));
  console.log('Local (300px):', JSON.stringify(localState300, null, 2));

  // 로컬에서 패럴랙스 스크립트 비활성화 테스트
  console.log('\n=== 로컬에서 패럴랙스 비활성화 ===');
  await localPage.evaluate(() => {
    const runtime = (window as any).framerScrollParallax;
    if (runtime && runtime.destroy) {
      runtime.destroy();
      console.log('Parallax destroyed');
    }
  });

  // 스크롤 0으로 복원
  await localPage.evaluate(() => window.scrollTo(0, 0));
  await localPage.waitForTimeout(500);
  await localPage.screenshot({ path: 'temp-ing/compare-local-no-parallax-0.png' });

  // 스크롤 300으로
  await localPage.evaluate(() => window.scrollTo(0, 300));
  await localPage.waitForTimeout(500);
  await localPage.screenshot({ path: 'temp-ing/compare-local-no-parallax-300.png' });

  const localNoParallax = await getHeroState(localPage, 'local-no-parallax');
  console.log('Local (no parallax, 300px):', JSON.stringify(localNoParallax, null, 2));

  await originalContext.close();
  await localContext.close();
});
