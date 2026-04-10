import { test, expect, Page } from '@playwright/test';

const DASHBOARD_URL = 'http://localhost:6260';

interface DiffReport {
  site: string;
  taskId: string;
  categories: {
    images: { broken: number; total: number; details: string[] };
    css: { missing: number; loaded: number; details: string[] };
    navigation: { broken: number; total: number; details: string[] };
    scroll: { working: boolean; maxScroll: number; details: string[] };
    fonts: { loaded: number; failed: number; details: string[] };
    jsErrors: string[];
    animations: { count: number; working: boolean };
  };
  overallScore: number;
}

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

async function analyzeImages(page: Page): Promise<DiffReport['categories']['images']> {
  const images = await page.locator('img').all();
  const details: string[] = [];
  let broken = 0;

  for (const img of images) {
    try {
      const src = await img.getAttribute('src');
      const naturalWidth = await img.evaluate((el: HTMLImageElement) => el.naturalWidth);
      if (naturalWidth === 0) {
        broken++;
        details.push(`Broken: ${src?.substring(0, 50) || 'unknown'}`);
      }
    } catch (e) {
      // Skip
    }
  }

  return { broken, total: images.length, details };
}

async function analyzeCSS(page: Page): Promise<DiffReport['categories']['css']> {
  const details: string[] = [];

  const cssInfo = await page.evaluate(() => {
    const sheets = Array.from(document.styleSheets);
    let loaded = 0;
    let missing = 0;
    const issues: string[] = [];

    sheets.forEach((sheet) => {
      try {
        if (sheet.cssRules && sheet.cssRules.length > 0) {
          loaded++;
        } else {
          missing++;
          issues.push(`Empty/blocked: ${sheet.href || 'inline'}`);
        }
      } catch (e) {
        // CORS blocked - check if local
        if (sheet.href && !sheet.href.includes('localhost')) {
          missing++;
          issues.push(`CORS blocked: ${sheet.href}`);
        } else {
          loaded++;
        }
      }
    });

    return { loaded, missing, issues };
  });

  return {
    loaded: cssInfo.loaded,
    missing: cssInfo.missing,
    details: cssInfo.issues,
  };
}

async function analyzeNavigation(page: Page): Promise<DiffReport['categories']['navigation']> {
  const details: string[] = [];
  const links = await page.locator('a[href]').all();
  let broken = 0;

  for (const link of links.slice(0, 20)) {
    try {
      const href = await link.getAttribute('href');
      if (
        !href ||
        href.startsWith('#') ||
        href.startsWith('javascript:') ||
        href.startsWith('mailto:')
      ) {
        continue;
      }

      // 외부 링크는 스킵
      if (href.startsWith('http') && !href.includes('localhost')) {
        continue;
      }

      const isVisible = await link.isVisible();
      if (!isVisible) {
        broken++;
        details.push(`Hidden link: ${href}`);
      }
    } catch (e) {
      // Skip
    }
  }

  return { broken, total: links.length, details };
}

async function analyzeScroll(page: Page): Promise<DiffReport['categories']['scroll']> {
  const details: string[] = [];

  // 스크롤 전 위치
  const beforeY = await page.evaluate(() => window.scrollY);

  // 스크롤 시도
  await page.evaluate(() => window.scrollTo(0, 1000));
  await page.waitForTimeout(500);

  const afterY = await page.evaluate(() => window.scrollY);
  const scrollHeight = await page.evaluate(() => document.documentElement.scrollHeight);
  const clientHeight = await page.evaluate(() => document.documentElement.clientHeight);

  const working = afterY > beforeY;

  if (!working) {
    details.push(`Scroll blocked: before=${beforeY}, after=${afterY}`);

    // overflow 체크
    const overflow = await page.evaluate(() => {
      const html = window.getComputedStyle(document.documentElement);
      const body = window.getComputedStyle(document.body);
      return {
        htmlOverflow: html.overflow,
        bodyOverflow: body.overflow,
        htmlOverflowY: html.overflowY,
        bodyOverflowY: body.overflowY,
      };
    });
    details.push(
      `Overflow: html=${overflow.htmlOverflow}/${overflow.htmlOverflowY}, body=${overflow.bodyOverflow}/${overflow.bodyOverflowY}`
    );
  }

  return {
    working,
    maxScroll: scrollHeight - clientHeight,
    details,
  };
}

async function analyzeFonts(page: Page): Promise<DiffReport['categories']['fonts']> {
  const fontInfo = await page.evaluate(async () => {
    await document.fonts.ready;
    const fonts = Array.from(document.fonts);
    const loaded = fonts.filter((f) => f.status === 'loaded').length;
    const failed = fonts.filter((f) => f.status === 'error').length;
    const details = fonts.filter((f) => f.status === 'error').map((f) => `Failed: ${f.family}`);
    return { loaded, failed, details };
  });

  return fontInfo;
}

