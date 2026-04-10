/**
 * Dynamic Site Retest Script
 * 낮은 유사도를 보인 5개 사이트에 대해 향상된 비교 실행
 */

import { chromium, Page } from 'playwright';
import * as fs from 'fs';
import * as path from 'path';
import { PNG } from 'pngjs';

// 문제가 있는 5개 사이트
const PROBLEM_SITES = [
  { name: 'vrtxs_webflow_io', url: 'https://vrtxs.webflow.io/', prevSimilarity: 12 },
  { name: 'fitflow-template_framer_website', url: 'https://fitflow-template.framer.website/', prevSimilarity: 20 },
  { name: 'fizens_framer_ai', url: 'https://fizens.framer.ai/', prevSimilarity: 3 },
  { name: 'unusually_webflow_io', url: 'https://unusually.webflow.io/', prevSimilarity: 10 },
  { name: 'viral-sma_framer_website', url: 'https://viral-sma.framer.website/', prevSimilarity: 6 },
];

const TEST_SITES_DIR = path.join(process.cwd(), 'downloads', 'test-sites');
const RESULTS_DIR = path.join(process.cwd(), 'downloads', 'dynamic-retest');

interface RetestResult {
  site: string;
  url: string;
  prevSimilarity: number;
  newSimilarity: number;
  improvement: number;
  status: 'improved' | 'same' | 'degraded';
  details: {
    fontsLoaded: boolean;
    imagesLoaded: number;
    animationsHandled: boolean;
    lazyLoadTriggered: boolean;
  };
}

/**
 * 동적 콘텐츠 완전 로딩 대기
 */
async function waitForDynamicContent(page: Page): Promise<{
  fontsLoaded: boolean;
  imagesLoaded: number;
  animationsHandled: boolean;
  lazyLoadTriggered: boolean;
}> {
  const result = {
    fontsLoaded: false,
    imagesLoaded: 0,
    animationsHandled: false,
    lazyLoadTriggered: false,
  };

  console.log('  [Dynamic] Starting dynamic content wait...');

  // 1. 폰트 로드 대기
  try {
    await page.evaluate(() => document.fonts.ready);
    result.fontsLoaded = true;
    console.log('  [Dynamic] Fonts loaded ✓');
  } catch (e) {
    console.log('  [Dynamic] Font wait skipped');
  }

  // 2. Lazy-load 트리거를 위한 스크롤
  try {
    await page.evaluate(async () => {
      const totalHeight = document.body.scrollHeight;
      const viewportHeight = window.innerHeight;
      let currentPos = 0;

      while (currentPos < totalHeight) {
        window.scrollTo(0, currentPos);
        await new Promise(r => setTimeout(r, 150));
        currentPos += viewportHeight / 2;
      }
      window.scrollTo(0, 0);
      await new Promise(r => setTimeout(r, 500));
    });
    result.lazyLoadTriggered = true;
    console.log('  [Dynamic] Lazy-load scroll completed ✓');
  } catch (e) {
    console.log('  [Dynamic] Scroll failed');
  }

  // 3. 모든 이미지 로드 대기
  try {
    const loadedCount = await page.evaluate(async () => {
      const images = Array.from(document.images);
      await Promise.all(
        images.filter(img => !img.complete).map(img => new Promise<void>((resolve) => {
          img.onload = () => resolve();
          img.onerror = () => resolve();
          setTimeout(resolve, 5000);
        }))
      );
      return images.filter(img => img.complete && img.naturalHeight > 0).length;
    });
    result.imagesLoaded = loadedCount;
    console.log(`  [Dynamic] ${loadedCount} images loaded ✓`);
  } catch (e) {
    console.log('  [Dynamic] Image wait failed');
  }

  // 4. 애니메이션 비활성화
  try {
    await page.addStyleTag({
      content: `
        *, *::before, *::after {
          animation-duration: 0s !important;
          animation-delay: 0s !important;
          transition-duration: 0s !important;
          transition-delay: 0s !important;
        }
      `
    });
    result.animationsHandled = true;
    console.log('  [Dynamic] Animations disabled ✓');
  } catch (e) {
    console.log('  [Dynamic] Animation disable failed');
  }

  // 5. Framer/Webflow 특별 대기
  try {
    await page.evaluate(async () => {
      const framerElements = document.querySelectorAll('[data-framer-component-type], [data-framer-name]');
      const webflowElements = document.querySelectorAll('[data-wf-page], .w-webflow-badge');

      if (framerElements.length > 0 || webflowElements.length > 0) {
        await new Promise(r => setTimeout(r, 3000));
      }
    });
    console.log('  [Dynamic] Framework-specific wait completed ✓');
  } catch (e) {
    console.log('  [Dynamic] Framework wait failed');
  }

  // 6. 추가 안정화
  await page.waitForTimeout(2000);

  return result;
}

