import { test, expect } from '@playwright/test';

test('미리보기 이미지 로드 확인', async ({ page }) => {
  // 콘솔 로그 수집
  const consoleMessages: { type: string; text: string }[] = [];
  const failedRequests: string[] = [];

  page.on('console', (msg) => {
    consoleMessages.push({ type: msg.type(), text: msg.text() });
  });

  // 네트워크 요청 실패 추적
  page.on('requestfailed', (request) => {
    failedRequests.push(`${request.url()} - ${request.failure()?.errorText}`);
  });

  // 미리보기 URL 직접 접근
  const previewUrl =
    'http://localhost:6260/api/downloader/preview?taskId=dl-1766909961852-nuxng00&file=index.html';
  console.log('Accessing preview URL:', previewUrl);

  await page.goto(previewUrl, { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(3000);

  // 스크린샷 1: 초기 로드
  await page.screenshot({ path: 'temp-ing/preview-1-initial.png', fullPage: false });
  console.log('\n=== Step 1: Initial Preview Load ===');

  // 페이지 제목 확인
  const title = await page.title();
  console.log('Page title:', title);

  // 이미지 요소 확인
  const allImages = await page.locator('img').all();
  console.log('Total img elements:', allImages.length);

  // 로드된 이미지 vs 깨진 이미지 확인
  const imageStats = await page.evaluate(() => {
    const images = document.querySelectorAll('img');
    let loaded = 0;
    let broken = 0;
    let pending = 0;
    const brokenSrcs: string[] = [];
    const loadedSrcs: string[] = [];

    images.forEach((img: HTMLImageElement) => {
      if (img.complete) {
        if (img.naturalWidth > 0) {
          loaded++;
          if (loadedSrcs.length < 5) loadedSrcs.push(img.src.slice(0, 80));
        } else {
          broken++;
          if (brokenSrcs.length < 10) brokenSrcs.push(img.src.slice(0, 80));
        }
      } else {
        pending++;
      }
    });

    return { total: images.length, loaded, broken, pending, brokenSrcs, loadedSrcs };
  });

  console.log('Image stats:', JSON.stringify(imageStats, null, 2));

  // 스크롤해서 더 많은 콘텐츠 로드
  await page.evaluate(() => window.scrollTo(0, 500));
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'temp-ing/preview-2-scrolled.png', fullPage: false });

  // 네트워크 요청 실패 확인
  console.log('\n=== Failed Network Requests ===');
  console.log('Failed requests:', failedRequests.length);
  if (failedRequests.length > 0) {
    console.log('Sample failed:', failedRequests.slice(0, 5).join('\n'));
  }

  // 외부 URL 요청 확인
  const externalUrls = await page.evaluate(() => {
    const images = document.querySelectorAll('img');
    const external: string[] = [];
    images.forEach((img: HTMLImageElement) => {
      if (img.src.includes('framerusercontent') || img.src.includes('website-files')) {
        external.push(img.src.slice(0, 80));
      }
    });
    return external;
  });
  console.log('\n=== External URLs in img src ===');
  console.log('Count:', externalUrls.length);
  if (externalUrls.length > 0) {
    console.log('Samples:', externalUrls.slice(0, 5));
  }

  // 로컬 이미지 경로 확인
  const localImages = await page.evaluate(() => {
    const images = document.querySelectorAll('img');
    const local: string[] = [];
    images.forEach((img: HTMLImageElement) => {
      if (img.src.includes('/images/') || img.src.includes('./images/')) {
        local.push(img.src.slice(0, 80));
      }
    });
    return local;
  });
  console.log('\n=== Local image paths ===');
  console.log('Count:', localImages.length);
  if (localImages.length > 0) {
    console.log('Samples:', localImages.slice(0, 5));
  }

  // 최종 스크린샷
  await page.screenshot({ path: 'temp-ing/preview-3-final.png', fullPage: true });

  // 결과 요약
  console.log('\n=== SUMMARY ===');
  console.log('1. Total images:', imageStats.total);
  console.log('2. Loaded images:', imageStats.loaded);
  console.log('3. Broken images:', imageStats.broken);
  console.log('4. Pending images:', imageStats.pending);
  console.log('5. External URLs:', externalUrls.length);
  console.log('6. Local images:', localImages.length);
  console.log('7. Failed requests:', failedRequests.length);

  // 콘솔 에러 확인
  const errors = consoleMessages.filter((m) => m.type === 'error');
  console.log('8. Console errors:', errors.length);
  if (errors.length > 0 && errors.length <= 5) {
    console.log(
      'Error samples:',
      errors.slice(0, 3).map((e) => e.text.slice(0, 100))
    );
  }
});
