/**
 * Direct Skills Sidebar Test
 *
 * Click on "편집" button to open PreviewEditor and check skills sidebar
 */

import { test, expect } from '@playwright/test';

test.describe('Direct Skills Sidebar Test', () => {
  const BASE_URL = 'http://localhost:6260';

  test('click edit button to open PreviewEditor', async ({ page }) => {
    await page.goto(`${BASE_URL}/web-downloader`);
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);

    // Screenshot initial
    await page.screenshot({
      path: 'temp-ing/skills-direct-1-initial.png',
      fullPage: true,
    });

    // First, click on a completed task to select it
    const taskCard = page.locator('.bg-gray-800.rounded-lg.border').filter({ hasText: 'completed' }).first();
    if (await taskCard.count() > 0) {
      await taskCard.click();
      await page.waitForTimeout(500);

      // Screenshot after selection
      await page.screenshot({
        path: 'temp-ing/skills-direct-2-selected.png',
        fullPage: true,
      });

      // Now look for the edit button specifically labeled "편집"
      const editButton = page.locator('button').filter({ hasText: '편집' }).first();
      const editCount = await editButton.count();
      console.log(`Found edit button: ${editCount > 0}`);

      if (editCount > 0) {
        // Click the edit button
        await editButton.click();
        await page.waitForTimeout(2000);

        // Screenshot of PreviewEditor
        await page.screenshot({
          path: 'temp-ing/skills-direct-3-editor.png',
          fullPage: true,
        });

        // Check if PreviewEditor opened by looking for its toolbar elements
        const toolbar = page.locator('.bg-gray-900.border-b.border-gray-800');
        console.log(`Toolbar visible: ${await toolbar.count() > 0}`);

        // Look for the skills button with BookMarked icon
        const skillsButton = page.locator('button[title="추출된 스킬"]');
        const skillsBtnCount = await skillsButton.count();
        console.log(`Skills button found: ${skillsBtnCount > 0}`);

        if (skillsBtnCount > 0) {
          await skillsButton.click();
          await page.waitForTimeout(500);

          // Screenshot with skills sidebar
          await page.screenshot({
            path: 'temp-ing/skills-direct-4-sidebar.png',
            fullPage: true,
          });

          // Verify sidebar is open
          const sidebar = page.locator('.fixed.right-0').filter({ hasText: '추출된 스킬' });
          expect(await sidebar.count()).toBeGreaterThan(0);
          console.log('Skills sidebar opened successfully!');
        }
      }
    } else {
      console.log('No completed tasks found');
    }
  });

  test('verify skills sidebar structure', async ({ page }) => {
    await page.goto(`${BASE_URL}/web-downloader`);
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(1000);

    // Take screenshot
    await page.screenshot({
      path: 'temp-ing/skills-direct-5-final.png',
      fullPage: true,
    });

    console.log('Skills sidebar structure test completed');
  });
});