/**
 * 향상된 스크린샷 비교
 */
async function compareScreenshots(
  img1Buffer: Buffer,
  img2Buffer: Buffer
): Promise<{ similarity: number; diffCount: number; totalPixels: number }> {
  const img1 = PNG.sync.read(img1Buffer);
  const img2 = PNG.sync.read(img2Buffer);

  const width = Math.min(img1.width, img2.width);
  const height = Math.min(img1.height, img2.height);
  const totalPixels = width * height;

  let significantDiffCount = 0;
  const colorThreshold = 50;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx1 = (y * img1.width + x) * 4;
      const idx2 = (y * img2.width + x) * 4;

      const r1 = img1.data[idx1], g1 = img1.data[idx1 + 1], b1 = img1.data[idx1 + 2];
      const r2 = img2.data[idx2], g2 = img2.data[idx2 + 1], b2 = img2.data[idx2 + 2];

      // 휘도 기반 색상 차이
      const colorDiff = Math.abs(r1 - r2) * 0.299 + Math.abs(g1 - g2) * 0.587 + Math.abs(b1 - b2) * 0.114;

      if (colorDiff > colorThreshold) {
        // 안티앨리어싱 노이즈 확인
        let isNoise = false;
        if (colorDiff < colorThreshold * 2) {
          for (let dy = -2; dy <= 2 && !isNoise; dy++) {
            for (let dx = -2; dx <= 2 && !isNoise; dx++) {
              if (dx === 0 && dy === 0) continue;
              const nx = x + dx, ny = y + dy;
              if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
                const nIdx2 = (ny * img2.width + nx) * 4;
                const nDiff = (Math.abs(r1 - img2.data[nIdx2]) +
                               Math.abs(g1 - img2.data[nIdx2 + 1]) +
                               Math.abs(b1 - img2.data[nIdx2 + 2])) / 3;
                if (nDiff < colorThreshold) isNoise = true;
              }
            }
          }
        }
        if (!isNoise) significantDiffCount++;
      }
    }
  }

  const diffPercentage = (significantDiffCount / totalPixels) * 100;
  return {
    similarity: Math.max(0, 100 - diffPercentage),
    diffCount: significantDiffCount,
    totalPixels
  };
}

/**
 * 단일 사이트 재테스트
 */
async function retestSite(
  browser: ReturnType<typeof chromium.launch> extends Promise<infer T> ? T : never,
  site: typeof PROBLEM_SITES[0]
): Promise<RetestResult> {
  console.log(`\n━━━ Testing: ${site.name} ━━━`);
  console.log(`  URL: ${site.url}`);
  console.log(`  Previous Similarity: ${site.prevSimilarity}%`);

  const siteDir = path.join(TEST_SITES_DIR, site.name);
  const screenshotDir = path.join(RESULTS_DIR, site.name);

  if (!fs.existsSync(screenshotDir)) {
    fs.mkdirSync(screenshotDir, { recursive: true });
  }

  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    reducedMotion: 'reduce',
    colorScheme: 'light',
  });

  const page = await context.newPage();

  let details = {
    fontsLoaded: false,
    imagesLoaded: 0,
    animationsHandled: false,
    lazyLoadTriggered: false,
  };

  try {
    // 1. 원본 사이트 스크린샷
    console.log('\n  [1] Capturing original site...');
    await page.goto(site.url, { waitUntil: 'networkidle', timeout: 60000 });
    details = await waitForDynamicContent(page);

    await page.evaluate(() => window.scrollTo(0, 0));
    const originalScreenshot = await page.screenshot({
      type: 'png',
      animations: 'disabled',
    });
    fs.writeFileSync(path.join(screenshotDir, 'original.png'), originalScreenshot);
    console.log('  [1] Original captured ✓');

    // 2. 다운로드된 사이트 스크린샷
    console.log('\n  [2] Capturing downloaded site...');
    const localHtml = path.join(siteDir, 'index.html');

    if (!fs.existsSync(localHtml)) {
      throw new Error(`Local file not found: ${localHtml}`);
    }

    await page.goto(`file://${localHtml}`, { waitUntil: 'networkidle', timeout: 60000 });
    await waitForDynamicContent(page);

    await page.evaluate(() => window.scrollTo(0, 0));
    const downloadedScreenshot = await page.screenshot({
      type: 'png',
      animations: 'disabled',
    });
    fs.writeFileSync(path.join(screenshotDir, 'downloaded.png'), downloadedScreenshot);
    console.log('  [2] Downloaded captured ✓');

    // 3. 비교
    console.log('\n  [3] Comparing screenshots...');
    const result = await compareScreenshots(originalScreenshot, downloadedScreenshot);
    const newSimilarity = Math.round(result.similarity);
    const improvement = newSimilarity - site.prevSimilarity;

    console.log(`  [3] New Similarity: ${newSimilarity}%`);
    console.log(`  [3] Improvement: ${improvement > 0 ? '+' : ''}${improvement}%`);

    await context.close();

    return {
      site: site.name,
      url: site.url,
      prevSimilarity: site.prevSimilarity,
      newSimilarity,
      improvement,
      status: improvement > 10 ? 'improved' : improvement > -5 ? 'same' : 'degraded',
      details,
    };
  } catch (error) {
    console.error(`  Error: ${error}`);
    await context.close();

    return {
      site: site.name,
      url: site.url,
      prevSimilarity: site.prevSimilarity,
      newSimilarity: 0,
      improvement: -site.prevSimilarity,
      status: 'degraded',
      details,
    };
  }
}

