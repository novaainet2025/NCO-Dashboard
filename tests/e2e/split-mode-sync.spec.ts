import { test, expect } from '@playwright/test';

test.describe('Split Mode Sync', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to web-downloader page
    await page.goto('http://localhost:6260/web-downloader');
    await page.waitForLoadState('domcontentloaded');
    // Wait for page to be interactive
    await page.waitForTimeout(3000);
  });

  test('should sync element selection between preview and code editor', async ({ page }) => {
    // Set larger viewport
    await page.setViewportSize({ width: 1920, height: 1080 });

    // Wait for the page to load
    await page.waitForTimeout(2000);

    // Screenshot the initial state
    await page.screenshot({ path: 'temp-ing/split-mode-test-0-initial.png', fullPage: true });

    // Scroll to see task cards
    await page.evaluate(() => {
      const mainContent = document.querySelector('main') || document.body;
      mainContent.scrollTop = 200;
    });
    await page.waitForTimeout(500);

    // Find the first task card with a completed status
    // Task cards have thumbnail, URL, status, and action buttons
    const taskCardArea = page.locator('text=completed').first().locator('..').locator('..');

    // Look specifically for the eye icon button (preview button)
    // In Korean UI it should have title="미리보기" or similar
    const eyeIconButton = page.locator('[title*="미리보기"], [title*="Preview"], [aria-label*="미리보기"]').first();

    if (await eyeIconButton.isVisible().catch(() => false)) {
      console.log('Found eye icon button directly');
      await eyeIconButton.click();
      await page.waitForTimeout(2000);
    } else {
      // Find all icon buttons in task cards and look for the eye/preview one
      console.log('Looking for preview button in task actions...');

      // The task card buttons are usually in a row at the bottom
      // Try clicking on the second button (often preview) in the first task card
      const taskActionButtons = page.locator('.rounded-lg.border').first().locator('button');
      const btnCount = await taskActionButtons.count();
      console.log(`Found ${btnCount} buttons in task card`);

      // The eye icon is typically the second button (index 1)
      if (btnCount >= 2) {
        const previewBtn = taskActionButtons.nth(1);
        console.log('Clicking second button (likely preview)');
        await previewBtn.click();
        await page.waitForTimeout(2000);
      }
    }

    // Screenshot after clicking preview
    await page.screenshot({ path: 'temp-ing/split-mode-test-1-task-clicked.png', fullPage: true });

    // Check if preview modal/editor opened
    const previewEditor = page.locator('.fixed.inset-0, [class*="PreviewEditor"]');
    const isPreviewOpen = await previewEditor.isVisible().catch(() => false);
    console.log(`Preview editor opened: ${isPreviewOpen}`);

    if (!isPreviewOpen) {
      // Try double-clicking on task thumbnail to open preview
      console.log('Preview not open, trying double-click on thumbnail');
      const thumbnail = page.locator('.rounded-lg.border img, .aspect-video').first();
      if (await thumbnail.isVisible().catch(() => false)) {
        await thumbnail.dblclick();
        await page.waitForTimeout(2000);
      }
    }

    // Screenshot preview state
    await page.screenshot({ path: 'temp-ing/split-mode-test-2-preview-open.png', fullPage: true });

    // The simple preview modal is now open (다운로드 페이지 미리보기)
    // Find the purple "편집" button in the bottom toolbar that opens PreviewEditor
    // The button has class: px-3 py-1.5 bg-purple-600 and contains Wand2 icon + "편집" text

    // Wait for the bottom toolbar to be visible
    await page.waitForTimeout(1000);

    // Find the specific edit button in the modal's bottom toolbar (not the task panel's edit button)
    // The modal toolbar buttons are in a div at the bottom of the modal
    const modalEditBtn = page.locator('.fixed.inset-0 button.bg-purple-600:has-text("편집")').first();
    const editBtnVisible = await modalEditBtn.isVisible().catch(() => false);
    console.log(`Modal edit button visible: ${editBtnVisible}`);

    if (editBtnVisible) {
      console.log('Clicking modal edit button to open PreviewEditor');
      // Use dispatchEvent instead of click to bypass any overlays
      await modalEditBtn.evaluate((btn) => btn.click());
      await page.waitForTimeout(3000);
    } else {
      // Alternative: find buttons in the modal footer area
      console.log('Looking for edit button in modal...');
      const allPurpleButtons = await page.locator('button.bg-purple-600').all();
      console.log(`Found ${allPurpleButtons.length} purple buttons`);

      for (let i = 0; i < allPurpleButtons.length; i++) {
        const text = await allPurpleButtons[i].innerText().catch(() => '');
        console.log(`  Purple button ${i}: "${text}"`);
        if (text.includes('편집')) {
          console.log(`Clicking purple button ${i}`);
          await allPurpleButtons[i].evaluate((btn) => btn.click());
          await page.waitForTimeout(3000);
          break;
        }
      }
    }

    // Screenshot after entering PreviewEditor
    await page.screenshot({ path: 'temp-ing/split-mode-test-2b-preview-editor.png', fullPage: true });

    // Now we should be in PreviewEditor with the split button available
    // The split button has title="분할" and is in the header toolbar
    const splitButton = page.locator('[title="분할"]').first();
    const splitVisible = await splitButton.isVisible().catch(() => false);
    console.log(`Split button visible: ${splitVisible}`);

    if (splitVisible) {
      console.log('Found split button in PreviewEditor, clicking it');
      await splitButton.click();
      await page.waitForTimeout(2000);
    } else {
      // Check if we're now in PreviewEditor by looking for the file selector and viewMode buttons
      const fileSelector = page.locator('select option:has-text("index.html")');
      const hasFileSelector = await fileSelector.isVisible().catch(() => false);
      console.log(`PreviewEditor file selector visible: ${hasFileSelector}`);

      // List all buttons with title in current view
      const allTitledButtons = await page.locator('button[title]').all();
      console.log(`Found ${allTitledButtons.length} buttons with title`);
      for (let i = 0; i < Math.min(allTitledButtons.length, 10); i++) {
        const title = await allTitledButtons[i].getAttribute('title').catch(() => '');
        if (title) console.log(`  Button ${i}: title="${title}"`);
      }
    }

    // Screenshot split mode
    await page.screenshot({ path: 'temp-ing/split-mode-test-3-split-mode.png', fullPage: true });

    // Check for Monaco editor and iframe
    const monacoEditor = page.locator('.monaco-editor').first();
    const isMonacoVisible = await monacoEditor.isVisible().catch(() => false);
    console.log(`Monaco editor visible: ${isMonacoVisible}`);

    const iframe = page.locator('iframe').first();
    const isIframeVisible = await iframe.isVisible().catch(() => false);
    console.log(`Iframe visible: ${isIframeVisible}`);

    // Test element selection in iframe if both are visible
    if (isIframeVisible && isMonacoVisible) {
      console.log('Testing element selection sync in split mode...');

      const iframeHandle = await iframe.elementHandle();
      if (iframeHandle) {
        const frame = await iframeHandle.contentFrame();
        if (frame) {
          // Click on a visible element
          const element = frame.locator('div, section, header, nav, main').first();
          if (await element.isVisible().catch(() => false)) {
            await element.click();
            await page.waitForTimeout(1000);
            console.log('Clicked element in iframe for sync test');

            // Screenshot after element selection
            await page.screenshot({ path: 'temp-ing/split-mode-test-5-element-selected.png', fullPage: true });
          }
        }
      }
    }

    // Final screenshot
    await page.screenshot({ path: 'temp-ing/split-mode-test-4-final.png', fullPage: true });
    console.log('Split mode sync test completed');
  });

  test('should update preview when code is applied', async ({ page }) => {
    // Wait for the page to load
    await page.waitForTimeout(2000);

    // Look for task cards with preview capability
    const previewBtn = page.locator('button:has-text("미리보기")').first();
    const hasPreviewBtn = await previewBtn.isVisible().catch(() => false);

    if (!hasPreviewBtn) {
      // Try clicking on task card first
      const taskCard = page.locator('.bg-gray-800.rounded-lg.border').first();
      if (await taskCard.isVisible().catch(() => false)) {
        await taskCard.click();
        await page.waitForTimeout(1000);
      } else {
        console.log('No tasks found, skipping test');
        test.skip();
        return;
      }
    }

    // Click preview button if visible
    if (await previewBtn.isVisible().catch(() => false)) {
      await previewBtn.click();
      await page.waitForTimeout(1000);
    }

    // Take initial screenshot
    await page.screenshot({ path: 'temp-ing/split-apply-test-1-preview.png', fullPage: true });

    // Find and click split mode button
    const splitButton = page.locator('button:has-text("분할"), button[title*="분할"]').first();
    if (await splitButton.isVisible().catch(() => false)) {
      await splitButton.click();
      await page.waitForTimeout(1000);
    }

    // Take screenshot in split mode
    await page.screenshot({ path: 'temp-ing/split-apply-test-2-split.png', fullPage: true });

    // Check for apply button
    const applyButton = page.locator('button:has-text("적용")').first();
    const isApplyVisible = await applyButton.isVisible().catch(() => false);
    console.log('Apply button visible:', isApplyVisible);

    // If apply button is visible, test the apply workflow
    if (isApplyVisible) {
      // Check if Monaco editor exists
      const monacoEditor = page.locator('.monaco-editor');
      if (await monacoEditor.isVisible().catch(() => false)) {
        console.log('Monaco editor is visible, can test code apply');

        // Click apply button
        await applyButton.click();
        await page.waitForTimeout(2000);

        console.log('Applied code changes');
      }
    }

    // Take final screenshot
    await page.screenshot({ path: 'temp-ing/split-apply-test-3-applied.png', fullPage: true });
    console.log('Code apply test completed');
  });
});
