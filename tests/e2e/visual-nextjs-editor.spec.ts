/**
 * Next.js Editor Visual Verification Test
 * 스마트 시작 기능 및 UI 시각 검증
 */
import { test, expect } from '@playwright/test';

test.describe('Next.js Editor Smart Start Visual Verification', () => {
  test.setTimeout(120000);

  test('1. WebDownloader Page Overview', async ({ page }) => {
    // 올바른 URL: /web-downloader
    await page.goto('http://localhost:6260/web-downloader');
    await page.waitForTimeout(3000);

    await page.screenshot({
      path: 'temp-ing/visual-nextjs-01-webdownloader.png',
      fullPage: false
    });
  });

  test('2. Next.js Tab Navigation', async ({ page }) => {
    await page.goto('http://localhost:6260/web-downloader');
    await page.waitForTimeout(3000);

    // Next.js 탭 찾기 및 클릭
    const nextjsTab = page.locator('button:has-text("Next.js"), [role="tab"]:has-text("Next.js")').first();
    if (await nextjsTab.isVisible({ timeout: 5000 }).catch(() => false)) {
      await nextjsTab.click();
      await page.waitForTimeout(2000);

      await page.screenshot({
        path: 'temp-ing/visual-nextjs-02-nextjs-tab.png',
        fullPage: false
      });
    } else {
      // 탭이 없으면 전체 페이지 캡처
      await page.screenshot({
        path: 'temp-ing/visual-nextjs-02-page-structure.png',
        fullPage: false
      });
    }
  });

  test('3. Next.js Editor Panel', async ({ page }) => {
    await page.goto('http://localhost:6260/web-downloader');
    await page.waitForTimeout(3000);

    // Next.js 탭 클릭
    const nextjsTab = page.locator('button:has-text("Next.js")').first();
    if (await nextjsTab.isVisible({ timeout: 5000 }).catch(() => false)) {
      await nextjsTab.click();
      await page.waitForTimeout(2000);
    }

    // 프로젝트 선택 또는 첫 번째 프로젝트 클릭
    const projectItem = page.locator('[class*="project"], [class*="list"] [class*="item"]').first();
    if (await projectItem.isVisible({ timeout: 3000 }).catch(() => false)) {
      await projectItem.click();
      await page.waitForTimeout(2000);
    }

    await page.screenshot({
      path: 'temp-ing/visual-nextjs-03-editor-panel.png',
      fullPage: false
    });
  });

  test('4. Smart Start UI Elements', async ({ page }) => {
    await page.goto('http://localhost:6260/web-downloader');
    await page.waitForTimeout(3000);

    // Smart Start 버튼 찾기
    const smartStartBtn = page.locator('button:has-text("Smart Start"), button:has-text("스마트 시작")').first();

    await page.screenshot({
      path: 'temp-ing/visual-nextjs-04-smart-start-btn.png',
      fullPage: false
    });

    // Smart Start 클릭 시도
    if (await smartStartBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
      await smartStartBtn.click();
      await page.waitForTimeout(3000);

      await page.screenshot({
        path: 'temp-ing/visual-nextjs-05-smart-start-progress.png',
        fullPage: false
      });

      // 진행 상태 확인 (최대 30초 대기)
      await page.waitForTimeout(5000);
      await page.screenshot({
        path: 'temp-ing/visual-nextjs-06-smart-start-running.png',
        fullPage: false
      });
    }
  });

  test('5. Analysis Panel with Logs', async ({ page }) => {
    await page.goto('http://localhost:6260/web-downloader');
    await page.waitForTimeout(3000);

    // Analysis Panel 또는 로그 패널 찾기
    const analysisPanel = page.locator('[class*="analysis"], [class*="logs"], [class*="panel"]').first();

    await page.screenshot({
      path: 'temp-ing/visual-nextjs-07-analysis-panel.png',
      fullPage: false
    });
  });

  test('6. Full Page Capture', async ({ page }) => {
    await page.goto('http://localhost:6260/web-downloader');
    await page.waitForTimeout(5000);

    await page.screenshot({
      path: 'temp-ing/visual-nextjs-08-full-page.png',
      fullPage: true
    });
  });
});
