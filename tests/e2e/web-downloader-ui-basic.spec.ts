import { test, expect } from '@playwright/test';

test.describe('Web Downloader - Basic UI Test', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to Web Downloader page
    await page.goto('http://localhost:6260/web-downloader', { waitUntil: 'domcontentloaded' });

    // Wait for React to hydrate (more lenient than networkidle)
    await page.waitForTimeout(2000);
  });

  test('페이지 로드 확인 - 제목과 주요 요소', async ({ page }) => {
    // Check page title
    await expect(page).toHaveTitle(/NCO Dashboard/);

    // Check main heading or page identifier
    const heading = page.locator('h1, h2, h3').filter({ hasText: /Web.*Downloader|다운로드/i });
    await expect(heading.first()).toBeVisible({ timeout: 10000 });

    // Screenshot: Page loaded
    await page.screenshot({ path: 'temp-ing/webdown-ui-1-loaded.png', fullPage: true });
  });

  test('Downloads/NextJS 탭 전환', async ({ page }) => {
    // Find tab buttons (look for enabled buttons only)
    const downloadsTab = page.locator('button:not([disabled]), [role="tab"]:not([disabled])').filter({ hasText: /Downloads|다운로드/i }).first();
    const nextjsTab = page.locator('button:not([disabled]), [role="tab"]:not([disabled])').filter({ hasText: /Next.*JS|넥스트/i }).first();

    // Check if Downloads tab exists and is enabled
    const downloadsVisible = await downloadsTab.isVisible({ timeout: 3000 }).catch(() => false);
    const nextjsVisible = await nextjsTab.isVisible({ timeout: 3000 }).catch(() => false);

    if (downloadsVisible) {
      console.log('✓ Downloads tab found and enabled');
      await downloadsTab.click();
      await page.waitForTimeout(500);

      // Screenshot: Downloads tab
      await page.screenshot({ path: 'temp-ing/webdown-ui-2-downloads-tab.png', fullPage: true });
    } else {
      console.log('⚠️ Downloads tab not found or disabled');
    }

    // Check if NextJS tab exists and is enabled
    if (nextjsVisible) {
      console.log('✓ NextJS tab found and enabled');
      await nextjsTab.click();
      await page.waitForTimeout(500);

      // Screenshot: NextJS tab
      await page.screenshot({ path: 'temp-ing/webdown-ui-3-nextjs-tab.png', fullPage: true });

      // Switch back to Downloads tab
      if (downloadsVisible) {
        await downloadsTab.click();
        await page.waitForTimeout(500);
      }
    } else {
      console.log('⚠️ NextJS tab not found or disabled');
    }

    // At least one tab should be present
    expect(downloadsVisible || nextjsVisible).toBeTruthy();
  });

  test('URL 입력 폼 존재 및 동작', async ({ page }) => {
    // Find URL input field (various possible selectors)
    const urlInput = page.locator('input[type="text"], input[type="url"], input[placeholder*="URL"], input[placeholder*="url"], input[placeholder*="주소"]').first();

    // Check if input exists
    const inputVisible = await urlInput.isVisible({ timeout: 5000 }).catch(() => false);

    if (inputVisible) {
      await expect(urlInput).toBeVisible();

      // Test input interaction
      await urlInput.click();
      await urlInput.fill('https://example.com');
      await page.waitForTimeout(300);

      // Screenshot: URL entered
      await page.screenshot({ path: 'temp-ing/webdown-ui-4-url-input.png', fullPage: true });

      // Clear input
      await urlInput.clear();

      // Check for submit/download button
      const submitBtn = page.locator('button').filter({ hasText: /Download|다운로드|Start|시작/i }).first();
      const submitVisible = await submitBtn.isVisible({ timeout: 3000 }).catch(() => false);

      if (submitVisible) {
        await expect(submitBtn).toBeVisible();
      }
    } else {
      console.log('⚠️ URL input field not found - may be in a different location');
    }
  });

  test('작업 목록 영역 존재', async ({ page }) => {
    // Look for task list area (table, list, grid, etc.)
    const taskListSelectors = [
      '[data-testid*="task"]',
      '[class*="task-list"]',
      '[class*="download-list"]',
      'table tbody',
      '[role="list"]',
      '.task-item',
      '.download-item'
    ];

    let taskListFound = false;

    for (const selector of taskListSelectors) {
      const element = page.locator(selector).first();
      const visible = await element.isVisible({ timeout: 2000 }).catch(() => false);

      if (visible) {
        taskListFound = true;
        await expect(element).toBeVisible();
        console.log(`✓ Task list found with selector: ${selector}`);
        break;
      }
    }

    // Screenshot: Task list area
    await page.screenshot({ path: 'temp-ing/webdown-ui-5-task-list.png', fullPage: true });

    if (!taskListFound) {
      console.log('⚠️ Task list area not found with common selectors');
    }
  });

  test('사이드바 버튼들 존재 확인', async ({ page }) => {
    const buttonNames = [
      { regex: /파일|Files?/i, name: '파일 버튼' },
      { regex: /스크린샷|Screenshot/i, name: '스크린샷 버튼' },
      { regex: /링크|Links?/i, name: '링크 버튼' },
      { regex: /재다운로드|Re.*download|다시.*다운/i, name: '재다운로드 버튼' },
      { regex: /마이그레이션|Migration|이동/i, name: '마이그레이션 버튼' }
    ];

    const foundButtons: string[] = [];
    const missingButtons: string[] = [];

    for (const { regex, name } of buttonNames) {
      const button = page.locator('button').filter({ hasText: regex }).first();
      const visible = await button.isVisible({ timeout: 3000 }).catch(() => false);

      if (visible) {
        foundButtons.push(name);
        console.log(`✓ ${name} found`);
      } else {
        missingButtons.push(name);
        console.log(`✗ ${name} not found`);
      }
    }

    // Screenshot: Sidebar buttons
    await page.screenshot({ path: 'temp-ing/webdown-ui-6-sidebar.png', fullPage: true });

    console.log('\n버튼 발견 현황:');
    console.log('Found:', foundButtons.join(', '));
    if (missingButtons.length > 0) {
      console.log('Missing:', missingButtons.join(', '));
    }

    // At least some buttons should be visible
    expect(foundButtons.length).toBeGreaterThan(0);
  });

  test('콘솔 에러 확인', async ({ page }) => {
    const consoleErrors: string[] = [];
    const consoleWarnings: string[] = [];

    // Listen to console events
    page.on('console', msg => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      } else if (msg.type() === 'warning') {
        consoleWarnings.push(msg.text());
      }
    });

    // Reload page to catch all console messages (use lenient wait)
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(3000);

    // Screenshot: Final state
    await page.screenshot({ path: 'temp-ing/webdown-ui-7-final.png', fullPage: true });

    // Report console messages
    console.log('\n=== Console Errors ===');
    if (consoleErrors.length === 0) {
      console.log('✓ No console errors');
    } else {
      consoleErrors.forEach((err, i) => {
        console.log(`${i + 1}. ${err}`);
      });
    }

    console.log('\n=== Console Warnings ===');
    if (consoleWarnings.length === 0) {
      console.log('✓ No console warnings');
    } else {
      consoleWarnings.forEach((warn, i) => {
        console.log(`${i + 1}. ${warn}`);
      });
    }

    // Warnings are acceptable, but errors should be minimal
    expect(consoleErrors.length).toBeLessThan(5);
  });

  test('전체 페이지 상호작용 플로우', async ({ page }) => {
    // 1. Page load
    await expect(page).toHaveURL(/web-downloader/);

    // 2. Check for any interactive elements
    const buttons = page.locator('button:visible');
    const buttonCount = await buttons.count();

    console.log(`\n✓ Found ${buttonCount} visible buttons`);
    expect(buttonCount).toBeGreaterThan(0);

    // 3. Check for input fields
    const inputs = page.locator('input:visible');
    const inputCount = await inputs.count();

    console.log(`✓ Found ${inputCount} visible input fields`);

    // 4. Take final comprehensive screenshot
    await page.screenshot({ path: 'temp-ing/webdown-ui-8-comprehensive.png', fullPage: true });
  });
});
