import { test, expect } from '@playwright/test';

test.describe('Web Downloader Icon Features', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('http://localhost:6260/web-downloader');
    await page.waitForLoadState('networkidle');
    // Wait for tasks to load
    await page.waitForTimeout(2000);
  });

  test('should display icon toolbar for completed tasks', async ({ page }) => {
    // Find a completed task
    const taskItem = page.locator('[class*="task-item"], [class*="border-border"]').first();

    // Check if there are any tasks
    const taskCount = await taskItem.count();
    console.log(`Found ${taskCount} tasks`);

    if (taskCount > 0) {
      // Hover over the task to show action icons
      await taskItem.hover();
      await page.waitForTimeout(500);

      // Take screenshot of the icon bar
      await page.screenshot({ path: 'temp-ing/icon-toolbar-hover.png' });
      console.log('Screenshot saved: icon-toolbar-hover.png');
    }
  });

  test('should check thumbnail generation', async ({ page }) => {
    // Look for tasks with and without thumbnails
    const thumbnails = page.locator('img[alt="Page preview"]');
    const placeholders = page.locator('[class*="ImageOff"], [class*="Globe"]');

    const thumbCount = await thumbnails.count();
    const placeholderCount = await placeholders.count();

    console.log(`Thumbnails found: ${thumbCount}`);
    console.log(`Placeholders found: ${placeholderCount}`);

    // Take screenshot of the task list
    await page.screenshot({ path: 'temp-ing/thumbnail-check.png', fullPage: true });
  });

  test('should verify all icon actions work', async ({ page }) => {
    // Click on the first completed task to select it
    const completedTask = page.locator('text=completed - 100%').first();

    if ((await completedTask.count()) > 0) {
      await completedTask.click();
      await page.waitForTimeout(1000);

      // Take screenshot of selected task with icons
      await page.screenshot({ path: 'temp-ing/selected-task-icons.png' });

      // Check for icon buttons
      const iconButtons = await page
        .locator('button')
        .filter({ has: page.locator('svg') })
        .count();
      console.log(`Icon buttons visible: ${iconButtons}`);

      // List all button titles
      const buttons = page.locator('button[title]');
      const buttonCount = await buttons.count();
      for (let i = 0; i < buttonCount; i++) {
        const title = await buttons.nth(i).getAttribute('title');
        if (title) {
          console.log(`Button: ${title}`);
        }
      }
    }
  });

  test('should test preview button functionality', async ({ page }) => {
    // Find and click the preview (eye) button
    const previewButton = page
      .locator('button[title*="미리보기"], button[title*="Preview"]')
      .first();

    if ((await previewButton.count()) > 0) {
      await previewButton.click();
      await page.waitForTimeout(2000);

      // Check if preview modal opened
      const modal = page.locator('[class*="fixed"][class*="inset-0"]');
      const modalVisible = await modal.isVisible();
      console.log(`Preview modal visible: ${modalVisible}`);

      await page.screenshot({ path: 'temp-ing/preview-modal.png' });

      // Close modal if open
      if (modalVisible) {
        await page.keyboard.press('Escape');
      }
    } else {
      console.log('Preview button not found');
    }
  });

  test('should test folder open button', async ({ page }) => {
    // Find the folder open button
    const folderButton = page.locator('button[title*="폴더"], button[title*="Folder"]').first();

    if ((await folderButton.count()) > 0) {
      console.log('Folder button found');
      const isEnabled = await folderButton.isEnabled();
      console.log(`Folder button enabled: ${isEnabled}`);
    }
  });

  test('should test comparison button', async ({ page }) => {
    // Find the comparison button
    const compareButton = page.locator('button[title*="비교"], button[title*="Compare"]').first();

    if ((await compareButton.count()) > 0) {
      console.log('Compare button found');
      await compareButton.click();
      await page.waitForTimeout(2000);

      await page.screenshot({ path: 'temp-ing/comparison-view.png' });
    }
  });

  test('should check all quick action icons in task row', async ({ page }) => {
    // Select a completed task first
    const taskRow = page.locator('[class*="group"]').filter({ hasText: 'completed' }).first();

    if ((await taskRow.count()) > 0) {
      await taskRow.hover();
      await page.waitForTimeout(500);

      // Get all buttons within the task row
      const actionButtons = taskRow.locator('button');
      const count = await actionButtons.count();

      console.log(`\nQuick action buttons in task row: ${count}`);

      for (let i = 0; i < count; i++) {
        const btn = actionButtons.nth(i);
        const title = await btn.getAttribute('title');
        const classAttr = await btn.getAttribute('class');
        const isVisible = await btn.isVisible();
        console.log(`  Button ${i + 1}: title="${title}", visible=${isVisible}`);
      }

      await page.screenshot({ path: 'temp-ing/quick-actions-row.png' });
    }
  });
});
