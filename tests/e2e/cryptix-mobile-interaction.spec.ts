import { test, expect } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';

const ORIGINAL_URL = 'https://cryptix.framer.website';
const DOWNLOADED_DIR = '/mnt/d/NCO-Dashboard/downloads/dl-1766722124548-3qn35o3';
const SCREENSHOT_DIR = '/mnt/d/NCO-Dashboard/temp-ing/cryptix-comparison';

test.describe('모바일 및 인터랙션 테스트', () => {
  test('모바일 뷰 비교', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 375, height: 812 },
      isMobile: true,
    });

    // 로컬 서버 시작
    const localPort = 9878;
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

    // 원본 모바일
    const originalPage = await context.newPage();
    await originalPage.goto(ORIGINAL_URL, { waitUntil: 'networkidle', timeout: 60000 });
    await originalPage.waitForTimeout(2000);
    await originalPage.screenshot({
      path: path.join(SCREENSHOT_DIR, '02-original-mobile.png'),
      fullPage: true,
    });
    console.log('원본 모바일 스크린샷 저장됨');

    // 다운로드 모바일
    const downloadedPage = await context.newPage();
    await downloadedPage.goto('http://localhost:' + localPort, {
      waitUntil: 'networkidle',
      timeout: 60000,
    });
    await downloadedPage.waitForTimeout(2000);
    await downloadedPage.screenshot({
      path: path.join(SCREENSHOT_DIR, '02-downloaded-mobile.png'),
      fullPage: true,
    });
    console.log('다운로드 모바일 스크린샷 저장됨');

    // 모바일 네비게이션 확인
    const originalNav = await originalPage.evaluate(() => {
      const nav = document.querySelector('nav, header');
      if (!nav) return null;
      const hamburger = nav.querySelector(
        '[aria-label*="menu"], [class*="hamburger"], [class*="mobile-menu"], button'
      );
      return {
        hasNav: true,
        hasHamburger: !!hamburger,
        navVisible: (nav as HTMLElement).offsetHeight > 0,
      };
    });

    const downloadedNav = await downloadedPage.evaluate(() => {
      const nav = document.querySelector('nav, header');
      if (!nav) return null;
      const hamburger = nav.querySelector(
        '[aria-label*="menu"], [class*="hamburger"], [class*="mobile-menu"], button'
      );
      return {
        hasNav: true,
        hasHamburger: !!hamburger,
        navVisible: (nav as HTMLElement).offsetHeight > 0,
      };
    });

    console.log('\n=== 모바일 네비게이션 ===');
    console.log('원본:', originalNav);
    console.log('다운로드:', downloadedNav);

    // 서버 종료
    try {
      const { execSync } = await import('child_process');
      execSync('kill $(lsof -t -i:' + localPort + ') 2>/dev/null || true');
    } catch (e) {}

    await context.close();
  });

  test('스크롤 애니메이션 테스트', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });

    const localPort = 9879;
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

    // 원본 스크롤 테스트
    const originalPage = await context.newPage();
    await originalPage.goto(ORIGINAL_URL, { waitUntil: 'networkidle', timeout: 60000 });

    // 스크롤 전 스크린샷
    await originalPage.screenshot({
      path: path.join(SCREENSHOT_DIR, '03-original-scroll-before.png'),
    });

    // 스크롤
    await originalPage.evaluate(() => window.scrollBy(0, 800));
    await originalPage.waitForTimeout(1500);

    // 스크롤 후 스크린샷
    await originalPage.screenshot({
      path: path.join(SCREENSHOT_DIR, '03-original-scroll-after.png'),
    });

    // 다운로드 스크롤 테스트
    const downloadedPage = await context.newPage();
    await downloadedPage.goto('http://localhost:' + localPort, {
      waitUntil: 'networkidle',
      timeout: 60000,
    });

    await downloadedPage.screenshot({
      path: path.join(SCREENSHOT_DIR, '03-downloaded-scroll-before.png'),
    });
    await downloadedPage.evaluate(() => window.scrollBy(0, 800));
    await downloadedPage.waitForTimeout(1500);
    await downloadedPage.screenshot({
      path: path.join(SCREENSHOT_DIR, '03-downloaded-scroll-after.png'),
    });

    console.log('스크롤 애니메이션 스크린샷 저장됨');

    // 애니메이션 요소 상태 확인
    const originalAnimState = await originalPage.evaluate(() => {
      const elements = document.querySelectorAll('[style*="opacity"], [style*="transform"]');
      return {
        count: elements.length,
        samples: Array.from(elements)
          .slice(0, 5)
          .map((el) => ({
            tag: el.tagName,
            opacity: (el as HTMLElement).style.opacity,
            transform: (el as HTMLElement).style.transform,
          })),
      };
    });

    const downloadedAnimState = await downloadedPage.evaluate(() => {
      const elements = document.querySelectorAll('[style*="opacity"], [style*="transform"]');
      return {
        count: elements.length,
        samples: Array.from(elements)
          .slice(0, 5)
          .map((el) => ({
            tag: el.tagName,
            opacity: (el as HTMLElement).style.opacity,
            transform: (el as HTMLElement).style.transform,
          })),
      };
    });

    console.log('\n=== 스크롤 후 애니메이션 상태 ===');
    console.log('원본 애니메이션 요소:', originalAnimState.count);
    console.log('다운로드 애니메이션 요소:', downloadedAnimState.count);

    try {
      const { execSync } = await import('child_process');
      execSync('kill $(lsof -t -i:' + localPort + ') 2>/dev/null || true');
    } catch (e) {}

    await context.close();
  });

  test('이미지 로딩 상세 테스트', async ({ browser }) => {
    const context = await browser.newContext();

    const localPort = 9880;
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

    // 네트워크 요청 모니터링
    const failedRequests: string[] = [];
    downloadedPage.on('requestfailed', (request) => {
      failedRequests.push(request.url());
    });

    await downloadedPage.goto('http://localhost:' + localPort, {
      waitUntil: 'networkidle',
      timeout: 60000,
    });
    await downloadedPage.waitForTimeout(3000);

    // 이미지 상세 정보
    const imageDetails = await downloadedPage.evaluate(() => {
      const imgs = document.querySelectorAll('img');
      return Array.from(imgs).map((img) => ({
        src: img.src,
        naturalWidth: img.naturalWidth,
        naturalHeight: img.naturalHeight,
        complete: img.complete,
        visible: (img as HTMLElement).offsetParent !== null,
        loaded: img.complete && img.naturalHeight > 0,
      }));
    });

    console.log('\n=== 다운로드 사이트 이미지 상세 ===');
    imageDetails.forEach((img, i) => {
      const status = img.loaded ? '✓' : '✗';
      console.log(i + 1 + '. ' + status + ' ' + img.src.substring(0, 80));
      if (!img.loaded) {
        console.log(
          '   Width: ' +
            img.naturalWidth +
            ', Height: ' +
            img.naturalHeight +
            ', Complete: ' +
            img.complete
        );
      }
    });

    if (failedRequests.length > 0) {
      console.log('\n=== 실패한 요청 ===');
      failedRequests.forEach((url) => console.log('  - ' + url));
    }

    try {
      const { execSync } = await import('child_process');
      execSync('kill $(lsof -t -i:' + localPort + ') 2>/dev/null || true');
    } catch (e) {}

    await context.close();
  });
});
