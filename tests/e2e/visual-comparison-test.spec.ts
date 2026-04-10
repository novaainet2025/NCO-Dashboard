import { test, expect, Page } from '@playwright/test';

interface ComparisonResult {
  url: string;
  taskId: string;
  localPort: number;
  issues: string[];
  screenshots: {
    original: string;
    local: string;
  };
}

const DASHBOARD_URL = 'http://localhost:6260';

// 테스트할 사이트 목록
const TEST_SITES = [
  { taskId: 'dl-1766737443047-d677s1q', url: 'https://pearl.framer.website' },
  { taskId: 'dl-1766729129210-5d0ofy5', url: 'https://cryptix.framer.website' },
];

async function startLocalServer(taskId: string): Promise<number> {
  const response = await fetch(`${DASHBOARD_URL}/api/downloader/local-server-start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ taskId }),
  });
  const data = await response.json();
  return data.port;
}

async function stopLocalServer(taskId: string): Promise<void> {
  await fetch(`${DASHBOARD_URL}/api/downloader/local-server-stop`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ taskId }),
  });
}

async function checkNavigation(page: Page): Promise<string[]> {
  const issues: string[] = [];

  // 모든 링크 수집
  const links = await page.locator('a[href]').all();
  const brokenLinks: string[] = [];

  for (const link of links.slice(0, 10)) {
    // 처음 10개만 테스트
    const href = await link.getAttribute('href');
    if (href && !href.startsWith('#') && !href.startsWith('javascript:')) {
      const isVisible = await link.isVisible();
      if (!isVisible) {
        brokenLinks.push(href || 'unknown');
      }
    }
  }

  if (brokenLinks.length > 0) {
    issues.push(`Broken/hidden links: ${brokenLinks.join(', ')}`);
  }

  return issues;
}

async function checkUIElements(page: Page): Promise<string[]> {
  const issues: string[] = [];

  // 이미지 깨짐 확인
  const images = await page.locator('img').all();
  let brokenImages = 0;

  for (const img of images) {
    try {
      const naturalWidth = await img.evaluate((el: HTMLImageElement) => el.naturalWidth);
      if (naturalWidth === 0) {
        brokenImages++;
      }
    } catch {
      // ignore
    }
  }

  if (brokenImages > 0) {
    issues.push(`Broken images: ${brokenImages}`);
  }

  // 스크롤 확인
  const scrollHeight = await page.evaluate(() => document.documentElement.scrollHeight);
  const clientHeight = await page.evaluate(() => document.documentElement.clientHeight);

  if (scrollHeight <= clientHeight) {
    issues.push('Page may not be scrollable');
  }

  // overflow hidden 확인
  const overflowIssues = await page.evaluate(() => {
    const html = document.documentElement;
    const body = document.body;
    const htmlStyle = window.getComputedStyle(html);
    const bodyStyle = window.getComputedStyle(body);

    const issues: string[] = [];
    if (htmlStyle.overflow === 'hidden') issues.push('html overflow:hidden');
    if (bodyStyle.overflow === 'hidden') issues.push('body overflow:hidden');

    return issues;
  });

  issues.push(...overflowIssues);

  return issues;
}

async function comparePages(
  page: Page,
  originalUrl: string,
  localUrl: string,
  taskId: string
): Promise<ComparisonResult> {
  const issues: string[] = [];

  // 원본 페이지 캡처
  await page.goto(originalUrl, { waitUntil: 'load', timeout: 30000 });
  await page.waitForTimeout(3000);
  const originalScreenshot = `temp-ing/compare-${taskId}-original.png`;
  await page.screenshot({ path: originalScreenshot, fullPage: false });

  const originalNavIssues = await checkNavigation(page);
  const originalUIIssues = await checkUIElements(page);

  // 로컬 페이지 캡처
  await page.goto(localUrl, { waitUntil: 'load', timeout: 30000 });
  await page.waitForTimeout(3000);
  const localScreenshot = `temp-ing/compare-${taskId}-local.png`;
  await page.screenshot({ path: localScreenshot, fullPage: false });

  const localNavIssues = await checkNavigation(page);
  const localUIIssues = await checkUIElements(page);

  // 차이점 비교
  if (localNavIssues.length > originalNavIssues.length) {
    issues.push(`Navigation issues in local: ${localNavIssues.join('; ')}`);
  }

  if (localUIIssues.length > 0) {
    issues.push(`UI issues in local: ${localUIIssues.join('; ')}`);
  }

  // 스크롤 테스트
  await page.evaluate(() => window.scrollTo(0, 500));
  await page.waitForTimeout(500);
  const scrollY = await page.evaluate(() => window.scrollY);

  if (scrollY < 400) {
    issues.push(`Scroll not working properly: scrollY=${scrollY}`);
  }

  return {
    url: originalUrl,
    taskId,
    localPort: parseInt(localUrl.split(':')[2]),
    issues,
    screenshots: {
      original: originalScreenshot,
      local: localScreenshot,
    },
  };
}

test.describe('원본 vs 다운로드 비교 테스트', () => {
  for (const site of TEST_SITES) {
    test(`${site.url} 비교`, async ({ page }) => {
      let port: number | null = null;

      try {
        // 로컬 서버 시작
        port = await startLocalServer(site.taskId);
        console.log(`Started local server on port ${port}`);

        await page.waitForTimeout(3000); // 서버 시작 대기

        // 비교 실행
        const result = await comparePages(page, site.url, `http://localhost:${port}`, site.taskId);

        console.log('Comparison result:', JSON.stringify(result, null, 2));

        // 이슈 출력
        if (result.issues.length > 0) {
          console.log('=== ISSUES FOUND ===');
          result.issues.forEach((issue, i) => {
            console.log(`${i + 1}. ${issue}`);
          });
        } else {
          console.log('No significant issues found');
        }

        // 스크린샷 저장 확인
        console.log(`Original screenshot: ${result.screenshots.original}`);
        console.log(`Local screenshot: ${result.screenshots.local}`);
      } finally {
        // 로컬 서버 중지
        if (port) {
          await stopLocalServer(site.taskId);
          console.log('Stopped local server');
        }
      }
    });
  }
});

