/**
 * Framer Runtime v3 간단 테스트
 */

import { test } from '@playwright/test';

test('로컬 미리보기 스크린샷 캡처', async ({ page }) => {
  // 미리보기 URL (Web Downloader 페이지에서 미리보기 열기)
  await page.goto('http://localhost:6260/web-downloader', {
    waitUntil: 'networkidle',
  });

  // 페이지 로드 확인
  await page.waitForTimeout(2000);

  // 스크린샷
  await page.screenshot({
    path: 'temp-ing/v3-webdownloader-page.png',
    fullPage: false,
  });

  console.log('Web Downloader page captured');
});

test('원본 Framer 사이트 스크린샷', async ({ page }) => {
  await page.goto('https://cryptix.framer.website/', {
    waitUntil: 'networkidle',
    timeout: 30000,
  });

  await page.waitForTimeout(2000);

  await page.screenshot({
    path: 'temp-ing/v3-original-cryptix.png',
    fullPage: false,
  });

  console.log('Original Framer site captured');
});