/**
 * 메인 실행
 */
async function main() {
  console.log('╔══════════════════════════════════════════════════════════════════╗');
  console.log('║         DYNAMIC SITE ENHANCED COMPARISON RETEST                  ║');
  console.log('╚══════════════════════════════════════════════════════════════════╝');
  console.log(`\nTesting ${PROBLEM_SITES.length} sites with enhanced dynamic content handling...\n`);

  if (!fs.existsSync(RESULTS_DIR)) {
    fs.mkdirSync(RESULTS_DIR, { recursive: true });
  }

  const browser = await chromium.launch({
    headless: true,
    args: ['--disable-gpu', '--disable-dev-shm-usage'],
  });

  const results: RetestResult[] = [];

  for (const site of PROBLEM_SITES) {
    const result = await retestSite(browser, site);
    results.push(result);
  }

  await browser.close();

  // 결과 요약
  console.log('\n\n╔══════════════════════════════════════════════════════════════════╗');
  console.log('║                        RETEST RESULTS                            ║');
  console.log('╚══════════════════════════════════════════════════════════════════╝\n');

  console.log('┌─────────────────────────────────────┬────────┬────────┬────────┬──────────┐');
  console.log('│ Site                                │  Prev  │  New   │ Change │  Status  │');
  console.log('├─────────────────────────────────────┼────────┼────────┼────────┼──────────┤');

  for (const r of results) {
    const siteName = r.site.padEnd(35).slice(0, 35);
    const prev = `${r.prevSimilarity}%`.padStart(6);
    const now = `${r.newSimilarity}%`.padStart(6);
    const change = `${r.improvement > 0 ? '+' : ''}${r.improvement}%`.padStart(6);
    const status = r.status === 'improved' ? '✅ UP' : r.status === 'same' ? '➖ SAME' : '❌ DOWN';
    console.log(`│ ${siteName} │ ${prev} │ ${now} │ ${change} │ ${status.padEnd(8)} │`);
  }

  console.log('└─────────────────────────────────────┴────────┴────────┴────────┴──────────┘');

  // 전체 통계
  const avgPrev = PROBLEM_SITES.reduce((s, p) => s + p.prevSimilarity, 0) / PROBLEM_SITES.length;
  const avgNew = results.reduce((s, r) => s + r.newSimilarity, 0) / results.length;
  const improved = results.filter(r => r.status === 'improved').length;

  console.log(`\n📊 Summary:`);
  console.log(`   Average Similarity: ${avgPrev.toFixed(1)}% → ${avgNew.toFixed(1)}%`);
  console.log(`   Improved: ${improved}/${results.length} sites`);
  console.log(`   Overall Improvement: ${avgNew - avgPrev > 0 ? '+' : ''}${(avgNew - avgPrev).toFixed(1)}%`);

  // 결과 저장
  const reportPath = path.join(RESULTS_DIR, 'retest-report.json');
  fs.writeFileSync(reportPath, JSON.stringify({
    timestamp: new Date().toISOString(),
    results,
    summary: {
      avgPrevSimilarity: avgPrev,
      avgNewSimilarity: avgNew,
      improvedCount: improved,
      totalSites: results.length,
    }
  }, null, 2));

  console.log(`\n📁 Report saved: ${reportPath}`);
}

main().catch(console.error);
