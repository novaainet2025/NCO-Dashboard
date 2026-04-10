/**
 * NCO Web Downloader - UI 기능 테스트
 * 순차 실행으로 실제 다운로드 기능 테스트
 */

import { test, expect } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';

const DASHBOARD_URL = 'http://localhost:6260';
const SCREENSHOTS_DIR = path.join(process.cwd(), 'temp-ing', 'ui-test');

test.describe.configure({ mode: 'serial' });

test.describe('Web Downloader UI Test', () => {
  test.setTimeout(120000);

  test.beforeAll(async () => {
    if (!fs.existsSync(SCREENSHOTS_DIR)) {
      fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
    }
  });

  test('1. Web Downloader 페이지 로드', async ({ page }) => {
    await page.goto(`${DASHBOARD_URL}/web-downloader`, {
      waitUntil: 'domcontentloaded',
      timeout: 60000,
    });
    await page.waitForTimeout(3000);

    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, '01-web-downloader-loaded.png'),
      fullPage: false,
    });

    // URL 입력 필드 확인
    const urlInput = page.locator('input[placeholder*="example.com"]').first();
    await expect(urlInput).toBeVisible({ timeout: 10000 });
    console.log('   ✅ Web Downloader 페이지 로드 완료');
  });

  test('2. URL 입력 및 다운로드 시작', async ({ page }) => {
    await page.goto(`${DASHBOARD_URL}/web-downloader`, {
      waitUntil: 'domcontentloaded',
      timeout: 60000,
    });
    await page.waitForTimeout(2000);

    // URL 입력
    const urlInput = page.locator('input[placeholder*="example.com"]').first();
    await urlInput.fill('https://congra-temlis.webflow.io/');
    console.log('   ✅ URL 입력 완료');

    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, '02-url-entered.png'),
      fullPage: false,
    });

    // 다운로드 시작 버튼 클릭
    const downloadBtn = page
      .locator('button:has-text("다운로드 시작"), button:has-text("Download")')
      .first();

    if (await downloadBtn.isVisible()) {
      await downloadBtn.click();
      console.log('   ✅ 다운로드 버튼 클릭');

      // 다운로드 진행 대기
      await page.waitForTimeout(10000);

      await page.screenshot({
        path: path.join(SCREENSHOTS_DIR, '03-download-progress.png'),
        fullPage: false,
      });
    }
  });

  test('3. 다운로드 상태 확인', async ({ page }) => {
    await page.goto(`${DASHBOARD_URL}/web-downloader`, {
      waitUntil: 'domcontentloaded',
      timeout: 60000,
    });
    await page.waitForTimeout(3000);

    // 다운로드 작업 탭 확인
    const downloadTab = page.locator('button:has-text("다운로드 작업")').first();
    if (await downloadTab.isVisible()) {
      await downloadTab.click();
      await page.waitForTimeout(1000);
    }

    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, '04-download-list.png'),
      fullPage: false,
    });

    // 통계 확인
    const stats = page.locator('.text-2xl, .text-3xl, [class*="stat"]');
    const statsCount = await stats.count();
    console.log(`   📊 통계 요소: ${statsCount}개`);
  });

  test('4. Next.js 탭 확인', async ({ page }) => {
    await page.goto(`${DASHBOARD_URL}/web-downloader`, {
      waitUntil: 'domcontentloaded',
      timeout: 60000,
    });
    await page.waitForTimeout(2000);

    // Next.js 탭 클릭
    const nextjsTab = page.locator('button:has-text("Next.js")').first();
    if (await nextjsTab.isVisible()) {
      await nextjsTab.click();
      await page.waitForTimeout(1000);

      await page.screenshot({
        path: path.join(SCREENSHOTS_DIR, '05-nextjs-tab.png'),
        fullPage: false,
      });
      console.log('   ✅ Next.js 탭 확인');
    }
  });

  test('5. 설정 패널 확인', async ({ page }) => {
    await page.goto(`${DASHBOARD_URL}/web-downloader`, {
      waitUntil: 'domcontentloaded',
      timeout: 60000,
    });
    await page.waitForTimeout(2000);

    // 설정 버튼 클릭
    const settingsBtn = page
      .locator('button[aria-label*="설정"], button:has(svg), button[title*="Settings"]')
      .first();
    if (await settingsBtn.isVisible()) {
      await settingsBtn.click();
      await page.waitForTimeout(1000);

      await page.screenshot({
        path: path.join(SCREENSHOTS_DIR, '06-settings.png'),
        fullPage: false,
      });
      console.log('   ✅ 설정 패널 확인');
    }
  });

  test('6. 기존 다운로드 항목 확인', async ({ page }) => {
    await page.goto(`${DASHBOARD_URL}/web-downloader`, {
      waitUntil: 'domcontentloaded',
      timeout: 60000,
    });
    await page.waitForTimeout(2000);

    // 다운로드 디렉토리 확인
    const downloadsDir = path.join(process.cwd(), 'downloads');
    if (fs.existsSync(downloadsDir)) {
      const items = fs.readdirSync(downloadsDir);
      console.log(`   📂 다운로드 폴더: ${items.length}개 항목`);
      items.slice(0, 5).forEach((item) => {
        console.log(`      - ${item}`);
      });
    }

    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, '07-final-state.png'),
      fullPage: false,
    });
  });

  test.afterAll(async () => {
    const screenshots = fs.readdirSync(SCREENSHOTS_DIR);
    console.log('\n╔════════════════════════════════════════════════════════════════╗');
    console.log('║                    UI TEST COMPLETE                            ║');
    console.log('╚════════════════════════════════════════════════════════════════╝');
    console.log(`\n📸 Screenshots: ${screenshots.length} files in ${SCREENSHOTS_DIR}`);
  });
});
