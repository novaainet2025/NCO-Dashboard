/**
 * 스크립트 주입 디버그 테스트
 */

import { test, expect } from '@playwright/test';

test('스크립트 주입 확인', async ({ browser }) => {
  const TASK_ID = 'dl-1766470016383-atw40no';
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();

  // Query parameter format instead of path format
  await page.goto(
    `http://localhost:6260/api/downloader/preview?taskId=${TASK_ID}&file=index.html`,
    {
      waitUntil: 'networkidle',
      timeout: 30000,
    }
  );

  await page.waitForTimeout(2000);

  // 주입된 스크립트 확인
  const scripts = await page.evaluate(() => {
    const scriptElements = document.querySelectorAll('script[id]');
    return Array.from(scriptElements).map((s) => ({
      id: s.id,
      hasContent: (s.textContent?.length || 0) > 100,
    }));
  });

  console.log('\n=== 주입된 스크립트 ===');
  console.log(scripts);

  // 특정 스크립트 확인
  const specificScripts = await page.evaluate(() => {
    return {
      runtimeV3: !!document.getElementById('framer-appear-runtime-v3'),
      scrollParallax: !!document.getElementById('framer-scroll-parallax'),
      animationFix: !!document.getElementById('framer-animation-fix'),
      navInterceptor: !!document.getElementById('nco-nav-interceptor'),
      initialState: !!document.getElementById('nco-framer-initial-state'),
      forceVisible: !!document.getElementById('nco-force-visible'),
    };
  });

  console.log('\n=== 스크립트 존재 여부 ===');
  console.log(specificScripts);

  // HTML 구조 확인 (head와 body 끝부분)
  const htmlStructure = await page.evaluate(() => {
    const head = document.head;
    const body = document.body;

    return {
      headScripts: head.querySelectorAll('script').length,
      bodyScripts: body.querySelectorAll('script').length,
      lastHeadChild: head.lastElementChild?.tagName,
      lastBodyChild: body.lastElementChild?.tagName,
    };
  });

  console.log('\n=== HTML 구조 ===');
  console.log(htmlStructure);

  await context.close();
});
