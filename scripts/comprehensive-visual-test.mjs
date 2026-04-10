/**
 * NCO Comprehensive Visual Test
 * Playwright + Chrome DevTools Protocol을 사용한 종합 검증
 */

import { chromium } from 'playwright';
import fs from 'fs/promises';

const TEST_SITES = [
  { name: 'viral-sma (Framer)', url: 'http://localhost:9903', type: 'Framer' },
  { name: 'vrtxs (Webflow)', url: 'http://localhost:9904', type: 'Webflow' },
];

const SCREENSHOT_DIR = '/mnt/d/NCO-Dashboard/temp-ing';

// 결과 저장
const results = {
  timestamp: new Date().toISOString(),
  sites: [],
  summary: {}
};

async function measurePerformance(page) {
  return await page.evaluate(() => {
    const perf = performance.getEntriesByType('navigation')[0];
    const paint = performance.getEntriesByType('paint');

    return {
      domContentLoaded: Math.round(perf?.domContentLoadedEventEnd - perf?.startTime) || 0,
      loadComplete: Math.round(perf?.loadEventEnd - perf?.startTime) || 0,
      firstPaint: Math.round(paint.find(p => p.name === 'first-paint')?.startTime) || 0,
      firstContentfulPaint: Math.round(paint.find(p => p.name === 'first-contentful-paint')?.startTime) || 0,
    };
  });
}

async function checkImages(page) {
  return await page.evaluate(() => {
    const images = document.querySelectorAll('img');
    const result = {
      total: images.length,
      loaded: 0,
      broken: 0,
      pending: 0,
      brokenSrcs: [],
      externalSrcs: []
    };

    images.forEach(img => {
      if (img.complete && img.naturalWidth > 0) {
        result.loaded++;
      } else if (img.complete && img.naturalWidth === 0) {
        result.broken++;
        result.brokenSrcs.push({
          src: img.src?.slice(0, 100),
          srcset: img.srcset?.slice(0, 100),
          alt: img.alt
        });
      } else {
        result.pending++;
      }

      // 외부 URL 체크
      if (img.src?.includes('framerusercontent.com') || img.src?.includes('website-files.com')) {
        result.externalSrcs.push(img.src.slice(0, 80));
      }
    });

    return result;
  });
}

async function checkAppearElements(page) {
  return await page.evaluate(() => {
    const elements = document.querySelectorAll('[data-framer-appear-id]');
    let visible = 0;
    let hidden = 0;
    const hiddenIds = [];

    elements.forEach(el => {
      const opacity = parseFloat(getComputedStyle(el).opacity);
      if (opacity > 0.5) {
        visible++;
      } else {
        hidden++;
        hiddenIds.push(el.getAttribute('data-framer-appear-id'));
      }
    });

    return { total: elements.length, visible, hidden, hiddenIds: hiddenIds.slice(0, 5) };
  });
}

async function checkScroll(page) {
  const before = await page.evaluate(() => window.scrollY);
  await page.evaluate(() => window.scrollTo(0, 500));
  await page.waitForTimeout(300);
  const after = await page.evaluate(() => window.scrollY);
  await page.evaluate(() => window.scrollTo(0, 0));

  return {
    scrollable: after > 0,
    scrollPosition: after,
    documentHeight: await page.evaluate(() => document.documentElement.scrollHeight),
    viewportHeight: await page.evaluate(() => window.innerHeight)
  };
}

async function checkLayout(page) {
  return await page.evaluate(() => {
    const checks = {};

    // HTML/Body overflow
    checks.htmlOverflow = getComputedStyle(document.documentElement).overflow;
    checks.bodyOverflow = getComputedStyle(document.body).overflow;

    // Lenis 클래스 체크
    checks.lenisClasses = {
      htmlLenis: document.documentElement.classList.contains('lenis'),
      htmlLenisStopped: document.documentElement.classList.contains('lenis-stopped'),
      bodyLenis: document.body.classList.contains('lenis'),
      bodyLenisStopped: document.body.classList.contains('lenis-stopped')
    };

    // Preloader 체크
    const preloader = document.querySelector('[data-framer-name="Preloader"]');
    if (preloader) {
      const style = getComputedStyle(preloader);
      checks.preloader = {
        exists: true,
        opacity: style.opacity,
        visibility: style.visibility,
        display: style.display,
        hidden: style.opacity === '0' || style.visibility === 'hidden' || style.display === 'none'
      };
    } else {
      checks.preloader = { exists: false };
    }

    // NCO 폴리필 체크
    checks.ncoPolyfills = {
      v8Style: !!document.querySelector('[data-nco-polyfill="image-fix-v8"]'),
      v8Script: !!document.querySelector('[data-nco-polyfill="image-fix-js-v8"]'),
      interceptor: !!document.querySelector('[data-nco-polyfill="image-interceptor"]')
    };

    return checks;
  });
}

