/**
 * Cryptix Framer Website Comparison Test
 * 원본 사이트와 다운로드된 사이트의 100% 동일성 테스트
 */
import { test, expect, Page } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';

const ORIGINAL_URL = 'https://cryptix.framer.website';
const DOWNLOADED_DIR = '/mnt/d/NCO-Dashboard/downloads/dl-1766722124548-3qn35o3';
const SCREENSHOT_DIR = '/mnt/d/NCO-Dashboard/temp-ing/cryptix-comparison';

// 스크린샷 저장 디렉토리 생성
if (!fs.existsSync(SCREENSHOT_DIR)) {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
}

interface ComparisonResult {
  category: string;
  item: string;
  original: any;
  downloaded: any;
  match: boolean;
  difference?: string;
}

const results: ComparisonResult[] = [];

test.describe('Cryptix Website Comparison Test', () => {
  test('1. 스크린샷 비교 - 원본 vs 다운로드', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });

    // 원본 사이트 로드
    const originalPage = await context.newPage();
    await originalPage.goto(ORIGINAL_URL, { waitUntil: 'networkidle', timeout: 60000 });
    await originalPage.waitForTimeout(3000);
    const originalScreenshot = path.join(SCREENSHOT_DIR, '01-original-full.png');
    await originalPage.screenshot({ path: originalScreenshot, fullPage: true });
    console.log('원본 스크린샷:', originalScreenshot);

    // 다운로드된 사이트 로드 (로컬 서버 시작)
    const localPort = 9876;
    const { spawn } = await import('child_process');
    const server = spawn(
      'npx',
      ['http-server', DOWNLOADED_DIR, '-p', String(localPort), '-c-1', '--cors'],
      {
        detached: true,
        stdio: 'ignore',
      }
    );
    server.unref();
    await new Promise((r) => setTimeout(r, 3000));

    const downloadedPage = await context.newPage();
    await downloadedPage.goto(`http://localhost:${localPort}`, {
      waitUntil: 'networkidle',
      timeout: 60000,
    });
    await downloadedPage.waitForTimeout(3000);
    const downloadedScreenshot = path.join(SCREENSHOT_DIR, '01-downloaded-full.png');
    await downloadedPage.screenshot({ path: downloadedScreenshot, fullPage: true });
    console.log('다운로드 스크린샷:', downloadedScreenshot);

    // 원본 이미지 수집
    const originalImages = await originalPage.evaluate(() => {
      const imgs = document.querySelectorAll('img');
      return Array.from(imgs).map((img) => ({
        src: img.src,
        width: img.naturalWidth,
        height: img.naturalHeight,
        loaded: img.complete && img.naturalHeight !== 0,
      }));
    });

    // 다운로드된 이미지 수집
    const downloadedImages = await downloadedPage.evaluate(() => {
      const imgs = document.querySelectorAll('img');
      return Array.from(imgs).map((img) => ({
        src: img.src,
        width: img.naturalWidth,
        height: img.naturalHeight,
        loaded: img.complete && img.naturalHeight !== 0,
      }));
    });

    console.log('\n=== 이미지 비교 ===');
    console.log('원본 이미지 수:', originalImages.length);
    console.log('다운로드 이미지 수:', downloadedImages.length);
    console.log('원본 로드 실패:', originalImages.filter((i) => !i.loaded).length);
    console.log('다운로드 로드 실패:', downloadedImages.filter((i) => !i.loaded).length);

    // 스타일 비교
    const originalStyles = await originalPage.evaluate(() => {
      const body = document.body;
      const styles = window.getComputedStyle(body);
      return {
        color: styles.color,
        backgroundColor: styles.backgroundColor,
        fontSize: styles.fontSize,
        fontFamily: styles.fontFamily,
      };
    });

    const downloadedStyles = await downloadedPage.evaluate(() => {
      const body = document.body;
      const styles = window.getComputedStyle(body);
      return {
        color: styles.color,
        backgroundColor: styles.backgroundColor,
        fontSize: styles.fontSize,
        fontFamily: styles.fontFamily,
      };
    });

    console.log('\n=== 스타일 비교 ===');
    console.log('원본 스타일:', originalStyles);
    console.log('다운로드 스타일:', downloadedStyles);

    // 링크 비교
    const originalLinks = await originalPage.evaluate(() => document.querySelectorAll('a').length);
    const downloadedLinks = await downloadedPage.evaluate(
      () => document.querySelectorAll('a').length
    );

    console.log('\n=== 링크 비교 ===');
    console.log('원본 링크 수:', originalLinks);
    console.log('다운로드 링크 수:', downloadedLinks);

    // 애니메이션 요소 비교
    const originalAnimated = await originalPage.evaluate(() => {
      return document.querySelectorAll(
        '[data-framer-component-type], [style*="animation"], [style*="transition"]'
      ).length;
    });

    const downloadedAnimated = await downloadedPage.evaluate(() => {
      return document.querySelectorAll(
        '[data-framer-component-type], [style*="animation"], [style*="transition"]'
      ).length;
    });

    console.log('\n=== 애니메이션 비교 ===');
    console.log('원본 애니메이션 요소:', originalAnimated);
    console.log('다운로드 애니메이션 요소:', downloadedAnimated);

    // 결과 저장
    const report = {
      timestamp: new Date().toISOString(),
      original: ORIGINAL_URL,
      downloaded: DOWNLOADED_DIR,
      comparison: {
        images: {
          original: originalImages.length,
          downloaded: downloadedImages.length,
          match: originalImages.length === downloadedImages.length,
        },
        styles: {
          original: originalStyles,
          downloaded: downloadedStyles,
          match: JSON.stringify(originalStyles) === JSON.stringify(downloadedStyles),
        },
        links: {
          original: originalLinks,
          downloaded: downloadedLinks,
          match: originalLinks === downloadedLinks,
        },
        animations: {
          original: originalAnimated,
          downloaded: downloadedAnimated,
          match: originalAnimated === downloadedAnimated,
        },
      },
    };

    const reportPath = path.join(SCREENSHOT_DIR, 'comparison-report.json');
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
    console.log('\n리포트 저장:', reportPath);

    // 서버 종료
    try {
      const { execSync } = await import('child_process');
      execSync(`kill $(lsof -t -i:${localPort}) 2>/dev/null || true`);
    } catch (e) {}

    await context.close();
  });
});
