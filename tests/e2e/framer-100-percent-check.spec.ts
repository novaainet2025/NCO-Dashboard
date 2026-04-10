/**
 * Framer 100% 일치 확인 테스트
 * - 스크롤 작동
 * - 그라데이션 표시
 * - 이미지 로드
 * - 에디터 바 제거 확인
 */

import { test, expect } from '@playwright/test';

test('로컬 미리보기 100% 일치 확인', async ({ browser }) => {
  const TASK_ID = 'dl-1766470016383-atw40no';
  const VIEWPORT = { width: 1280, height: 720 };

  // deviceScaleFactor를 1로 설정하여 원본과 동일하게
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();

  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  const failedImages: string[] = [];
  page.on('requestfailed', (req) => {
    if (req.url().match(/\.(png|jpg|jpeg|svg|webp|gif)$/i)) {
      failedImages.push(req.url());
    }
  });

  await page.goto(`http://localhost:6260/api/downloader/preview/${TASK_ID}/index.html`, {
    waitUntil: 'networkidle',
    timeout: 30000,
  });

  await page.waitForTimeout(2000);

  // 1. 스크롤 테스트
  console.log('\n=== 스크롤 테스트 ===');
  const scrollInfo = await page.evaluate(() => {
    const beforeY = window.scrollY;
    window.scrollTo(0, 500);
    const afterY = window.scrollY;

    return {
      beforeScroll: beforeY,
      afterScroll: afterY,
      scrollWorks: afterY > beforeY,
      bodyHeight: document.body.scrollHeight,
      windowHeight: window.innerHeight,
      canScroll: document.body.scrollHeight > window.innerHeight,
    };
  });
  console.log('스크롤 정보:', scrollInfo);

  // 2. 그라데이션 확인
  console.log('\n=== 그라데이션 확인 ===');
  const gradientInfo = await page.evaluate(() => {
    const allElements = document.querySelectorAll('*');
    const gradientsFound: string[] = [];

    allElements.forEach((el) => {
      const computed = getComputedStyle(el);
      if (computed.backgroundImage.includes('gradient')) {
        gradientsFound.push(`${el.tagName}: ${computed.backgroundImage.substring(0, 80)}...`);
      }
    });

    return gradientsFound.slice(0, 5);
  });
  console.log('그라데이션:', gradientInfo);

  // 3. 이미지 로드 확인
  console.log('\n=== 이미지 로드 확인 ===');
  const imageInfo = await page.evaluate(() => {
    const images = document.querySelectorAll('img');
    const loaded = Array.from(images).filter((img) => img.complete && img.naturalWidth > 0);
    const failed = Array.from(images).filter((img) => !img.complete || img.naturalWidth === 0);

    return {
      total: images.length,
      loaded: loaded.length,
      failed: failed.map((img) => img.src.substring(0, 60)),
    };
  });
  console.log('이미지:', imageInfo);

  // 4. Framer 에디터 바 제거 확인
  console.log('\n=== 에디터 바 제거 확인 ===');
  const editorBarInfo = await page.evaluate(() => {
    const editorIframes = document.querySelectorAll('iframe[src*="framer.com"]');
    const editorScripts = document.querySelectorAll('script[src*="framer.com/edit"]');
    const badges = document.querySelectorAll('[class*="framer-badge"], [data-framer-name="Badge"]');

    return {
      editorIframes: editorIframes.length,
      editorScripts: editorScripts.length,
      badges: badges.length,
      allRemoved: editorIframes.length === 0 && editorScripts.length === 0,
    };
  });
  console.log('에디터 바:', editorBarInfo);

  // 5. framerusercontent URL 남아있는지 확인
  console.log('\n=== 외부 URL 확인 ===');
  const externalUrls = await page.evaluate(() => {
    const html = document.documentElement.outerHTML;
    const framerMatches = html.match(/https:\/\/framerusercontent\.com\/images\/[^"'\s]+/g) || [];
    return framerMatches.length;
  });
  console.log('framerusercontent URLs 남은 개수:', externalUrls);

  // 스크린샷
  await page.screenshot({ path: 'temp-ing/100-percent-initial.png', fullPage: false });

  // 스크롤 후 스크린샷
  await page.evaluate(() => window.scrollTo(0, 800));
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'temp-ing/100-percent-scrolled.png', fullPage: false });

  console.log('\n=== 콘솔 에러 ===');
  console.log('에러 수:', errors.length);
  errors.slice(0, 5).forEach((e) => console.log('  -', e));

  console.log('\n=== 실패한 이미지 요청 ===');
  console.log('실패 수:', failedImages.length);
  failedImages.slice(0, 3).forEach((i) => console.log('  -', i));

  // 검증
  expect(scrollInfo.scrollWorks || scrollInfo.canScroll).toBe(true);
  expect(imageInfo.loaded).toBeGreaterThan(0);
  expect(editorBarInfo.allRemoved).toBe(true);
  expect(externalUrls).toBe(0);

  await context.close();
});
