/**
 * 런타임 디버깅 테스트 - JS 동적 로딩 확인
 */
import { test, expect } from '@playwright/test';

test('로컬 미리보기 런타임 상태 확인', async ({ page }) => {
  const TASK_ID = 'dl-1766470016383-atw40no';

  // 콘솔 로그 캡처
  const logs: string[] = [];
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
    else logs.push(`[${msg.type()}] ${msg.text()}`);
  });

  // 네트워크 요청 모니터링
  const requests: string[] = [];
  page.on('request', (req) => {
    if (req.url().includes('framerusercontent')) {
      requests.push(`[REQ] ${req.url()}`);
    }
  });

  await page.goto(`http://localhost:6260/api/downloader/preview/${TASK_ID}/index.html`, {
    waitUntil: 'domcontentloaded',
    timeout: 30000,
  });

  await page.waitForTimeout(1000);

  // 1. 초기 상태 확인
  const initialState = await page.evaluate(() => {
    const html = document.documentElement.outerHTML;
    return {
      hasFramerusercontentInHTML: html.includes('framerusercontent.com'),
      hasEditorIframe: document.querySelector('iframe[id="__framer-editorbar"]') !== null,
      hasAnyFramerIframe: document.querySelector('iframe[src*="framer.com"]') !== null,
      imgCount: document.querySelectorAll('img').length,
      loadedImages: Array.from(document.querySelectorAll('img')).filter(
        (i) => i.complete && i.naturalWidth > 0
      ).length,
      failedImgSrcs: Array.from(document.querySelectorAll('img'))
        .filter((i) => !i.complete || i.naturalWidth === 0)
        .map((i) => i.src.substring(0, 80)),
    };
  });

  console.log('\n=== 초기 상태 (DOM 로드 직후) ===');
  console.log(initialState);

  // 2. networkidle 대기
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);

  // 3. 최종 상태 확인
  const finalState = await page.evaluate(() => {
    const html = document.documentElement.outerHTML;
    const allIframes = document.querySelectorAll('iframe');

    // 이미지 상태
    const images = document.querySelectorAll('img');
    const loadedImgs = Array.from(images).filter((i) => i.complete && i.naturalWidth > 0);
    const failedImgs = Array.from(images).filter((i) => !i.complete || i.naturalWidth === 0);

    // 스크롤 상태
    const bodyHeight = document.body.scrollHeight;
    const windowHeight = window.innerHeight;
    const canScroll = bodyHeight > windowHeight;

    // overflow 스타일
    const bodyOverflow = getComputedStyle(document.body).overflow;
    const htmlOverflow = getComputedStyle(document.documentElement).overflow;

    return {
      framerUrlsInHTML: (html.match(/framerusercontent\.com/g) || []).length,
      iframeCount: allIframes.length,
      iframeSrcs: Array.from(allIframes).map((i) => i.src.substring(0, 100)),
      totalImages: images.length,
      loadedImages: loadedImgs.length,
      failedImages: failedImgs.length,
      failedImgSrcs: failedImgs.map((i) => i.src.substring(0, 80)),
      bodyHeight,
      windowHeight,
      canScroll,
      bodyOverflow,
      htmlOverflow,
    };
  });

  console.log('\n=== 최종 상태 (networkidle 후) ===');
  console.log(JSON.stringify(finalState, null, 2));

  console.log('\n=== 네트워크 요청 (framerusercontent) ===');
  requests.forEach((r) => console.log(r));

  console.log('\n=== 콘솔 에러 ===');
  errors.forEach((e) => console.log(e));

  // 스크린샷
  await page.screenshot({ path: 'temp-ing/debug-runtime.png', fullPage: false });

  // 스크롤 테스트
  await page.evaluate(() => window.scrollTo(0, 500));
  await page.waitForTimeout(500);
  const scrollY = await page.evaluate(() => window.scrollY);
  console.log('\n=== 스크롤 테스트 ===');
  console.log('scrollY after scrollTo(0, 500):', scrollY);

  expect(finalState.framerUrlsInHTML).toBe(0);
});
