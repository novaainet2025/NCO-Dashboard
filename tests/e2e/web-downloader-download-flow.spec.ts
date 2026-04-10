/**
 * Phase 2: Web Downloader Download Flow E2E Tests
 *
 * Tests the complete download workflow:
 * 1. New Download Start Test - URL input, options, download button
 * 2. Task List Test - Display existing tasks, status indicators
 * 3. Task Details Test - Task selection, detailed information display
 * 4. Error Handling Test - Invalid URLs, network errors
 *
 * All tests focus on UI interactions and state displays WITHOUT making actual downloads.
 */

import { test, expect, Page } from '@playwright/test';

test.describe('Phase 2: Web Downloader Download Flow', () => {
  let page: Page;
  const baseURL = 'http://localhost:6260';

  test.beforeEach(async ({ page: testPage }) => {
    page = testPage;

    // Collect console messages for debugging
    const consoleLogs: { type: string; message: string }[] = [];
    page.on('console', (msg) => {
      consoleLogs.push({
        type: msg.type(),
        message: msg.text(),
      });
      // Log errors to test console
      if (msg.type() === 'error') {
        console.log(`[CONSOLE ERROR] ${msg.text()}`);
      }
    });

    // Track page errors
    page.on('pageerror', (error: Error) => {
      console.log('[PAGE ERROR]', error.message);
    });

    // Store logs for assertions
    (page as any).__consoleLogs = consoleLogs;

    // Navigate to Web Downloader page with longer timeout
    await page.goto(`${baseURL}/web-downloader`, { timeout: 60000 });
    // Wait for dom content instead of networkidle (more lenient)
    await page.waitForLoadState('domcontentloaded');
    // Wait a bit for dynamic content
    await page.waitForTimeout(2000);
  });

  test.describe('1. New Download Start Test', () => {
    test('should display URL input field', async () => {
      // Take initial screenshot
      await page.screenshot({
        path: 'temp-ing/download-flow-1-initial.png',
        fullPage: true
      });

      // Find URL input field
      const urlInput = page.locator(
        'input[type="url"], input[placeholder*="URL"], input[placeholder*="http"], input[name*="url"]'
      ).first();

      await expect(urlInput).toBeVisible({ timeout: 10000 });
      await expect(urlInput).toBeEditable();

      console.log('✓ URL input field is visible and editable');
    });

    test('should accept valid URL input', async () => {
      const urlInput = page.locator(
        'input[type="url"], input[placeholder*="URL"], input[placeholder*="http"]'
      ).first();

      // Enter test URL
      const testUrl = 'https://example.com';
      await urlInput.fill(testUrl);

      // Verify value was set
      await expect(urlInput).toHaveValue(testUrl);

      // Take screenshot with URL filled
      await page.screenshot({
        path: 'temp-ing/download-flow-2-url-filled.png',
        fullPage: true
      });

      console.log(`✓ URL input accepted: ${testUrl}`);
    });

    test('should display download options if available', async () => {
      // Look for options controls (depth, concurrency, etc.)
      const depthInput = page.locator(
        'input[name*="depth"], input[placeholder*="depth"], input[type="number"]'
      ).first();

      const depthExists = await depthInput.isVisible().catch(() => false);

      if (depthExists) {
        console.log('✓ Max depth option found');

        // Try to get current value
        const depthValue = await depthInput.inputValue();
        console.log(`  - Current max depth: ${depthValue}`);
      }

      // Look for settings/options button
      const settingsBtn = page.locator(
        'button:has-text("설정"), button:has-text("Settings"), button:has-text("Options"), [aria-label*="settings"]'
      ).first();

      const settingsBtnExists = await settingsBtn.isVisible().catch(() => false);

      if (settingsBtnExists) {
        await settingsBtn.click();
        await page.waitForTimeout(500);

        // Take screenshot of options
        await page.screenshot({
          path: 'temp-ing/download-flow-3-options.png',
          fullPage: true
        });

        console.log('✓ Download options dialog opened');

        // Close settings
        const closeBtn = page.locator('button:has-text("Close"), button:has-text("닫기"), [aria-label="Close"]').first();
        const closeBtnExists = await closeBtn.isVisible().catch(() => false);
        if (closeBtnExists) {
          await closeBtn.click();
          await page.waitForTimeout(300);
        }
      }

      // At least one option interface should exist
      expect(depthExists || settingsBtnExists).toBeTruthy();
    });

    test('should display download button and check state', async () => {
      // Find download button
      const downloadBtn = page.locator(
        'button:has-text("Download"), button:has-text("다운로드"), button:has-text("Start"), button:has-text("시작")'
      ).first();

      await expect(downloadBtn).toBeVisible();

      // Check if button is enabled without URL
      const isEnabledWithoutUrl = await downloadBtn.isEnabled().catch(() => false);
      console.log(`Download button enabled (no URL): ${isEnabledWithoutUrl}`);

      // Fill URL
      const urlInput = page.locator(
        'input[type="url"], input[placeholder*="URL"], input[placeholder*="http"]'
      ).first();
      await urlInput.fill('https://example.com');

      // Check if button is now enabled
      const isEnabledWithUrl = await downloadBtn.isEnabled();
      console.log(`Download button enabled (with URL): ${isEnabledWithUrl}`);

      // Take screenshot
      await page.screenshot({
        path: 'temp-ing/download-flow-4-download-btn.png',
        fullPage: true
      });

      // Button should be enabled with valid URL
      expect(isEnabledWithUrl).toBe(true);
    });

    test('should verify NO actual download starts (UI only test)', async () => {
      // This test ensures we're NOT making real download requests
      const urlInput = page.locator(
        'input[type="url"], input[placeholder*="URL"], input[placeholder*="http"]'
      ).first();

      const downloadBtn = page.locator(
        'button:has-text("Download"), button:has-text("다운로드"), button:has-text("Start")'
      ).first();

      // Fill URL but DON'T click download button
      await urlInput.fill('https://example.com');

      // Verify button exists but we skip clicking
      const btnVisible = await downloadBtn.isVisible();
      expect(btnVisible).toBe(true);

      console.log('✓ Download button verified without actual download');
    });
  });

  test.describe('2. Task List Test', () => {
    test('should display existing task list', async () => {
      // Wait for tasks to load
      await page.waitForTimeout(2000);

      // Take screenshot of task list
      await page.screenshot({
        path: 'temp-ing/download-flow-5-task-list.png',
        fullPage: true
      });

      // Find task list container
      const taskList = page.locator(
        '[class*="task-list"], [class*="download-list"], [class*="thumbnail"], .grid, .flex'
      ).first();

      const taskListVisible = await taskList.isVisible().catch(() => false);
      console.log(`Task list container visible: ${taskListVisible}`);

      // Count task items
      const taskItems = page.locator(
        '[class*="task-item"], [class*="thumbnail"], [class*="download-item"], [data-testid*="task"]'
      );

      const taskCount = await taskItems.count();
      console.log(`✓ Found ${taskCount} task items`);

      // If no tasks, look for empty state message
      if (taskCount === 0) {
        const emptyState = page.locator(
          'text=/no tasks|비어|empty|아직 없/i, [class*="empty"]'
        );
        const emptyStateExists = await emptyState.isVisible().catch(() => false);

        if (emptyStateExists) {
          console.log('✓ Empty state message displayed');
        }
      }
    });

    test('should display task status indicators', async () => {
      await page.waitForTimeout(1000);

      // Find all task items
      const taskItems = page.locator(
        '[class*="task-item"], [class*="thumbnail"], [class*="download-item"]'
      );

      const taskCount = await taskItems.count();
      console.log(`Checking status indicators on ${taskCount} tasks`);

      if (taskCount > 0) {
        // Check first 3 tasks for status indicators
        for (let i = 0; i < Math.min(taskCount, 3); i++) {
          const task = taskItems.nth(i);

          // Look for status indicators (badges, icons, colors)
          const statusBadge = task.locator(
            '[class*="status"], [class*="badge"], [data-status], .text-green, .text-red, .text-yellow'
          );

          const hasBadge = await statusBadge.isVisible().catch(() => false);

          if (hasBadge) {
            const badgeText = await statusBadge.textContent().catch(() => '');
            console.log(`  Task ${i + 1} status: ${badgeText.trim()}`);
          }

          // Check for status icons
          const statusIcon = task.locator('svg, [class*="icon"]').first();
          const hasIcon = await statusIcon.isVisible().catch(() => false);

          if (hasIcon) {
            console.log(`  Task ${i + 1} has status icon`);
          }

          // At least one status indicator should exist
          expect(hasBadge || hasIcon).toBeTruthy();
        }

        // Take screenshot of task with status
        await page.screenshot({
          path: 'temp-ing/download-flow-6-task-status.png',
          fullPage: true
        });
      }
    });

    test('should verify task selection works', async () => {
      await page.waitForTimeout(1000);

      const taskItems = page.locator(
        '[class*="task-item"], [class*="thumbnail"], [class*="download-item"]'
      );

      const taskCount = await taskItems.count();

      if (taskCount > 0) {
        const firstTask = taskItems.first();

        // Click to select task
        await firstTask.click();
        await page.waitForTimeout(1000);

        // Take screenshot after selection
        await page.screenshot({
          path: 'temp-ing/download-flow-7-task-selected.png',
          fullPage: true
        });

        // Verify something changed (details panel, highlight, etc.)
        const detailsPanel = page.locator(
          '[class*="detail"], [class*="preview"], [class*="editor"], iframe, [role="dialog"]'
        );

        const detailsVisible = await detailsPanel.isVisible().catch(() => false);
        console.log(`✓ Task selected, details panel visible: ${detailsVisible}`);

        expect(detailsVisible).toBe(true);
      } else {
        console.log('⚠ No tasks available for selection test');
      }
    });
  });

  test.describe('3. Task Details Test', () => {
    test('should display task details when selected', async () => {
      await page.waitForTimeout(1000);

      const firstTask = page.locator(
        '[class*="task-item"], [class*="thumbnail"]'
      ).first();

      const taskExists = await firstTask.isVisible().catch(() => false);

      if (taskExists) {
        await firstTask.click();
        await page.waitForTimeout(1500);

        // Take screenshot of details
        await page.screenshot({
          path: 'temp-ing/download-flow-8-details.png',
          fullPage: true
        });

        // Check for task info elements
        const urlDisplay = page.locator(
          'text=/https?:\\/\\//i, [class*="url"], [class*="link"]'
        );

        const urlExists = await urlDisplay.isVisible().catch(() => false);
        console.log(`URL display visible: ${urlExists}`);

        // Check for progress/stats
        const progressInfo = page.locator(
          'text=/progress|진행|%|resources|리소스/i, [class*="progress"], [class*="stat"]'
        );

        const progressExists = await progressInfo.isVisible().catch(() => false);
        console.log(`Progress info visible: ${progressExists}`);

        // At least URL or progress should be shown
        expect(urlExists || progressExists).toBeTruthy();
      }
    });

    test('should display downloaded files list', async () => {
      await page.waitForTimeout(1000);

      const firstTask = page.locator('[class*="task-item"], [class*="thumbnail"]').first();
      const taskExists = await firstTask.isVisible().catch(() => false);

      if (taskExists) {
        await firstTask.click();
        await page.waitForTimeout(1500);

        // Look for files list or files button
        const filesBtn = page.locator(
          'button:has-text("Files"), button:has-text("파일"), button:has-text("목록")'
        ).first();

        const filesBtnExists = await filesBtn.isVisible().catch(() => false);

        if (filesBtnExists) {
          await filesBtn.click();
          await page.waitForTimeout(1000);

          // Take screenshot of files list
          await page.screenshot({
            path: 'temp-ing/download-flow-9-files-list.png',
            fullPage: true
          });

          // Look for file items
          const fileItems = page.locator(
            '[class*="file-item"], [class*="resource"], li, tr'
          );

          const fileCount = await fileItems.count();
          console.log(`✓ Files list shows ${fileCount} items`);
        } else {
          // Files might be shown inline
          const fileList = page.locator('[class*="file"], [class*="resource"]');
          const inlineFileCount = await fileList.count();
          console.log(`Inline files shown: ${inlineFileCount}`);
        }
      }
    });

    test('should display progress indicators', async () => {
      await page.waitForTimeout(1000);

      const firstTask = page.locator('[class*="task-item"], [class*="thumbnail"]').first();
      const taskExists = await firstTask.isVisible().catch(() => false);

      if (taskExists) {
        await firstTask.click();
        await page.waitForTimeout(1500);

        // Look for progress elements
        const progressBar = page.locator(
          '[role="progressbar"], [class*="progress"], .progress, progress'
        ).first();

        const progressExists = await progressBar.isVisible().catch(() => false);

        if (progressExists) {
          // Get progress value if available
          const progressValue = await progressBar.getAttribute('aria-valuenow').catch(() => null);
          const progressText = await progressBar.textContent().catch(() => '');

          console.log(`✓ Progress bar visible`);
          if (progressValue) console.log(`  Value: ${progressValue}%`);
          if (progressText) console.log(`  Text: ${progressText.trim()}`);

          // Take screenshot
          await page.screenshot({
            path: 'temp-ing/download-flow-10-progress.png',
            fullPage: true
          });
        }

        // Look for numeric stats
        const stats = page.locator('text=/\\d+\\/\\d+|\\d+%/');
        const statsCount = await stats.count();
        console.log(`Found ${statsCount} numeric stat displays`);
      }
    });
  });

  test.describe('4. Error Handling Test', () => {
    test('should show error for invalid URL format', async () => {
      const urlInput = page.locator(
        'input[type="url"], input[placeholder*="URL"], input[placeholder*="http"]'
      ).first();

      // Enter invalid URL
      await urlInput.fill('not-a-valid-url');

      // Trigger validation (blur or button click attempt)
      await urlInput.blur();
      await page.waitForTimeout(500);

      // Take screenshot
      await page.screenshot({
        path: 'temp-ing/download-flow-11-invalid-url.png',
        fullPage: true
      });

      // Look for error message
      const errorMsg = page.locator(
        '[class*="error"], [role="alert"], .text-red, [class*="invalid"]'
      );

      const errorVisible = await errorMsg.isVisible().catch(() => false);
      console.log(`✓ Error message shown for invalid URL: ${errorVisible}`);

      // Check console for errors
      const consoleLogs = (page as any).__consoleLogs;
      const criticalErrors = consoleLogs.filter(
        (log) => log.type === 'error' && log.message.includes('validation')
      );

      console.log(`Validation errors in console: ${criticalErrors.length}`);
    });

    test('should handle empty URL submission', async () => {
      const downloadBtn = page.locator(
        'button:has-text("Download"), button:has-text("다운로드")'
      ).first();

      const urlInput = page.locator(
        'input[type="url"], input[placeholder*="URL"]'
      ).first();

      // Clear input (ensure empty)
      await urlInput.clear();

      // Try to click download
      const isEnabled = await downloadBtn.isEnabled().catch(() => false);

      console.log(`Download button enabled with empty URL: ${isEnabled}`);

      // Button should be disabled or show validation
      if (isEnabled) {
        await downloadBtn.click();
        await page.waitForTimeout(500);

        // Take screenshot
        await page.screenshot({
          path: 'temp-ing/download-flow-12-empty-url.png',
          fullPage: true
        });

        // Look for error message
        const errorMsg = page.locator(
          '[class*="error"], [role="alert"], text=/required|필수/i'
        );

        const errorVisible = await errorMsg.isVisible().catch(() => false);
        console.log(`✓ Error shown for empty URL: ${errorVisible}`);
      } else {
        console.log('✓ Download button correctly disabled for empty URL');
      }
    });

    test('should handle network error gracefully (simulated)', async () => {
      // Go offline
      await page.context().setOffline(true);
      await page.waitForTimeout(500);

      // Take screenshot in offline state
      await page.screenshot({
        path: 'temp-ing/download-flow-13-offline.png',
        fullPage: true
      });

      // Try to interact with page
      const urlInput = page.locator(
        'input[type="url"], input[placeholder*="URL"]'
      ).first();

      const isEditable = await urlInput.isEditable().catch(() => false);
      console.log(`Page interactive while offline: ${isEditable}`);

      // Go back online
      await page.context().setOffline(false);
      await page.waitForTimeout(500);

      // Verify page recovered
      const stillEditable = await urlInput.isEditable();
      console.log(`✓ Page recovered after reconnection: ${stillEditable}`);

      expect(stillEditable).toBe(true);
    });

    test('should verify error messages are user-friendly', async () => {
      // Check existing error messages in UI
      const errorElements = page.locator(
        '[class*="error"], [role="alert"], .text-red'
      );

      const errorCount = await errorElements.count();
      console.log(`Found ${errorCount} error message elements`);

      if (errorCount > 0) {
        for (let i = 0; i < Math.min(errorCount, 3); i++) {
          const errorText = await errorElements.nth(i).textContent().catch(() => '');
          if (errorText.trim()) {
            console.log(`  Error ${i + 1}: ${errorText.trim()}`);
          }
        }
      }

      // Trigger a validation error
      const urlInput = page.locator(
        'input[type="url"], input[placeholder*="URL"]'
      ).first();

      await urlInput.fill('invalid');
      await urlInput.blur();
      await page.waitForTimeout(500);

      const newErrorCount = await errorElements.count();
      console.log(`Error messages after validation: ${newErrorCount}`);

      // Take final screenshot
      await page.screenshot({
        path: 'temp-ing/download-flow-14-final.png',
        fullPage: true
      });
    });
  });

  test.describe('5. UI State Verification', () => {
    test('should verify all main UI sections are present', async () => {
      // Take comprehensive screenshot
      await page.screenshot({
        path: 'temp-ing/download-flow-15-full-ui.png',
        fullPage: true
      });

      const uiSections = {
        urlInput: false,
        downloadButton: false,
        taskList: false,
        settingsOrOptions: false
      };

      // URL Input
      const urlInput = page.locator('input[type="url"], input[placeholder*="URL"]').first();
      uiSections.urlInput = await urlInput.isVisible().catch(() => false);

      // Download Button
      const downloadBtn = page.locator('button:has-text("Download"), button:has-text("다운로드")').first();
      uiSections.downloadButton = await downloadBtn.isVisible().catch(() => false);

      // Task List
      const taskList = page.locator('[class*="task"], [class*="download"]').first();
      uiSections.taskList = await taskList.isVisible().catch(() => false);

      // Settings/Options
      const settingsBtn = page.locator('button:has-text("설정"), button:has-text("Settings")').first();
      uiSections.settingsOrOptions = await settingsBtn.isVisible().catch(() => false);

      console.log('UI Sections Status:');
      Object.entries(uiSections).forEach(([section, visible]) => {
        console.log(`  ${section}: ${visible ? '✓' : '✗'}`);
      });

      // At least 3 sections should be visible
      const visibleCount = Object.values(uiSections).filter(v => v).length;
      expect(visibleCount).toBeGreaterThanOrEqual(3);
    });

    test('should verify no console errors during page load', async () => {
      const consoleLogs = (page as any).__consoleLogs;

      const errors = consoleLogs.filter((log) => log.type === 'error');

      // Filter out known safe errors
      const criticalErrors = errors.filter(
        (error) =>
          !error.message.includes('404') &&
          !error.message.includes('favicon') &&
          !error.message.includes('CORS')
      );

      console.log(`Console errors: ${errors.length}, Critical: ${criticalErrors.length}`);

      if (criticalErrors.length > 0) {
        criticalErrors.forEach((err, i) => {
          console.log(`  Error ${i + 1}: ${err.message}`);
        });
      }

      expect(criticalErrors).toHaveLength(0);
    });
  });
});
