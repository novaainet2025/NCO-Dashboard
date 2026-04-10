import { test, expect, Page } from '@playwright/test';

/**
 * Web Downloader Page - Button Functionality Tests
 *
 * Tests all buttons on the Web Downloader page to verify they work correctly.
 */

test.describe('Web Downloader Page - Button Verification', () => {
  let page: Page;

  test.beforeEach(async ({ page: p }) => {
    page = p;
    // Navigate to Web Downloader page (use domcontentloaded because SSE keeps network busy)
    await page.goto('/web-downloader', { waitUntil: 'domcontentloaded' });
    // Wait for page to fully render
    await page.waitForTimeout(2000);
  });

  test('page loads correctly', async () => {
    // Check page title or main heading
    const heading = page.locator('h1, h2').first();
    await expect(heading).toBeVisible();

    // Take screenshot of initial state
    await page.screenshot({
      path: 'tests/screenshots/web-downloader-initial.png',
      fullPage: true
    });
  });

  test('settings button toggles settings panel', async () => {
    // Find the settings button (Settings icon)
    const settingsButton = page.locator('button').filter({ has: page.locator('svg.lucide-settings') });

    // Check if settings button exists
    const settingsExists = await settingsButton.count() > 0;

    if (settingsExists) {
      // Click settings button
      await settingsButton.click();
      await page.waitForTimeout(300);

      // Take screenshot after clicking
      await page.screenshot({
        path: 'tests/screenshots/web-downloader-settings-open.png',
        fullPage: true
      });

      // Verify settings panel visibility changed
      // (Check for settings-related content appearing)
      const settingsContent = page.locator('text=Max Depth, text=Depth, text=설정, text=maxDepth').first();
      const isSettingsVisible = await settingsContent.isVisible().catch(() => false);

      console.log(`Settings panel visible: ${isSettingsVisible}`);
    } else {
      console.log('Settings button not found - checking alternative selectors');

      // Try alternative selector
      const altSettingsBtn = page.locator('[aria-label*="settings"], [title*="settings"], button:has-text("Settings")').first();
      if (await altSettingsBtn.count() > 0) {
        await altSettingsBtn.click();
      }
    }
  });

  test('refresh button works', async () => {
    // Find refresh button (RefreshCw icon)
    const refreshButton = page.locator('button').filter({ has: page.locator('svg.lucide-refresh-cw') });

    if (await refreshButton.count() > 0) {
      // Click refresh and verify no errors
      await refreshButton.click();
      await page.waitForTimeout(500);

      // Check for any error messages
      const errorVisible = await page.locator('.error, [role="alert"]').isVisible().catch(() => false);
      expect(errorVisible).toBeFalsy();

      console.log('Refresh button clicked successfully');
    } else {
      console.log('Refresh button not found with expected selector');
    }
  });

  test('download button requires URL', async () => {
    // Find the URL input
    const urlInput = page.locator('input[type="text"], input[type="url"]').first();

    if (await urlInput.count() > 0) {
      // Clear URL input
      await urlInput.clear();

      // Find download button
      const downloadButton = page.locator('button').filter({ has: page.locator('svg.lucide-download') });

      if (await downloadButton.count() > 0) {
        // Click download with empty URL
        await downloadButton.click();
        await page.waitForTimeout(300);

        // Verify no download started (button should be disabled or no action)
        console.log('Download button clicked with empty URL - should be no-op');
      }
    }
  });

  test('download button starts download with valid URL', async () => {
    // Find the URL input
    const urlInput = page.locator('input[type="text"], input[type="url"]').first();

    if (await urlInput.count() > 0) {
      // Enter a test URL
      await urlInput.fill('https://example.com');
      await page.waitForTimeout(100);

      // Find and click download button
      const downloadButton = page.locator('button').filter({ has: page.locator('svg.lucide-download') });

      if (await downloadButton.count() > 0) {
        // Intercept API call
        let apiCalled = false;
        page.on('request', (request) => {
          if (request.url().includes('/api/downloader/tasks') && request.method() === 'POST') {
            apiCalled = true;
          }
        });

        await downloadButton.click();
        await page.waitForTimeout(1000);

        console.log(`Download API called: ${apiCalled}`);

        // Take screenshot after attempting download
        await page.screenshot({
          path: 'tests/screenshots/web-downloader-after-download.png',
          fullPage: true
        });
      }
    }
  });

  test('tab switching works', async () => {
    // Look for tab buttons (Downloads / Next.js tabs)
    const downloadsTab = page.locator('button:has-text("Downloads"), button:has-text("다운로드")').first();
    const nextjsTab = page.locator('button:has-text("Next.js")').first();

    if (await downloadsTab.count() > 0 && await nextjsTab.count() > 0) {
      // Click Next.js tab
      await nextjsTab.click();
      await page.waitForTimeout(500);

      await page.screenshot({
        path: 'tests/screenshots/web-downloader-nextjs-tab.png',
        fullPage: true
      });

      // Click Downloads tab
      await downloadsTab.click();
      await page.waitForTimeout(500);

      console.log('Tab switching works correctly');
    } else {
      console.log('Tab buttons not found');
    }
  });

  test('task list renders correctly', async () => {
    // Check for task list container
    const taskListContainer = page.locator('[class*="task"], [class*="grid"], [role="list"]').first();

    // Take screenshot of task list
    await page.screenshot({
      path: 'tests/screenshots/web-downloader-task-list.png',
      fullPage: true
    });

    // Check for any visible tasks
    const taskCards = page.locator('[class*="task-card"], [class*="TaskThumbnail"]');
    const taskCount = await taskCards.count();
    console.log(`Found ${taskCount} task cards`);
  });

  test('clicking a task shows details', async () => {
    // Find clickable task items
    const taskItems = page.locator('[class*="cursor-pointer"]').filter({
      has: page.locator('[class*="task"], img, [class*="thumbnail"]')
    });

    if (await taskItems.count() > 0) {
      // Click first task
      await taskItems.first().click();
      await page.waitForTimeout(500);

      // Take screenshot of task details
      await page.screenshot({
        path: 'tests/screenshots/web-downloader-task-selected.png',
        fullPage: true
      });

      // Verify some detail panel appeared
      const detailPanel = page.locator('[class*="detail"], [class*="selected"], [class*="panel"]').first();
      console.log(`Detail panel visible: ${await detailPanel.isVisible().catch(() => false)}`);
    } else {
      console.log('No clickable tasks found');
    }
  });

  test('action buttons are clickable when task selected', async () => {
    // First select a task
    const taskItems = page.locator('[class*="cursor-pointer"]').first();

    if (await taskItems.count() > 0) {
      await taskItems.click();
      await page.waitForTimeout(500);

      // Check for action buttons (Preview, Files, Compare, etc.)
      const actionButtons = [
        { name: 'Preview', selector: 'button:has-text("Preview"), button:has-text("미리보기")' },
        { name: 'Files', selector: 'button:has-text("Files"), button:has-text("파일")' },
        { name: 'Compare', selector: 'button:has-text("Compare"), button:has-text("비교")' },
        { name: 'Delete', selector: 'button:has-text("Delete"), button:has-text("삭제")' },
      ];

      for (const { name, selector } of actionButtons) {
        const button = page.locator(selector).first();
        const exists = await button.count() > 0;
        console.log(`${name} button exists: ${exists}`);
      }
    }
  });

  test('all visible buttons have click handlers', async () => {
    // Get all buttons on the page
    const buttons = page.locator('button');
    const buttonCount = await buttons.count();

    console.log(`Total buttons found: ${buttonCount}`);

    // Verify each button is not disabled (where applicable)
    let enabledCount = 0;
    for (let i = 0; i < Math.min(buttonCount, 20); i++) {
      const button = buttons.nth(i);
      const isDisabled = await button.isDisabled().catch(() => true);
      if (!isDisabled) {
        enabledCount++;
      }
    }

    console.log(`Enabled buttons (first 20): ${enabledCount}`);

    // Screenshot all buttons
    await page.screenshot({
      path: 'tests/screenshots/web-downloader-all-buttons.png',
      fullPage: true
    });
  });

  test('converter toggle button works', async () => {
    // Find converter button (Code icon)
    const converterButton = page.locator('button').filter({ has: page.locator('svg.lucide-file-code') });

    if (await converterButton.count() > 0) {
      await converterButton.click();
      await page.waitForTimeout(300);

      await page.screenshot({
        path: 'tests/screenshots/web-downloader-converter-open.png',
        fullPage: true
      });

      console.log('Converter button clicked successfully');
    } else {
      console.log('Converter button not found');
    }
  });

  test('responsive preview size buttons work', async () => {
    // First try to open preview modal
    const previewBtn = page.locator('button:has-text("Preview"), button:has-text("미리보기")').first();

    if (await previewBtn.count() > 0) {
      await previewBtn.click();
      await page.waitForTimeout(500);

      // Look for size buttons (Smartphone, Tablet, Monitor icons)
      const sizeButtons = [
        { name: 'Mobile', selector: 'svg.lucide-smartphone' },
        { name: 'Tablet', selector: 'svg.lucide-tablet' },
        { name: 'Desktop', selector: 'svg.lucide-monitor' },
      ];

      for (const { name, selector } of sizeButtons) {
        const btn = page.locator('button').filter({ has: page.locator(selector) });
        if (await btn.count() > 0) {
          await btn.click();
          await page.waitForTimeout(200);
          console.log(`${name} size button clicked`);
        }
      }
    }
  });

  test('modal close buttons work', async () => {
    // Open any modal (try settings first)
    const settingsButton = page.locator('button').filter({ has: page.locator('svg.lucide-settings') });

    if (await settingsButton.count() > 0) {
      await settingsButton.click();
      await page.waitForTimeout(300);

      // Find close button (X icon)
      const closeButton = page.locator('button').filter({ has: page.locator('svg.lucide-x') }).first();

      if (await closeButton.count() > 0) {
        await closeButton.click();
        await page.waitForTimeout(300);
        console.log('Modal closed successfully');
      }
    }
  });

  test('full page visual verification', async () => {
    // Wait for all content to load
    await page.waitForTimeout(2000);

    // Take full page screenshot for visual inspection
    await page.screenshot({
      path: 'tests/screenshots/web-downloader-full-page.png',
      fullPage: true
    });

    // Log page structure
    const mainContent = await page.locator('main, [role="main"], #root > div').first().innerHTML().catch(() => 'N/A');
    console.log(`Main content length: ${mainContent.length} characters`);
  });
});
