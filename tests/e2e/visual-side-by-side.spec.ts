import { test, expect } from '@playwright/test';
import * as fs from 'fs';

const DASHBOARD_URL = 'http://localhost:6260';

async function startServer(taskId: string): Promise<number> {
  const res = await fetch(`${DASHBOARD_URL}/api/downloader/local-server-start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ taskId }),
  });
  const data = await res.json();
  return data.port;
}

async function stopServer(taskId: string): Promise<void> {
  await fetch(`${DASHBOARD_URL}/api/downloader/local-server-stop`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ taskId }),
  });
}

test('pearl.framer.website 원본 vs 로컬 시각적 비교', async ({ page }) => {
  const site = {
    url: 'https://pearl.framer.website',
    taskId: 'dl-1766737443047-d677s1q',
  };

  let port: number | null = null;

  try {
    // 1. 원본 사이트 스크린샷
    console.log('\n=== 원본 사이트 캡처 중... ===\n');
    await page.goto(site.url, { waitUntil: 'load', timeout: 60000 });
    await page.waitForTimeout(5000); // 완전 로드 대기

    // 원본 정보 수집
    const originalInfo = await page.evaluate(() => {
      return {
        title: document.title,
        scrollHeight: document.documentElement.scrollHeight,
        clientHeight: document.documentElement.clientHeight,
        bodyClass: document.body.className,
        htmlClass: document.documentElement.className,
        bodyStyle: document.body.getAttribute('style'),
        htmlStyle: document.documentElement.getAttribute('style'),
        images: document.querySelectorAll('img').length,
        links: document.querySelectorAll('a').length,
        styleSheets: document.styleSheets.length,
      };
    });
    console.log('원본 사이트 정보:', JSON.stringify(originalInfo, null, 2));

    await page.screenshot({
      path: 'temp-ing/side-by-side-original.png',
      fullPage: false,
    });
    console.log('원본 스크린샷 저장: temp-ing/side-by-side-original.png');

    // 2. 로컬 서버 시작
    port = await startServer(site.taskId);
    console.log(`\n=== 로컬 서버 시작됨 (port: ${port}) ===\n`);
    await page.waitForTimeout(3000);

    // 3. 로컬 사이트 스크린샷
    console.log('\n=== 로컬 미리보기 캡처 중... ===\n');
    await page.goto(`http://localhost:${port}`, { waitUntil: 'load', timeout: 30000 });
    await page.waitForTimeout(5000);

    // 로컬 정보 수집
    const localInfo = await page.evaluate(() => {
      return {
        title: document.title,
        scrollHeight: document.documentElement.scrollHeight,
        clientHeight: document.documentElement.clientHeight,
        bodyClass: document.body.className,
        htmlClass: document.documentElement.className,
        bodyStyle: document.body.getAttribute('style'),
        htmlStyle: document.documentElement.getAttribute('style'),
        images: document.querySelectorAll('img').length,
        links: document.querySelectorAll('a').length,
        styleSheets: document.styleSheets.length,
      };
    });
    console.log('로컬 미리보기 정보:', JSON.stringify(localInfo, null, 2));

    await page.screenshot({
      path: 'temp-ing/side-by-side-local.png',
      fullPage: false,
    });
    console.log('로컬 스크린샷 저장: temp-ing/side-by-side-local.png');

    // 4. 차이점 분석
    console.log('\n=== 차이점 분석 ===\n');

    const differences: string[] = [];

    if (originalInfo.title !== localInfo.title) {
      differences.push(`타이틀 다름: "${originalInfo.title}" vs "${localInfo.title}"`);
    }
    if (originalInfo.scrollHeight !== localInfo.scrollHeight) {
      differences.push(
        `스크롤 높이 다름: ${originalInfo.scrollHeight}px vs ${localInfo.scrollHeight}px`
      );
    }
    if (originalInfo.images !== localInfo.images) {
      differences.push(`이미지 수 다름: ${originalInfo.images} vs ${localInfo.images}`);
    }
    if (originalInfo.links !== localInfo.links) {
      differences.push(`링크 수 다름: ${originalInfo.links} vs ${localInfo.links}`);
    }
    if (originalInfo.styleSheets !== localInfo.styleSheets) {
      differences.push(
        `스타일시트 수 다름: ${originalInfo.styleSheets} vs ${localInfo.styleSheets}`
      );
    }
    if (originalInfo.bodyClass !== localInfo.bodyClass) {
      differences.push(`body class 다름: "${originalInfo.bodyClass}" vs "${localInfo.bodyClass}"`);
    }

    if (differences.length > 0) {
      console.log('발견된 차이점:');
      differences.forEach((d, i) => console.log(`  ${i + 1}. ${d}`));
    } else {
      console.log('차이점 없음');
    }

    // 5. 결과 JSON 저장
    const result = {
      original: originalInfo,
      local: localInfo,
      differences,
      screenshots: {
        original: 'temp-ing/side-by-side-original.png',
        local: 'temp-ing/side-by-side-local.png',
      },
    };

    fs.writeFileSync('temp-ing/side-by-side-comparison.json', JSON.stringify(result, null, 2));
    console.log('\n결과 저장: temp-ing/side-by-side-comparison.json');
  } finally {
    if (port) {
      await stopServer(site.taskId);
      console.log('\n로컬 서버 중지됨');
    }
  }
});
