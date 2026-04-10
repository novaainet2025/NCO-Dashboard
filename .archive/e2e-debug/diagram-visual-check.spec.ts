/**
 * Simple visual check for diagram features
 */

import { test, expect } from '@playwright/test';

test.describe('Diagram Visual Check', () => {
  test('verify diagram panel opens and all tabs work', async ({ page }) => {
    // Navigate to file tree
    await page.goto('/file-tree');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    // Take initial screenshot
    await page.screenshot({ path: 'temp-ing/diagram-01-file-tree-page.png', fullPage: true });

    // Find and click the diagram button (indigo colored when active)
    // Looking for button with GitBranch SVG
    const headerButtons = page.locator('.flex-shrink-0 button');
    const buttonCount = await headerButtons.count();
    console.log(`Found ${buttonCount} header buttons`);

    // Click on the last few buttons to find diagram button
    for (let i = Math.max(0, buttonCount - 3); i < buttonCount; i++) {
      const btn = headerButtons.nth(i);
      const title = await btn.getAttribute('title');
      console.log(`Button ${i} title: ${title}`);

      if (title && (title.includes('Diagram') || title.includes('다이어그램'))) {
        await btn.click();
        await page.waitForTimeout(500);
        break;
      }
    }

    // Wait for diagram panel to appear
    await page.waitForTimeout(1500);

    // Take screenshot after opening
    await page.screenshot({ path: 'temp-ing/diagram-02-panel-open.png', fullPage: true });

    // Check if panel is visible
    const panelTitle = page
      .locator('h2')
      .filter({ hasText: /Diagram Visualization|다이어그램 시각화/ });
    const isPanelVisible = await panelTitle.isVisible().catch(() => false);
    console.log(`Panel visible: ${isPanelVisible}`);

    if (isPanelVisible) {
      // Test each tab
      const tabs = ['Dependencies', 'UML', 'Structure', 'AI Analysis'];
      const tabsKo = ['의존성', 'UML', '구조', 'AI 분석'];

      for (let i = 0; i < tabs.length; i++) {
        // Click tab
        const tab = page
          .locator('button')
          .filter({ hasText: new RegExp(`^(${tabs[i]}|${tabsKo[i]})$`) });
        if (await tab.isVisible()) {
          await tab.click();
          await page.waitForTimeout(800);

          // Take screenshot
          await page.screenshot({
            path: `temp-ing/diagram-03-tab-${tabs[i].toLowerCase().replace(' ', '-')}.png`,
            fullPage: true,
          });
          console.log(`Captured ${tabs[i]} tab`);
        }
      }
    }

    // Final screenshot
    await page.screenshot({ path: 'temp-ing/diagram-04-final.png', fullPage: true });
  });
});
