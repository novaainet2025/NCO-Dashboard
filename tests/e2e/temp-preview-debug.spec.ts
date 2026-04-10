import { test, expect } from '@playwright/test';

test('미리보기 이미지 경로 디버그', async ({ page }) => {
  // 네트워크 요청 추적
  const imageRequests: { url: string; status: number }[] = [];

  page.on('response', (response) => {
    const url = response.url();
    if (
      url.includes('/images/') ||
      url.includes('.png') ||
      url.includes('.svg') ||
      url.includes('.jpg')
    ) {
      imageRequests.push({ url, status: response.status() });
    }
  });

  // JavaScript 콘솔 로그 추적
  page.on('console', (msg) => {
    if (msg.text().includes('[NCO]') || msg.text().includes('Intercepted')) {
      console.log('JS Console:', msg.text());
    }
  });

  // 미리보기 접속
  await page.goto(
    'http://localhost:6260/api/downloader/preview?taskId=dl-1766909961852-nuxng00&file=index.html',
    {
      waitUntil: 'networkidle',
      timeout: 30000,
    }
  );

  await page.waitForTimeout(3000);

  // 페이지의 첫 번째 img 태그의 src 확인
  const firstImgSrc = await page.evaluate(() => {
    const img = document.querySelector('img');
    return img ? img.src : 'no image found';
  });
  console.log('First img src in browser:', firstImgSrc);

  // HTML 소스에서 첫 번째 img src 확인 (서버에서 받은 원본)
  const htmlContent = await page.content();
  const srcMatch = htmlContent.match(/<img[^>]*src="([^"]+)"/);
  console.log('First img src in HTML source:', srcMatch ? srcMatch[1] : 'not found');

  // 이미지 요청 결과
  console.log('\n=== Image Network Requests ===');
  console.log('Total image requests:', imageRequests.length);

  const successRequests = imageRequests.filter((r) => r.status === 200);
  const failedRequests = imageRequests.filter((r) => r.status !== 200);

  console.log('Successful:', successRequests.length);
  console.log('Failed:', failedRequests.length);

  if (failedRequests.length > 0) {
    console.log('\nFailed image requests (first 10):');
    failedRequests.slice(0, 10).forEach((r) => {
      console.log(`  [${r.status}] ${r.url.slice(0, 100)}`);
    });
  }

  // 스크린샷
  await page.screenshot({ path: 'temp-ing/preview-debug-1.png', fullPage: false });

  // 로드된 vs 깨진 이미지 확인
  const imageStats = await page.evaluate(() => {
    const images = document.querySelectorAll('img');
    let loaded = 0;
    let broken = 0;
    const brokenDetails: { src: string; naturalWidth: number }[] = [];

    images.forEach((img: HTMLImageElement) => {
      if (img.complete && img.naturalWidth > 0) {
        loaded++;
      } else {
        broken++;
        if (brokenDetails.length < 5) {
          brokenDetails.push({ src: img.src.slice(0, 100), naturalWidth: img.naturalWidth });
        }
      }
    });

    return { total: images.length, loaded, broken, brokenDetails };
  });

  console.log('\n=== Image Load Status ===');
  console.log('Total:', imageStats.total);
  console.log('Loaded:', imageStats.loaded);
  console.log('Broken:', imageStats.broken);

  if (imageStats.brokenDetails.length > 0) {
    console.log('\nBroken image details:');
    imageStats.brokenDetails.forEach((d) => {
      console.log(`  src: ${d.src}`);
    });
  }
});
