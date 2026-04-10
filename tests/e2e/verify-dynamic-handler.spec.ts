/**
 * 동적 핸들러 검증 테스트
 */
import { test, expect } from '@playwright/test';

test('동적 핸들러 주입 및 이미지 로딩 확인', async ({ page }) => {
  const TASK_ID = 'dl-1766470016383-atw40no';

  // 콘솔 로그 캡처
  const ncoLogs: string[] = [];
  page.on('console', (msg) => {
    if (msg.text().includes('[NCO]')) {
      ncoLogs.push(msg.text());
    }
  });

  await page.goto(`http://localhost:6260/api/downloader/preview/${TASK_ID}/index.html`, {
    waitUntil: 'networkidle',
    timeout: 30000,
  });

  await page.waitForTimeout(3000);

  // 1. 동적 핸들러 스크립트 존재 확인
  const dynamicHandler = await page.evaluate(() => {
    const script = document.querySelector('script#nco-dynamic-handler');
    return {
      exists: script !== null,
      content: script?.textContent?.substring(0, 200) || null,
    };
  });
  console.log('Dynamic handler:', dynamicHandler);

  // 2. 이미지 로딩 상태
  const imageState = await page.evaluate(() => {
    const images = document.querySelectorAll('img');
    const results = Array.from(images).map((img) => ({
      src: img.src.substring(0, 100),
      loaded: img.complete && img.naturalWidth > 0,
      isLocal: img.src.includes('/api/downloader/preview/'),
    }));
    return {
      total: images.length,
      loaded: results.filter((r) => r.loaded).length,
      localImages: results.filter((r) => r.isLocal).length,
      remoteImages: results.filter((r) => !r.isLocal).length,
      samples: results.slice(0, 5),
    };
  });
  console.log('Image state:', JSON.stringify(imageState, null, 2));

  // 3. Editor iframe 존재 확인
  const editorIframe = await page.evaluate(() => {
    const iframe = document.querySelector('iframe#__framer-editorbar');
    const framerIframes = document.querySelectorAll('iframe[src*="framer.com"]');
    return {
      editorBarExists: iframe !== null,
      framerIframeCount: framerIframes.length,
    };
  });
  console.log('Editor iframe:', editorIframe);

  // 4. framerusercontent URL 잔존 여부
  const framerUrls = await page.evaluate(() => {
    const html = document.documentElement.outerHTML;
    const matches = html.match(/framerusercontent\.com/g) || [];
    return matches.length;
  });
  console.log('Remaining framerusercontent URLs:', framerUrls);

  // 5. NCO 로그 출력
  console.log('\n[NCO Console Logs]');
  ncoLogs.forEach((log) => console.log('  ', log));

  // 스크린샷
  await page.screenshot({ path: 'temp-ing/verify-dynamic.png', fullPage: false });

  // 검증
  expect(imageState.loaded).toBeGreaterThan(0);
  expect(editorIframe.editorBarExists).toBe(false);
});
