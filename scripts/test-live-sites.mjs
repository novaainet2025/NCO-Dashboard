/**
 * NCO Live Sites Visual Test
 * 원본 사이트에서 직접 테스트
 */

import { chromium } from 'playwright';
import fs from 'fs/promises';

const TEST_SITES = [
  { name: 'cryptix', url: 'https://cryptix.framer.website', type: 'Framer' },
  { name: 'wallettemplate', url: 'https://wallettemplate.framer.website', type: 'Framer' },
  { name: 'fitflow', url: 'https://fitflow-template.framer.website', type: 'Framer' },
  { name: 'fizens', url: 'https://fizens.framer.website', type: 'Framer' },
  { name: 'viral-sma', url: 'https://viral-sma.framer.website', type: 'Framer' },
  { name: 'unusually', url: 'https://unusually.webflow.io', type: 'Webflow' },
];

const SCREENSHOT_DIR = '/mnt/d/NCO-Dashboard/temp-ing';

const results = [];

async function testSite(browser, site) {
  console.log(`\n${'═'.repeat(60)}`);
  console.log(`Testing: ${site.name} (${site.type})`);
  console.log(`URL: ${site.url}`);
  console.log('═'.repeat(60));

  const result = {
    name: site.name,
    type: site.type,
    url: site.url,
    success: false,
    screenshots: [],
    checks: {}
  };

  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
  });
  const page = await context.newPage();

  try {
    // 페이지 로드
    console.log('\n[1] Loading page...');
    const startTime = Date.now();
    await page.goto(site.url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    const loadTime = Date.now() - startTime;
    console.log(`    Load time: ${loadTime}ms`);
    result.checks.loadTime = loadTime;

    // 1초 후 스크린샷
    await page.waitForTimeout(1000);
    const shot1 = `${SCREENSHOT_DIR}/live-${site.name}-1-1s.png`;
    await page.screenshot({ path: shot1, fullPage: false });
    result.screenshots.push(shot1);
    console.log(`    Screenshot (1s): ${shot1}`);

    // 이미지 체크
    const images1s = await page.evaluate(() => {
      const imgs = document.querySelectorAll('img');
      let loaded = 0, broken = 0;
      imgs.forEach(img => {
        if (img.complete && img.naturalWidth > 0) loaded++;
        else if (img.complete && img.naturalWidth === 0) broken++;
      });
      return { total: imgs.length, loaded, broken };
    });
    console.log(`    Images (1s): ${images1s.loaded}/${images1s.total} loaded, ${images1s.broken} broken`);
    result.checks.images1s = images1s;

    // 5초 후 체크
    console.log('\n[2] Waiting 5 seconds for animations...');
    await page.waitForTimeout(4000);

    const shot2 = `${SCREENSHOT_DIR}/live-${site.name}-2-5s.png`;
    await page.screenshot({ path: shot2, fullPage: false });
    result.screenshots.push(shot2);
    console.log(`    Screenshot (5s): ${shot2}`);

    // 이미지 체크
    const images5s = await page.evaluate(() => {
      const imgs = document.querySelectorAll('img');
      let loaded = 0, broken = 0;
      imgs.forEach(img => {
        if (img.complete && img.naturalWidth > 0) loaded++;
        else if (img.complete && img.naturalWidth === 0) broken++;
      });
      return { total: imgs.length, loaded, broken };
    });
    console.log(`    Images (5s): ${images5s.loaded}/${images5s.total} loaded, ${images5s.broken} broken`);
    result.checks.images5s = images5s;

    // appear 요소 체크 (Framer)
    if (site.type === 'Framer') {
      const appear = await page.evaluate(() => {
        const els = document.querySelectorAll('[data-framer-appear-id]');
        let visible = 0;
        els.forEach(el => {
          if (parseFloat(getComputedStyle(el).opacity) > 0.5) visible++;
        });
        return { total: els.length, visible };
      });
      console.log(`    Appear elements: ${appear.visible}/${appear.total} visible`);
      result.checks.appear = appear;
    }

    // 스크롤 테스트 - 끝까지 스크롤
    console.log('\n[3] Full scroll test (scrolling to bottom)...');
    const docHeight = await page.evaluate(() => document.documentElement.scrollHeight);
    const viewHeight = await page.evaluate(() => window.innerHeight);
    console.log(`    Document height: ${docHeight}px, Viewport: ${viewHeight}px`);

    // 점진적으로 끝까지 스크롤
    let currentY = 0;
    const scrollStep = viewHeight;
    while (currentY < docHeight - viewHeight) {
      currentY += scrollStep;
      await page.evaluate((y) => window.scrollTo(0, y), currentY);
      await page.waitForTimeout(300);
    }

    // 맨 아래로 스크롤
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(500);
    const scrollY = await page.evaluate(() => window.scrollY);
    console.log(`    Scroll position: ${scrollY}px / ${docHeight - viewHeight}px (${scrollY > 0 ? '✅ Working' : '❌ Blocked'})`);
    result.checks.scroll = { working: scrollY > 0, position: scrollY };

    // 스크롤 후 스크린샷 (하단)
    const shot3 = `${SCREENSHOT_DIR}/live-${site.name}-3-bottom.png`;
    await page.screenshot({ path: shot3, fullPage: false });
    result.screenshots.push(shot3);
    console.log(`    Screenshot (bottom): ${shot3}`);

    // 하단 이미지 체크
    const imagesBottom = await page.evaluate(() => {
      const imgs = document.querySelectorAll('img');
      let loaded = 0, broken = 0;
      imgs.forEach(img => {
        if (img.complete && img.naturalWidth > 0) loaded++;
        else if (img.complete && img.naturalWidth === 0) broken++;
      });
      return { total: imgs.length, loaded, broken };
    });
    console.log(`    Images (bottom): ${imagesBottom.loaded}/${imagesBottom.total} loaded, ${imagesBottom.broken} broken`);
    result.checks.imagesBottom = imagesBottom;

    // 애니메이션 체크 (CSS animations/transitions)
    const animations = await page.evaluate(() => {
      let animatedElements = 0;
      document.querySelectorAll('*').forEach(el => {
        const style = getComputedStyle(el);
        if (style.animation !== 'none' || style.transition !== 'all 0s ease 0s') {
          animatedElements++;
        }
      });
      return { animatedElements };
    });
    console.log(`    Animated elements: ${animations.animatedElements}`);
    result.checks.animations = animations;

    // Preloader 체크
    const preloader = await page.evaluate(() => {
      const pl = document.querySelector('[data-framer-name="Preloader"]');
      if (!pl) return { exists: false };
      const style = getComputedStyle(pl);
      return {
        exists: true,
        hidden: style.opacity === '0' || style.visibility === 'hidden' || style.display === 'none'
      };
    });
    if (preloader.exists) {
      console.log(`    Preloader: ${preloader.hidden ? '✅ Hidden' : '❌ Still visible'}`);
    }
    result.checks.preloader = preloader;

    // 결과 판정
    result.success = images5s.broken === 0 && imagesBottom.broken === 0 && scrollY > 0;
    console.log(`\n    Result: ${result.success ? '✅ PASS' : '❌ ISSUES DETECTED'}`);

  } catch (error) {
    console.error(`    ❌ Error: ${error.message}`);
    result.error = error.message;
  } finally {
    await context.close();
  }

  return result;
}