async function checkConsoleErrors(page) {
  const errors = [];
  page.on('console', msg => {
    if (msg.type() === 'error') {
      errors.push(msg.text());
    }
  });
  await page.waitForTimeout(1000);
  return errors;
}

async function testSite(browser, site) {
  console.log(`\n${'='.repeat(70)}`);
  console.log(`Testing: ${site.name}`);
  console.log(`URL: ${site.url}`);
  console.log(`Type: ${site.type}`);
  console.log('='.repeat(70));

  const siteResult = {
    name: site.name,
    type: site.type,
    url: site.url,
    tests: {},
    screenshots: [],
    success: true
  };

  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
  });
  const page = await context.newPage();

  // 콘솔 에러 수집
  const consoleErrors = [];
  page.on('console', msg => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });

  try {
    // ===== 1. 초기 로드 =====
    console.log('\n[1] Initial Load Test');
    const loadStart = Date.now();
    await page.goto(site.url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    const loadTime = Date.now() - loadStart;
    console.log(`    Load time: ${loadTime}ms`);

    // 1초 후 체크
    await page.waitForTimeout(1000);

    const shot1 = `${SCREENSHOT_DIR}/comprehensive-${site.type.toLowerCase()}-1-1s.png`;
    await page.screenshot({ path: shot1, fullPage: false });
    siteResult.screenshots.push(shot1);
    console.log(`    Screenshot: ${shot1}`);

    const images1s = await checkImages(page);
    console.log(`    Images (1s): ${images1s.loaded}/${images1s.total} loaded, ${images1s.broken} broken`);
    siteResult.tests.images1s = images1s;

    // ===== 2. 3초 후 체크 =====
    console.log('\n[2] After 3 seconds');
    await page.waitForTimeout(2000);

    const shot2 = `${SCREENSHOT_DIR}/comprehensive-${site.type.toLowerCase()}-2-3s.png`;
    await page.screenshot({ path: shot2, fullPage: false });
    siteResult.screenshots.push(shot2);

    const images3s = await checkImages(page);
    const appear3s = await checkAppearElements(page);
    console.log(`    Images (3s): ${images3s.loaded}/${images3s.total} loaded, ${images3s.broken} broken`);
    console.log(`    Appear (3s): ${appear3s.visible}/${appear3s.total} visible`);
    siteResult.tests.images3s = images3s;
    siteResult.tests.appear3s = appear3s;

    // ===== 3. 6초 후 최종 체크 =====
    console.log('\n[3] After 6 seconds (Final)');
    await page.waitForTimeout(3000);

    const shot3 = `${SCREENSHOT_DIR}/comprehensive-${site.type.toLowerCase()}-3-6s.png`;
    await page.screenshot({ path: shot3, fullPage: false });
    siteResult.screenshots.push(shot3);

    const images6s = await checkImages(page);
    const appear6s = await checkAppearElements(page);
    const layout = await checkLayout(page);
    const scroll = await checkScroll(page);
    const performance = await measurePerformance(page);

    console.log(`    Images (6s): ${images6s.loaded}/${images6s.total} loaded, ${images6s.broken} broken`);
    console.log(`    Appear (6s): ${appear6s.visible}/${appear6s.total} visible`);
    console.log(`    Scroll: ${scroll.scrollable ? '✅ Working' : '❌ Blocked'}`);

    siteResult.tests.images6s = images6s;
    siteResult.tests.appear6s = appear6s;
    siteResult.tests.layout = layout;
    siteResult.tests.scroll = scroll;
    siteResult.tests.performance = performance;
    siteResult.tests.consoleErrors = consoleErrors;

    // ===== 4. 상세 레이아웃 체크 =====
    console.log('\n[4] Layout & Polyfill Check');
    console.log(`    NCO v8 Style: ${layout.ncoPolyfills.v8Style ? '✅' : '❌'}`);
    console.log(`    NCO v8 Script: ${layout.ncoPolyfills.v8Script ? '✅' : '❌'}`);
    console.log(`    Lenis stopped: ${layout.lenisClasses.htmlLenisStopped ? '❌ Still stopped' : '✅ Removed'}`);
    if (layout.preloader.exists) {
      console.log(`    Preloader: ${layout.preloader.hidden ? '✅ Hidden' : '❌ Visible'}`);
    }

    // ===== 5. 스크롤 후 스크린샷 =====
    console.log('\n[5] Scroll Test');
    await page.evaluate(() => window.scrollTo(0, 800));
    await page.waitForTimeout(500);

    const shot4 = `${SCREENSHOT_DIR}/comprehensive-${site.type.toLowerCase()}-4-scrolled.png`;
    await page.screenshot({ path: shot4, fullPage: false });
    siteResult.screenshots.push(shot4);
    console.log(`    Screenshot: ${shot4}`);

    // ===== 6. 내비게이션 테스트 =====
    console.log('\n[6] Navigation Test');
    const navLink = await page.locator('a[href*="about"], a[href*="contact"], a[href*="blog"]').first();
    if (await navLink.count() > 0) {
      const linkText = await navLink.textContent();
      console.log(`    Clicking: "${linkText?.trim()}"`);
      await navLink.click();
      await page.waitForTimeout(3000);

      const shot5 = `${SCREENSHOT_DIR}/comprehensive-${site.type.toLowerCase()}-5-nav.png`;
      await page.screenshot({ path: shot5, fullPage: false });
      siteResult.screenshots.push(shot5);

      const imagesNav = await checkImages(page);
      console.log(`    Images after nav: ${imagesNav.loaded}/${imagesNav.total} loaded`);
      siteResult.tests.imagesNav = imagesNav;
    } else {
      console.log('    No navigation links found');
    }

    // ===== 결과 판정 =====
    siteResult.success = images6s.broken === 0 && scroll.scrollable;

    // 외부 URL 경고
    if (images6s.externalSrcs.length > 0) {
      console.log(`\n    ⚠️  External URLs still present: ${images6s.externalSrcs.length}`);
    }

    // 콘솔 에러
    if (consoleErrors.length > 0) {
      console.log(`\n    ⚠️  Console errors: ${consoleErrors.length}`);
      consoleErrors.slice(0, 3).forEach(e => console.log(`       - ${e.slice(0, 80)}`));
    }

  } catch (error) {
    console.error(`    ❌ Error: ${error.message}`);
    siteResult.success = false;
    siteResult.error = error.message;
  } finally {
    await context.close();
  }

  return siteResult;
}