test('전체 UI 요소 검증', async ({ page }) => {
  const site = TEST_SITES[0];
  let port: number | null = null;

  try {
    port = await startLocalServer(site.taskId);
    await page.waitForTimeout(3000);

    await page.goto(`http://localhost:${port}`, { waitUntil: 'load' });
    await page.waitForTimeout(3000);

    // CSS 로딩 확인
    const stylesheets = await page.evaluate(() => {
      return Array.from(document.styleSheets).map((s) => ({
        href: s.href,
        rules: s.cssRules?.length || 0,
      }));
    });
    console.log('Loaded stylesheets:', stylesheets.length);

    // JavaScript 에러 확인
    const jsErrors: string[] = [];
    page.on('pageerror', (error) => {
      jsErrors.push(error.message);
    });

    // 폰트 로딩 확인
    const fonts = await page.evaluate(async () => {
      await document.fonts.ready;
      return Array.from(document.fonts).map((f) => ({
        family: f.family,
        status: f.status,
      }));
    });
    const loadedFonts = fonts.filter((f) => f.status === 'loaded').length;
    console.log(`Fonts: ${loadedFonts}/${fonts.length} loaded`);

    // 애니메이션 확인
    const animations = await page.evaluate(() => {
      return document.getAnimations().length;
    });
    console.log(`Active animations: ${animations}`);

    // 결과 스크린샷
    await page.screenshot({ path: 'temp-ing/ui-validation-full.png', fullPage: true });

    if (jsErrors.length > 0) {
      console.log('JavaScript errors:', jsErrors);
    }
  } finally {
    if (port) {
      await stopLocalServer(site.taskId);
    }
  }
});
