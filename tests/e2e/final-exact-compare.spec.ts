/**
 * 원본 vs 로컬 정밀 비교 테스트
 */

import { test, expect } from '@playwright/test';

test('원본과 로컬 정밀 비교', async ({ browser }) => {
  const TASK_ID = 'dl-1766470016383-atw40no';
  const ORIGINAL_URL = 'https://cryptix.framer.website/';

  const originalContext = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
  });
  const localContext = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
  });

  const originalPage = await originalContext.newPage();
  const localPage = await localContext.newPage();

  await Promise.all([
    originalPage.goto(ORIGINAL_URL, { waitUntil: 'networkidle', timeout: 60000 }),
    localPage.goto(
      `http://localhost:6260/api/downloader/preview?taskId=${TASK_ID}&file=index.html`,
      {
        waitUntil: 'networkidle',
        timeout: 30000,
      }
    ),
  ]);

  await Promise.all([originalPage.waitForTimeout(3000), localPage.waitForTimeout(3000)]);

  console.log('\n========================================');
  console.log('    원본 vs 로컬 정밀 비교 결과');
  console.log('========================================\n');

  // 1. 히어로 텍스트 비교
  const getHeroDetails = async (page: any) => {
    return page.evaluate(() => {
      const allElements = Array.from(document.querySelectorAll('*'));
      for (const el of allElements) {
        const text = el.textContent?.trim() || '';
        if (text.startsWith('Take Control') && text.length < 100) {
          const style = getComputedStyle(el);
          const rect = el.getBoundingClientRect();
          return {
            text: text,
            fontSize: style.fontSize,
            fontWeight: style.fontWeight,
            color: style.color,
            opacity: style.opacity,
            transform: style.transform,
            position: { top: Math.round(rect.top), left: Math.round(rect.left) },
            size: { width: Math.round(rect.width), height: Math.round(rect.height) },
          };
        }
      }
      return null;
    });
  };

  const [origHero, localHero] = await Promise.all([
    getHeroDetails(originalPage),
    getHeroDetails(localPage),
  ]);

  console.log('1. 히어로 텍스트 비교:');
  console.log('   원본:', JSON.stringify(origHero, null, 2).replace(/\n/g, '\n   '));
  console.log('   로컬:', JSON.stringify(localHero, null, 2).replace(/\n/g, '\n   '));

  const heroMatch =
    origHero &&
    localHero &&
    origHero.opacity === localHero.opacity &&
    origHero.transform === localHero.transform;
  console.log(`   ✓ opacity/transform 일치: ${heroMatch ? '✅ YES' : '❌ NO'}\n`);

  // 2. 버튼 비교
  const getButtonDetails = async (page: any) => {
    return page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('a, button'));
      for (const btn of buttons) {
        if (btn.textContent?.includes('Get started')) {
          const style = getComputedStyle(btn);
          const rect = btn.getBoundingClientRect();
          return {
            text: btn.textContent?.trim(),
            backgroundColor: style.backgroundColor,
            color: style.color,
            borderRadius: style.borderRadius,
            position: { top: Math.round(rect.top), left: Math.round(rect.left) },
          };
        }
      }
      return null;
    });
  };

  const [origBtn, localBtn] = await Promise.all([
    getButtonDetails(originalPage),
    getButtonDetails(localPage),
  ]);

  console.log('2. CTA 버튼 비교:');
  console.log('   원본:', JSON.stringify(origBtn));
  console.log('   로컬:', JSON.stringify(localBtn));
  const btnMatch = origBtn && localBtn && origBtn.backgroundColor === localBtn.backgroundColor;
  console.log(`   ✓ 스타일 일치: ${btnMatch ? '✅ YES' : '⚠️ 유사'}\n`);

  // 3. 네비게이션 비교
  const getNavDetails = async (page: any) => {
    return page.evaluate(() => {
      const nav = document.querySelector('nav') || document.querySelector('header');
      if (!nav) return null;
      const links = Array.from(nav.querySelectorAll('a'))
        .map((a) => a.textContent?.trim())
        .filter(Boolean);
      const style = getComputedStyle(nav);
      return {
        links: links.slice(0, 7),
        backgroundColor: style.backgroundColor,
        position: style.position,
      };
    });
  };

  const [origNav, localNav] = await Promise.all([
    getNavDetails(originalPage),
    getNavDetails(localPage),
  ]);

  console.log('3. 네비게이션 비교:');
  console.log('   원본 링크:', origNav?.links?.join(', '));
  console.log('   로컬 링크:', localNav?.links?.join(', '));
  const navMatch = JSON.stringify(origNav?.links) === JSON.stringify(localNav?.links);
  console.log(`   ✓ 메뉴 일치: ${navMatch ? '✅ YES' : '❌ NO'}\n`);

  // 4. 스크롤 동작 비교
  console.log('4. 스크롤 동작 비교:');
  const scrollPositions = [0, 200, 400];

  for (const scrollY of scrollPositions) {
    await Promise.all([
      originalPage.evaluate((y) => window.scrollTo(0, y), scrollY),
      localPage.evaluate((y) => window.scrollTo(0, y), scrollY),
    ]);
    await Promise.all([originalPage.waitForTimeout(300), localPage.waitForTimeout(300)]);

    const [origState, localState] = await Promise.all([
      getHeroDetails(originalPage),
      getHeroDetails(localPage),
    ]);

    const match =
      origState?.opacity === localState?.opacity && origState?.transform === localState?.transform;
    console.log(
      `   scrollY=${scrollY}: 원본(opacity=${origState?.opacity}, transform=${origState?.transform}) vs 로컬(opacity=${localState?.opacity}, transform=${localState?.transform}) ${match ? '✅' : '❌'}`
    );
  }

  // 5. 최종 스크린샷
  await originalPage.evaluate(() => window.scrollTo(0, 0));
  await localPage.evaluate(() => window.scrollTo(0, 0));
  await Promise.all([originalPage.waitForTimeout(500), localPage.waitForTimeout(500)]);

  await Promise.all([
    originalPage.screenshot({ path: 'temp-ing/final-orig.png', fullPage: false }),
    localPage.screenshot({ path: 'temp-ing/final-local.png', fullPage: false }),
  ]);

  console.log('\n========================================');
  console.log('  스크린샷 저장: temp-ing/final-orig.png, temp-ing/final-local.png');
  console.log('========================================\n');

  await originalContext.close();
  await localContext.close();
});
