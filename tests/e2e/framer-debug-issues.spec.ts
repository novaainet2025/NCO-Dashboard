/**
 * Framer 로컬 미리보기 문제 진단
 * - 스크롤 문제
 * - 그라데이션 문제
 * - 이미지 문제
 */

import { test, expect } from '@playwright/test';

test('로컬 미리보기 문제 진단', async ({ browser }) => {
  const TASK_ID = 'dl-1766470016383-atw40no';
  const ORIGINAL_URL = 'https://cryptix.framer.website/';
  const VIEWPORT = { width: 1280, height: 720 };

  const context = await browser.newContext({ viewport: VIEWPORT });
  const page = await context.newPage();

  // 콘솔 에러 수집
  const errors: string[] = [];
  const warnings: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
    if (msg.type() === 'warning') warnings.push(msg.text());
  });

  // 네트워크 실패 수집
  const failedRequests: string[] = [];
  page.on('requestfailed', (request) => {
    failedRequests.push(`${request.url()} - ${request.failure()?.errorText}`);
  });

  try {
    // 로컬 미리보기 로드
    await page.goto(`http://localhost:6260/api/downloader/preview/${TASK_ID}/index.html`, {
      waitUntil: 'networkidle',
      timeout: 30000,
    });

    await page.waitForTimeout(2000);

    // 1. 스크롤 테스트
    console.log('\n=== 스크롤 테스트 ===');
    const initialScrollY = await page.evaluate(() => window.scrollY);
    console.log('Initial scrollY:', initialScrollY);

    // body overflow 확인
    const bodyOverflow = await page.evaluate(() => {
      const body = document.body;
      const html = document.documentElement;
      return {
        bodyOverflow: getComputedStyle(body).overflow,
        bodyOverflowY: getComputedStyle(body).overflowY,
        htmlOverflow: getComputedStyle(html).overflow,
        htmlOverflowY: getComputedStyle(html).overflowY,
        bodyHeight: body.scrollHeight,
        windowHeight: window.innerHeight,
      };
    });
    console.log('Overflow styles:', bodyOverflow);

    // 스크롤 시도
    await page.evaluate(() => window.scrollTo(0, 500));
    await page.waitForTimeout(500);
    const afterScrollY = await page.evaluate(() => window.scrollY);
    console.log('After scroll attempt, scrollY:', afterScrollY);
    console.log('Scroll works:', afterScrollY > 0);

    // 2. 그라데이션 배경 확인
    console.log('\n=== 그라데이션 테스트 ===');
    const backgrounds = await page.evaluate(() => {
      const elements = document.querySelectorAll('*');
      const gradients: string[] = [];
      elements.forEach((el) => {
        const bg = getComputedStyle(el).background;
        const bgImage = getComputedStyle(el).backgroundImage;
        if (bg.includes('gradient') || bgImage.includes('gradient')) {
          gradients.push(`${el.tagName}.${el.className}: ${bgImage.substring(0, 100)}`);
        }
      });
      return gradients.slice(0, 10);
    });
    console.log('Gradients found:', backgrounds.length);
    backgrounds.forEach((g) => console.log('  -', g));

    // 3. 이미지 로드 확인
    console.log('\n=== 이미지 로드 테스트 ===');
    const imageStatus = await page.evaluate(() => {
      const images = document.querySelectorAll('img');
      return Array.from(images).map((img) => ({
        src: img.src.substring(0, 80),
        loaded: img.complete && img.naturalWidth > 0,
        width: img.naturalWidth,
        height: img.naturalHeight,
      }));
    });
    console.log('Total images:', imageStatus.length);
    const loadedImages = imageStatus.filter((i) => i.loaded).length;
    const failedImages = imageStatus.filter((i) => !i.loaded);
    console.log('Loaded images:', loadedImages);
    console.log('Failed images:', failedImages.length);
    failedImages.slice(0, 5).forEach((img) => console.log('  Failed:', img.src));

    // 4. CSS 파일 로드 확인
    console.log('\n=== CSS 로드 테스트 ===');
    const cssLinks = await page.evaluate(() => {
      const links = document.querySelectorAll('link[rel="stylesheet"]');
      return Array.from(links).map((link) => (link as HTMLLinkElement).href);
    });
    console.log('CSS files:', cssLinks.length);

    // 5. 스크린샷 (초기 상태)
    await page.screenshot({ path: 'temp-ing/debug-local-initial.png', fullPage: false });

    // 스크롤 강제 시도 (wheel 이벤트)
    await page.mouse.wheel(0, 500);
    await page.waitForTimeout(1000);

    const finalScrollY = await page.evaluate(() => window.scrollY);
    console.log('\n=== 최종 스크롤 상태 ===');
    console.log('Final scrollY after wheel:', finalScrollY);

    await page.screenshot({ path: 'temp-ing/debug-local-scrolled.png', fullPage: false });

    // 에러 출력
    console.log('\n=== 콘솔 에러 ===');
    errors.forEach((e) => console.log('ERROR:', e));

    console.log('\n=== 실패한 요청 ===');
    failedRequests.forEach((r) => console.log('FAILED:', r));
  } finally {
    await context.close();
  }
});

test('원본 사이트 동작 확인', async ({ browser }) => {
  const ORIGINAL_URL = 'https://cryptix.framer.website/';
  const VIEWPORT = { width: 1280, height: 720 };

  const context = await browser.newContext({ viewport: VIEWPORT });
  const page = await context.newPage();

  await page.goto(ORIGINAL_URL, { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(2000);

  // 스크롤 테스트
  const initialScrollY = await page.evaluate(() => window.scrollY);
  console.log('Original - Initial scrollY:', initialScrollY);

  await page.evaluate(() => window.scrollTo(0, 500));
  await page.waitForTimeout(500);

  const afterScrollY = await page.evaluate(() => window.scrollY);
  console.log('Original - After scroll, scrollY:', afterScrollY);

  // body overflow
  const bodyOverflow = await page.evaluate(() => ({
    bodyOverflow: getComputedStyle(document.body).overflow,
    htmlOverflow: getComputedStyle(document.documentElement).overflow,
    bodyHeight: document.body.scrollHeight,
  }));
  console.log('Original - Overflow:', bodyOverflow);

  await page.screenshot({ path: 'temp-ing/debug-original-initial.png', fullPage: false });

  await page.evaluate(() => window.scrollTo(0, 800));
  await page.waitForTimeout(1000);

  await page.screenshot({ path: 'temp-ing/debug-original-scrolled.png', fullPage: false });

  await context.close();
});