async function main() {
  console.log('╔══════════════════════════════════════════════════════════════════════╗');
  console.log('║     NCO Comprehensive Visual Test - Playwright + DevTools           ║');
  console.log('╚══════════════════════════════════════════════════════════════════════╝');
  console.log(`\nTimestamp: ${new Date().toISOString()}`);

  const browser = await chromium.launch({
    headless: true,
    args: ['--disable-web-security', '--allow-file-access-from-files']
  });

  for (const site of TEST_SITES) {
    const siteResult = await testSite(browser, site);
    results.sites.push(siteResult);
  }

  await browser.close();

  // ===== 최종 요약 =====
  console.log('\n' + '═'.repeat(70));
  console.log('                        FINAL SUMMARY');
  console.log('═'.repeat(70));

  let allSuccess = true;
  for (const site of results.sites) {
    console.log(`\n${site.name}:`);
    console.log(`  Status: ${site.success ? '✅ PASS' : '❌ FAIL'}`);

    if (site.tests.images6s) {
      console.log(`  Images: ${site.tests.images6s.loaded}/${site.tests.images6s.total} loaded, ${site.tests.images6s.broken} broken`);
    }
    if (site.tests.appear6s) {
      console.log(`  Appear: ${site.tests.appear6s.visible}/${site.tests.appear6s.total} visible`);
    }
    if (site.tests.scroll) {
      console.log(`  Scroll: ${site.tests.scroll.scrollable ? 'Working' : 'Blocked'}`);
    }
    if (site.tests.layout?.ncoPolyfills) {
      console.log(`  NCO v8: ${site.tests.layout.ncoPolyfills.v8Style && site.tests.layout.ncoPolyfills.v8Script ? 'Installed' : 'Missing'}`);
    }

    if (!site.success) allSuccess = false;
  }

  results.summary = {
    totalSites: results.sites.length,
    passed: results.sites.filter(s => s.success).length,
    failed: results.sites.filter(s => !s.success).length,
    allSuccess
  };

  console.log('\n' + '═'.repeat(70));
  console.log(`OVERALL: ${allSuccess ? '✅ ALL TESTS PASSED' : '❌ SOME TESTS FAILED'}`);
  console.log(`Passed: ${results.summary.passed}/${results.summary.totalSites}`);
  console.log('═'.repeat(70));

  // JSON 결과 저장
  const reportPath = `${SCREENSHOT_DIR}/comprehensive-test-report.json`;
  await fs.writeFile(reportPath, JSON.stringify(results, null, 2));
  console.log(`\nReport saved: ${reportPath}`);
  console.log(`Screenshots: ${SCREENSHOT_DIR}/comprehensive-*.png`);
}

main().catch(console.error);