async function collectJSErrors(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (error) => {
    errors.push(error.message);
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(`Console error: ${msg.text()}`);
    }
  });
  return errors;
}

async function analyzeAnimations(page: Page): Promise<DiffReport['categories']['animations']> {
  const count = await page.evaluate(() => document.getAnimations().length);
  return { count, working: count > 0 };
}

async function generateReport(page: Page, site: string, taskId: string): Promise<DiffReport> {
  const jsErrors = await collectJSErrors(page);

  const [images, css, navigation, scroll, fonts, animations] = await Promise.all([
    analyzeImages(page),
    analyzeCSS(page),
    analyzeNavigation(page),
    analyzeScroll(page),
    analyzeFonts(page),
    analyzeAnimations(page),
  ]);

  // 점수 계산 (100점 만점)
  let score = 100;
  if (images.broken > 0) score -= Math.min(20, images.broken * 2);
  if (css.missing > 0) score -= Math.min(20, css.missing * 5);
  if (navigation.broken > 0) score -= Math.min(15, navigation.broken * 3);
  if (!scroll.working) score -= 25;
  if (fonts.failed > 0) score -= Math.min(10, fonts.failed * 2);
  if (jsErrors.length > 0) score -= Math.min(10, jsErrors.length * 2);

  return {
    site,
    taskId,
    categories: {
      images,
      css,
      navigation,
      scroll,
      fonts,
      jsErrors,
      animations,
    },
    overallScore: Math.max(0, score),
  };
}

test.describe('다운로드 품질 종합 분석', () => {
  const sites = [
    { url: 'https://pearl.framer.website', taskId: 'dl-1766737443047-d677s1q' },
    { url: 'https://cryptix.framer.website', taskId: 'dl-1766729129210-5d0ofy5' },
  ];

  for (const site of sites) {
    test(`${site.url} 품질 분석`, async ({ page }) => {
      let port: number | null = null;

      try {
        // 로컬 서버 시작
        port = await startServer(site.taskId);
        console.log(`\n=== ${site.url} 분석 시작 (port: ${port}) ===\n`);
        await page.waitForTimeout(3000);

        // 로컬 페이지 로드
        await page.goto(`http://localhost:${port}`, { waitUntil: 'load', timeout: 30000 });
        await page.waitForTimeout(3000);

        // 스크린샷
        await page.screenshot({ path: `temp-ing/quality-${site.taskId}.png` });

        // 분석 실행
        const report = await generateReport(page, site.url, site.taskId);

        // 결과 출력
        console.log('\n========================================');
        console.log(`품질 리포트: ${site.url}`);
        console.log('========================================');
        console.log(`전체 점수: ${report.overallScore}/100`);
        console.log('\n--- 이미지 ---');
        console.log(
          `  깨진 이미지: ${report.categories.images.broken}/${report.categories.images.total}`
        );
        report.categories.images.details.forEach((d) => console.log(`  - ${d}`));

        console.log('\n--- CSS ---');
        console.log(
          `  로드됨: ${report.categories.css.loaded}, 누락: ${report.categories.css.missing}`
        );
        report.categories.css.details.forEach((d) => console.log(`  - ${d}`));

        console.log('\n--- 네비게이션 ---');
        console.log(
          `  문제 링크: ${report.categories.navigation.broken}/${report.categories.navigation.total}`
        );
        report.categories.navigation.details.forEach((d) => console.log(`  - ${d}`));

        console.log('\n--- 스크롤 ---');
        console.log(`  작동: ${report.categories.scroll.working ? 'O' : 'X'}`);
        console.log(`  최대 스크롤: ${report.categories.scroll.maxScroll}px`);
        report.categories.scroll.details.forEach((d) => console.log(`  - ${d}`));

        console.log('\n--- 폰트 ---');
        console.log(
          `  로드됨: ${report.categories.fonts.loaded}, 실패: ${report.categories.fonts.failed}`
        );
        report.categories.fonts.details.forEach((d) => console.log(`  - ${d}`));

        console.log('\n--- JavaScript ---');
        console.log(`  에러: ${report.categories.jsErrors.length}개`);
        report.categories.jsErrors.slice(0, 5).forEach((d) => console.log(`  - ${d}`));

        console.log('\n--- 애니메이션 ---');
        console.log(`  활성 애니메이션: ${report.categories.animations.count}개`);
        console.log('========================================\n');

        // 결과 JSON 저장
        const fs = require('fs');
        fs.writeFileSync(`temp-ing/report-${site.taskId}.json`, JSON.stringify(report, null, 2));

        // 테스트 assertion
        expect(report.overallScore).toBeGreaterThan(50);
      } finally {
        if (port) {
          await stopServer(site.taskId);
        }
      }
    });
  }
});