async function main() {
  console.log('╔════════════════════════════════════════════════════════════╗');
  console.log('║         NCO Live Sites Visual Test                         ║');
  console.log('╚════════════════════════════════════════════════════════════╝');
  console.log(`\nTimestamp: ${new Date().toISOString()}`);
  console.log(`Testing ${TEST_SITES.length} sites...\n`);

  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox']
  });

  for (const site of TEST_SITES) {
    const result = await testSite(browser, site);
    results.push(result);
  }

  await browser.close();

  // 최종 요약
  console.log('\n' + '═'.repeat(60));
  console.log('                    FINAL SUMMARY');
  console.log('═'.repeat(60));

  let passCount = 0;
  for (const r of results) {
    const status = r.success ? '✅ PASS' : (r.error ? '❌ ERROR' : '⚠️ ISSUES');
    if (r.success) passCount++;
    console.log(`\n${r.name} (${r.type}):`);
    console.log(`  Status: ${status}`);
    if (r.checks.images5s) {
      console.log(`  Images: ${r.checks.images5s.loaded}/${r.checks.images5s.total} loaded`);
    }
    if (r.checks.appear) {
      console.log(`  Appear: ${r.checks.appear.visible}/${r.checks.appear.total} visible`);
    }
    if (r.checks.scroll) {
      console.log(`  Scroll: ${r.checks.scroll.working ? 'Working' : 'Blocked'}`);
    }
    if (r.error) {
      console.log(`  Error: ${r.error}`);
    }
  }

  console.log('\n' + '═'.repeat(60));
  console.log(`OVERALL: ${passCount}/${results.length} sites passed`);
  console.log('═'.repeat(60));

  // JSON 저장
  const reportPath = `${SCREENSHOT_DIR}/live-sites-report.json`;
  await fs.writeFile(reportPath, JSON.stringify(results, null, 2));
  console.log(`\nReport saved: ${reportPath}`);
  console.log(`Screenshots: ${SCREENSHOT_DIR}/live-*.png`);
}

main().catch(console.error);
