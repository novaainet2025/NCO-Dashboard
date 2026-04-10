/**
 * Complete Property Panel Verification
 *
 * Open PreviewEditor, select style mode, click element, verify PropertyPanel
 */

import { test, expect } from '@playwright/test';

test.describe('Property Panel Complete Test', () => {
  const BASE_URL = 'http://localhost:6260';

  test('verify PropertyPanel with style mode', async ({ page }) => {
    await page.goto(`${BASE_URL}/web-downloader`);
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);

    // Click on a completed task
    const taskCard = page.locator('.bg-gray-800.rounded-lg.border').filter({ hasText: 'completed' }).first();
    await taskCard.click();
    await page.waitForTimeout(500);

    // Click edit button
    const editButton = page.locator('button').filter({ hasText: '편집' }).first();
    await editButton.click();
    await page.waitForTimeout(2000);

    // Take screenshot of editor
    await page.screenshot({
      path: 'temp-ing/prop-complete-1-editor.png',
      fullPage: true,
    });

    // Find and click the style mode button (Palette icon)
    // Look for the button with Palette icon in the toolbar
    const modeButtons = page.locator('.bg-gray-800.rounded.p-0\\.5 button');
    const styleButton = modeButtons.nth(3); // 0:select, 1:text, 2:image, 3:style, 4:animation
    await styleButton.click();
    await page.waitForTimeout(300);

    // Screenshot after selecting style mode
    await page.screenshot({
      path: 'temp-ing/prop-complete-2-style-mode.png',
      fullPage: true,
    });

    // Now click on an element in the page to select it
    // Try clicking directly on the iframe content
    const iframe = page.frameLocator('iframe[title="Page Preview"]');

    // Wait for iframe to be ready
    await page.waitForTimeout(1000);

    // Try to select a heading element
    try {
      const heading = iframe.locator('h1, h2, span').first();
      await heading.click({ force: true, timeout: 5000 });
      await page.waitForTimeout(1000);
    } catch (e) {
      console.log('Could not click iframe element, trying parent click');
      // Try clicking in the preview area
      const previewArea = page.locator('.bg-white.relative').first();
      await previewArea.click({ position: { x: 400, y: 200 } });
      await page.waitForTimeout(1000);
    }

    // Screenshot after element selection
    await page.screenshot({
      path: 'temp-ing/prop-complete-3-element-selected.png',
      fullPage: true,
    });

    // Check if PropertyPanel is visible
    const propertyPanel = page.locator('text=Properties');
    const isPanelVisible = await propertyPanel.count() > 0;
    console.log(`PropertyPanel visible: ${isPanelVisible}`);

    // Check for tab buttons
    const layoutTab = page.locator('button:text-is("Layout")');
    const styleTab = page.locator('button:text-is("Style")');
    const effectsTab = page.locator('button:text-is("Effects")');

    console.log(`Layout tab found: ${await layoutTab.count() > 0}`);
    console.log(`Style tab found: ${await styleTab.count() > 0}`);
    console.log(`Effects tab found: ${await effectsTab.count() > 0}`);

    // Screenshot of final state
    await page.screenshot({
      path: 'temp-ing/prop-complete-4-final.png',
      fullPage: true,
    });

    // If PropertyPanel is visible, test the tabs
    if (isPanelVisible) {
      // Click Layout tab
      if (await layoutTab.count() > 0) {
        await layoutTab.click();
        await page.waitForTimeout(300);
        await page.screenshot({
          path: 'temp-ing/prop-complete-5-layout.png',
          fullPage: true,
        });
      }

      // Click Effects tab
      if (await effectsTab.count() > 0) {
        await effectsTab.click();
        await page.waitForTimeout(300);
        await page.screenshot({
          path: 'temp-ing/prop-complete-6-effects.png',
          fullPage: true,
        });
      }
    }
  });

  test('verify PropertyPanel toggle button in sidebar', async ({ page }) => {
    await page.goto(`${BASE_URL}/web-downloader`);
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);

    // Click on a completed task
    const taskCard = page.locator('.bg-gray-800.rounded-lg.border').filter({ hasText: 'completed' }).first();
    await taskCard.click();
    await page.waitForTimeout(500);

    // Click edit button
    await page.locator('button').filter({ hasText: '편집' }).first().click();
    await page.waitForTimeout(2000);

    // Select style mode
    const modeButtons = page.locator('.bg-gray-800.rounded.p-0\\.5 button');
    await modeButtons.nth(3).click();
    await page.waitForTimeout(300);

    // Look for the PropertyPanel toggle button
    const toggleButton = page.locator('button:has-text("속성 패널")');
    const hasToggle = await toggleButton.count() > 0;
    console.log(`PropertyPanel toggle button found: ${hasToggle}`);

    await page.screenshot({
      path: 'temp-ing/prop-complete-7-toggle-button.png',
      fullPage: true,
    });

    // Click the toggle button if found
    if (hasToggle) {
      await toggleButton.click();
      await page.waitForTimeout(300);
      await page.screenshot({
        path: 'temp-ing/prop-complete-8-after-toggle.png',
        fullPage: true,
      });
    }
  });
});
