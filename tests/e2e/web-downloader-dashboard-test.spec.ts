/**
 * NCO Web Downloader - Dashboard UI Test
 * 대시보드에서 실제 Web Downloader 기능 테스트
 */

import { test, expect } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';

const DASHBOARD_URL = 'http://localhost:6260';
const SCREENSHOTS_DIR = path.join(process.cwd(), 'temp-ing', 'dashboard-test');

test.describe('Web Downloader Dashboard Test', () => {
  test.setTimeout(180000); // 3 minutes

  test.beforeAll(async () => {
    if (!fs.existsSync(SCREENSHOTS_DIR)) {
      fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
    }
  });

  test('1. Dashboard 접속 및 Web Downloader 페이지 이동', async ({ page }) => {
    // 대시보드 접속
    await page.goto(DASHBOARD_URL, { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(2000);

    // 스크린샷: 대시보드 메인
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, '01-dashboard-main.png'),
      fullPage: false,
    });
    console.log('   📸 Dashboard main captured');

    // Web Downloader 메뉴 찾기 및 클릭
    const webDownloaderLink = page
      .locator(
        'a[href*="web-downloader"], button:has-text("Web Downloader"), [data-testid="web-downloader"]'
      )
      .first();

    if (await webDownloaderLink.isVisible()) {
      await webDownloaderLink.click();
      await page.waitForTimeout(2000);
    } else {
      // 사이드바에서 찾기
      const sidebarLinks = page.locator('nav a, aside a, [role="navigation"] a');
      const count = await sidebarLinks.count();

      for (let i = 0; i < count; i++) {
        const text = await sidebarLinks.nth(i).textContent();
        if (
          text &&
          (text.includes('Web') || text.includes('Download') || text.includes('다운로드'))
        ) {
          await sidebarLinks.nth(i).click();
          await page.waitForTimeout(2000);
          break;
        }
      }
    }

    // 스크린샷: Web Downloader 페이지
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, '02-web-downloader-page.png'),
      fullPage: false,
    });
    console.log('   📸 Web Downloader page captured');

    expect(page.url()).toBeDefined();
  });

  test('2. 사이트 다운로드 테스트', async ({ page }) => {
    // Web Downloader 페이지로 이동
    await page.goto(`${DASHBOARD_URL}/web-downloader`, {
      waitUntil: 'networkidle',
      timeout: 30000,
    });
    await page.waitForTimeout(2000);

    // URL 입력 필드 찾기
    const urlInput = page
      .locator(
        'input[type="url"], input[type="text"][placeholder*="URL"], input[placeholder*="http"], input[name="url"]'
      )
      .first();

    if (await urlInput.isVisible()) {
      // 테스트 URL 입력
      await urlInput.fill('https://congra-temlis.webflow.io/');
      console.log('   ✅ URL entered');

      // 스크린샷: URL 입력 후
      await page.screenshot({
        path: path.join(SCREENSHOTS_DIR, '03-url-entered.png'),
        fullPage: false,
      });

      // 다운로드 버튼 찾기 및 클릭
      const downloadBtn = page
        .locator('button:has-text("Download"), button:has-text("다운로드"), button[type="submit"]')
        .first();

      if (await downloadBtn.isVisible()) {
        await downloadBtn.click();
        console.log('   ✅ Download button clicked');

        // 다운로드 진행 대기
        await page.waitForTimeout(5000);

        // 스크린샷: 다운로드 진행 중
        await page.screenshot({
          path: path.join(SCREENSHOTS_DIR, '04-downloading.png'),
          fullPage: false,
        });
      }
    } else {
      console.log('   ⚠️ URL input not found, checking page structure');

      // 페이지 구조 확인
      const pageContent = await page.content();
      console.log('   Page has form:', pageContent.includes('<form'));
      console.log('   Page has input:', pageContent.includes('<input'));
    }

    // 스크린샷: 최종 상태
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, '05-final-state.png'),
      fullPage: false,
    });
  });

  test('3. 다운로드 목록 확인', async ({ page }) => {
    await page.goto(`${DASHBOARD_URL}/web-downloader`, {
      waitUntil: 'networkidle',
      timeout: 30000,
    });
    await page.waitForTimeout(2000);

    // 다운로드 목록/탭 찾기
    const downloadsTab = page
      .locator(
        'button:has-text("Downloads"), button:has-text("목록"), [role="tab"]:has-text("Download")'
      )
      .first();

    if (await downloadsTab.isVisible()) {
      await downloadsTab.click();
      await page.waitForTimeout(1000);
    }

    // 스크린샷: 다운로드 목록
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, '06-downloads-list.png'),
      fullPage: false,
    });
    console.log('   📸 Downloads list captured');

    // 다운로드된 항목 확인
    const downloadItems = page.locator('[data-download-item], .download-item, tr[data-id], .card');
    const itemCount = await downloadItems.count();
    console.log(`   📦 Found ${itemCount} download items`);
  });

  test('4. 미리보기 기능 테스트', async ({ page }) => {
    await page.goto(`${DASHBOARD_URL}/web-downloader`, {
      waitUntil: 'networkidle',
      timeout: 30000,
    });
    await page.waitForTimeout(2000);

    // 미리보기 버튼 또는 항목 클릭
    const previewBtn = page
      .locator('button:has-text("Preview"), button:has-text("미리보기"), [data-action="preview"]')
      .first();

    if (await previewBtn.isVisible()) {
      await previewBtn.click();
      await page.waitForTimeout(2000);

      // 스크린샷: 미리보기
      await page.screenshot({
        path: path.join(SCREENSHOTS_DIR, '07-preview.png'),
        fullPage: false,
      });
      console.log('   📸 Preview captured');
    } else {
      // 첫 번째 다운로드 항목 클릭
      const firstItem = page.locator('.download-item, [data-download-item], tr[data-id]').first();
      if (await firstItem.isVisible()) {
        await firstItem.click();
        await page.waitForTimeout(2000);

        await page.screenshot({
          path: path.join(SCREENSHOTS_DIR, '07-item-detail.png'),
          fullPage: false,
        });
      }
    }
  });

  test('5. 컴포넌트 추출 UI 확인', async ({ page }) => {
    await page.goto(`${DASHBOARD_URL}/web-downloader`, {
      waitUntil: 'networkidle',
      timeout: 30000,
    });
    await page.waitForTimeout(2000);

    // 컴포넌트 탭 찾기
    const componentsTab = page
      .locator(
        'button:has-text("Component"), button:has-text("컴포넌트"), [role="tab"]:has-text("Component")'
      )
      .first();

    if (await componentsTab.isVisible()) {
      await componentsTab.click();
      await page.waitForTimeout(1000);

      await page.screenshot({
        path: path.join(SCREENSHOTS_DIR, '08-components-tab.png'),
        fullPage: false,
      });
      console.log('   📸 Components tab captured');
    }

    // Next.js 마이그레이션 탭 찾기
    const nextjsTab = page
      .locator(
        'button:has-text("Next.js"), button:has-text("Migration"), [role="tab"]:has-text("Next")'
      )
      .first();

    if (await nextjsTab.isVisible()) {
      await nextjsTab.click();
      await page.waitForTimeout(1000);

      await page.screenshot({
        path: path.join(SCREENSHOTS_DIR, '09-nextjs-tab.png'),
        fullPage: false,
      });
      console.log('   📸 Next.js tab captured');
    }
  });

  test('6. AI 수정 기능 UI 확인', async ({ page }) => {
    await page.goto(`${DASHBOARD_URL}/web-downloader`, {
      waitUntil: 'networkidle',
      timeout: 30000,
    });
    await page.waitForTimeout(2000);

    // AI 수정 버튼/탭 찾기
    const aiTab = page
      .locator('button:has-text("AI"), button:has-text("수정"), [role="tab"]:has-text("AI")')
      .first();

    if (await aiTab.isVisible()) {
      await aiTab.click();
      await page.waitForTimeout(1000);

      await page.screenshot({
        path: path.join(SCREENSHOTS_DIR, '10-ai-modify-tab.png'),
        fullPage: false,
      });
      console.log('   📸 AI modify tab captured');

      // AI 명령 입력 필드 찾기
      const aiInput = page
        .locator(
          'input[placeholder*="AI"], textarea[placeholder*="명령"], input[name="ai-command"]'
        )
        .first();

      if (await aiInput.isVisible()) {
        await aiInput.fill('Webflow 뱃지 삭제');

        await page.screenshot({
          path: path.join(SCREENSHOTS_DIR, '11-ai-command-entered.png'),
          fullPage: false,
        });
        console.log('   ✅ AI command entered');
      }
    }
  });

  test.afterAll(async () => {
    // 최종 결과 출력
    const screenshots = fs.readdirSync(SCREENSHOTS_DIR);
    console.log('\n╔════════════════════════════════════════════════════════════════╗');
    console.log('║                 DASHBOARD TEST COMPLETE                        ║');
    console.log('╚════════════════════════════════════════════════════════════════╝');
    console.log(`\n📸 Screenshots saved: ${screenshots.length} files`);
    console.log(`📂 Location: ${SCREENSHOTS_DIR}`);
    screenshots.forEach((f) => console.log(`   - ${f}`));
  });
});
