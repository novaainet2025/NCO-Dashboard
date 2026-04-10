/**
 * data-framer-appear-id 확인 테스트
 */

import { test, expect } from '@playwright/test';

test('히어로 텍스트 data-framer-appear-id 확인', async ({ browser }) => {
  const TASK_ID = 'dl-1766470016383-atw40no';
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();

  // CSS 적용 전 순간 캡처
  page.on('console', (msg) => console.log('[CONSOLE]', msg.text().substring(0, 100)));

  await page.goto(
    `http://localhost:6260/api/downloader/preview?taskId=${TASK_ID}&file=index.html`,
    {
      waitUntil: 'domcontentloaded',
      timeout: 30000,
    }
  );

  // 즉시 체크 (networkidle 전)
  const earlyState = await page.evaluate(() => {
    // 모든 data-framer-appear-id 요소 확인
    const appearElements = document.querySelectorAll('[data-framer-appear-id]');
    const result: any[] = [];

    appearElements.forEach((el, i) => {
      if (i < 10) {
        // 처음 10개만
        const style = getComputedStyle(el);
        result.push({
          tagName: el.tagName,
          appearId: el.getAttribute('data-framer-appear-id'),
          text: el.textContent?.substring(0, 30),
          opacity: style.opacity,
          visibility: style.visibility,
        });
      }
    });

    // Take Control 텍스트 찾기
    const allElements = Array.from(document.querySelectorAll('*'));
    let heroInfo = null;
    for (const el of allElements) {
      const text = el.textContent?.trim() || '';
      if (text.startsWith('Take Control') && text.length < 100) {
        const style = getComputedStyle(el);
        heroInfo = {
          tagName: el.tagName,
          hasAppearId: el.hasAttribute('data-framer-appear-id'),
          appearId: el.getAttribute('data-framer-appear-id'),
          opacity: style.opacity,
          visibility: style.visibility,
          inlineOpacity: (el as HTMLElement).style.opacity,
        };
        break;
      }
    }

    return {
      totalAppearElements: appearElements.length,
      samples: result,
      hero: heroInfo,
    };
  });

  console.log('\n=== DOM 로드 직후 상태 ===');
  console.log('Total appear elements:', earlyState.totalAppearElements);
  console.log('Hero:', JSON.stringify(earlyState.hero, null, 2));
  console.log('Sample elements:', JSON.stringify(earlyState.samples, null, 2));

  // networkidle 대기
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);

  // 완전 로드 후 체크
  const afterLoadState = await page.evaluate(() => {
    const allElements = Array.from(document.querySelectorAll('*'));
    let heroInfo = null;
    for (const el of allElements) {
      const text = el.textContent?.trim() || '';
      if (text.startsWith('Take Control') && text.length < 100) {
        const style = getComputedStyle(el);
        heroInfo = {
          tagName: el.tagName,
          hasAppearId: el.hasAttribute('data-framer-appear-id'),
          opacity: style.opacity,
          visibility: style.visibility,
        };
        break;
      }
    }
    return { hero: heroInfo };
  });

  console.log('\n=== 완전 로드 후 상태 ===');
  console.log('Hero:', JSON.stringify(afterLoadState.hero, null, 2));

  // nco-framer-initial-state CSS 확인
  const cssCheck = await page.evaluate(() => {
    const initialStateStyle = document.getElementById('nco-framer-initial-state');
    const forceVisibleStyle = document.getElementById('nco-force-visible');

    return {
      hasInitialState: !!initialStateStyle,
      hasForceVisible: !!forceVisibleStyle,
      initialStateContent: initialStateStyle?.textContent?.substring(0, 200) || 'none',
    };
  });

  console.log('\n=== CSS 스타일 확인 ===');
  console.log(JSON.stringify(cssCheck, null, 2));

  // 스크린샷
  await page.screenshot({ path: 'temp-ing/appear-id-check.png' });

  await context.close();
});
