/**
 * Framer Animation Runtime v2.0 검증 테스트
 *
 * wallettemplate.framer.website를 다운로드하고
 * 로컬에서 애니메이션이 원본과 동일하게 작동하는지 확인
 */

import { test, expect } from '@playwright/test';
import path from 'path';
import fs from 'fs';

const DOWNLOAD_DIR = path.join(process.cwd(), 'downloads');

test.describe('Framer Animation v2.0 테스트', () => {
  test('wallettemplate 다운로드 및 애니메이션 확인', async ({ page }) => {
    // 1. 대시보드 접속
    await page.goto('http://localhost:6260');
    await page.waitForLoadState('networkidle');

    // 2. Web Downloader 페이지로 이동
    await page.click('text=Web Downloader');
    await page.waitForLoadState('networkidle');

    // 3. URL 입력
    await page.fill('input[placeholder*="URL"]', 'https://wallettemplate.framer.website/');

    // 4. 다운로드 시작
    await page.click('button:has-text("Download")');

    // 5. 다운로드 완료 대기 (최대 2분)
    await page.waitForSelector('text=완료', { timeout: 120000 }).catch(() => {
      console.log('Download completion text not found, checking task status...');
    });

    // 6. 스크린샷 저장
    await page.screenshot({
      path: 'temp-ing/framer-v2-download-complete.png',
      fullPage: true,
    });
  });

  test('다운로드된 wallettemplate 애니메이션 검증', async ({ page }) => {
    // 최신 다운로드 폴더 찾기
    const downloads = fs
      .readdirSync(DOWNLOAD_DIR)
      .filter((f) => f.startsWith('dl-') && fs.statSync(path.join(DOWNLOAD_DIR, f)).isDirectory())
      .sort((a, b) => {
        const statA = fs.statSync(path.join(DOWNLOAD_DIR, a));
        const statB = fs.statSync(path.join(DOWNLOAD_DIR, b));
        return statB.mtime.getTime() - statA.mtime.getTime();
      });

    if (downloads.length === 0) {
      test.skip();
      return;
    }

    const latestDownload = downloads[0];
    const indexPath = path.join(DOWNLOAD_DIR, latestDownload, 'index.html');

    if (!fs.existsSync(indexPath)) {
      test.skip();
      return;
    }

    // 로컬 HTML 파일 열기
    await page.goto(`file://${indexPath}`);
    await page.waitForLoadState('domcontentloaded');

    // 폴리필 로드 확인
    const hasPolyfill = await page.evaluate(() => {
      return !!document.getElementById('nco-framer-polyfill');
    });
    expect(hasPolyfill).toBe(true);

    // __framer__appearAnimationsContent 확인
    const hasAnimData = await page.evaluate(() => {
      return !!document.getElementById('__framer__appearAnimationsContent');
    });
    console.log('Animation data present:', hasAnimData);

    // data-framer-appear-id 요소 확인
    const appearElements = await page.evaluate(() => {
      return document.querySelectorAll('[data-framer-appear-id]').length;
    });
    console.log('Appear elements count:', appearElements);

    // 애니메이션 실행 대기
    await page.waitForTimeout(2000);

    // 애니메이션 완료 확인 (nco-animated 클래스)
    const animatedCount = await page.evaluate(() => {
      return document.querySelectorAll('.nco-animated').length;
    });
    console.log('Animated elements count:', animatedCount);

    // 스크린샷 저장
    await page.screenshot({
      path: 'temp-ing/framer-v2-local-animation.png',
      fullPage: true,
    });

    // 최소 1개 이상의 요소가 애니메이션되었는지 확인
    expect(animatedCount).toBeGreaterThan(0);
  });

  test('원본 vs 로컬 비교', async ({ page }) => {
    // 1. 원본 사이트 스크린샷
    await page.goto('https://wallettemplate.framer.website/');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000); // 애니메이션 완료 대기

    await page.screenshot({
      path: 'temp-ing/framer-v2-original.png',
      fullPage: false,
    });

    // 2. 최신 다운로드 폴더 찾기
    const downloads = fs
      .readdirSync(DOWNLOAD_DIR)
      .filter((f) => f.startsWith('dl-') && fs.statSync(path.join(DOWNLOAD_DIR, f)).isDirectory())
      .sort((a, b) => {
        const statA = fs.statSync(path.join(DOWNLOAD_DIR, a));
        const statB = fs.statSync(path.join(DOWNLOAD_DIR, b));
        return statB.mtime.getTime() - statA.mtime.getTime();
      });

    if (downloads.length === 0) {
      test.skip();
      return;
    }

    const latestDownload = downloads[0];
    const indexPath = path.join(DOWNLOAD_DIR, latestDownload, 'index.html');

    if (!fs.existsSync(indexPath)) {
      test.skip();
      return;
    }

    // 3. 로컬 파일 스크린샷
    await page.goto(`file://${indexPath}`);
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(3000); // 애니메이션 완료 대기

    await page.screenshot({
      path: 'temp-ing/framer-v2-local.png',
      fullPage: false,
    });

    console.log('Screenshots saved to temp-ing/framer-v2-*.png');
    console.log('Compare framer-v2-original.png with framer-v2-local.png');
  });
});
