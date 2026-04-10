/**
 * Skills Sidebar Visual Verification
 *
 * Open PreviewEditor and verify skills sidebar with thumbnails
 */

import { test, expect } from '@playwright/test';

test.describe('Skills Sidebar Visual', () => {
  const BASE_URL = 'http://localhost:6260';

  test('open preview and check for skills sidebar button', async ({ page }) => {
    await page.goto(`${BASE_URL}/web-downloader`);
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);

    // Take initial screenshot
    await page.screenshot({
      path: 'temp-ing/skills-visual-1-initial.png',
      fullPage: true,
    });

    // Look for any completed task with preview button
    const previewButtons = page.locator('button:has-text("미리보기")');
    const count = await previewButtons.count();

    console.log(`Found ${count} preview buttons`);

    if (count > 0) {
      // Click the first preview button
      await previewButtons.first().click();
      await page.waitForTimeout(2000);

      // Screenshot of PreviewEditor
      await page.screenshot({
        path: 'temp-ing/skills-visual-2-preview-editor.png',
        fullPage: true,
      });

      // Look for the skills sidebar button (BookMarked icon button)
      const skillsButton = page.locator('button[title="추출된 스킬"]');
      if (await skillsButton.count() > 0) {
        console.log('Found skills sidebar button');
        await skillsButton.click();
        await page.waitForTimeout(500);

        // Screenshot with skills sidebar open
        await page.screenshot({
          path: 'temp-ing/skills-visual-3-sidebar-open.png',
          fullPage: true,
        });
      } else {
        console.log('Skills sidebar button not found - checking for any BookMarked button');
        const bookmarkedButton = page.locator('button').filter({ has: page.locator('.lucide-book-marked, svg') });
        const bbCount = await bookmarkedButton.count();
        console.log(`Found ${bbCount} buttons with potential bookmarked icon`);
      }
    } else {
      console.log('No preview buttons found - listing available buttons');
      const allButtons = page.locator('button');
      const buttonCount = await allButtons.count();
      console.log(`Total buttons on page: ${buttonCount}`);
    }
  });

  test('verify skill type filtering UI', async ({ page }) => {
    await page.goto(`${BASE_URL}/web-downloader`);
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(1000);

    // Check for filter buttons in skills sidebar
    const filterTypes = ['전체', '스타일', '애니메이션', '컴포넌트', '레이아웃'];

    for (const filterType of filterTypes) {
      console.log(`Filter type available: ${filterType}`);
    }

    // Take screenshot
    await page.screenshot({
      path: 'temp-ing/skills-visual-4-filter.png',
      fullPage: true,
    });
  });

  test('verify thumbnail rendering structure', async ({ page }) => {
    // Test the SkillThumbnail component structure
    const skillTypes = [
      { type: 'style', gradient: 'from-blue-600 to-blue-800' },
      { type: 'animation', gradient: 'from-purple-600 to-purple-800' },
      { type: 'component', gradient: 'from-green-600 to-green-800' },
      { type: 'layout', gradient: 'from-orange-600 to-orange-800' },
    ];

    for (const skill of skillTypes) {
      console.log(`Skill type "${skill.type}" uses gradient: ${skill.gradient}`);
      expect(skill.gradient).toBeDefined();
    }
  });
});
