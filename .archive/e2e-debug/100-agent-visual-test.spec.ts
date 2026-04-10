/**
 * 100-Agent Parallel Analysis Visual Test
 * 100개 에이전트 병렬 분석 시각적 테스트
 */

import { test, expect } from '@playwright/test';

test.describe('100-Agent Parallel Analysis', () => {
  test('should display 100-Agent button and open analysis panel', async ({ page }) => {
    // Navigate to workspace analyzer
    await page.goto('http://localhost:6260/workspace-analyzer');

    // Wait for page to load and loading spinner to disappear
    await page.waitForTimeout(3000);

    // Take initial screenshot
    await page.screenshot({
      path: 'temp-ing/100-agent-page-loaded.png',
      fullPage: true,
    });

    // Debug: Log all buttons on the page
    const buttons = await page.locator('button').all();
    console.log(`Found ${buttons.length} buttons on page`);

    for (let i = 0; i < buttons.length; i++) {
      const text = await buttons[i].textContent();
      const title = await buttons[i].getAttribute('title');
      console.log(`Button ${i}: text="${text?.trim()}", title="${title}"`);
    }

    // Find the 100-Agent button - try multiple selectors
    let agentButton = page.locator('button:has-text("100-Agent")');

    if (!(await agentButton.isVisible({ timeout: 1000 }).catch(() => false))) {
      // Try by title attribute
      agentButton = page.locator('button[title*="에이전트"]');
    }

    if (!(await agentButton.isVisible({ timeout: 1000 }).catch(() => false))) {
      // Try by gradient class (unique to this button)
      agentButton = page.locator('button.bg-gradient-to-r');
    }

    console.log('Checking if button is visible...');
    const isVisible = await agentButton.isVisible().catch(() => false);
    console.log(`Button visible: ${isVisible}`);

    if (isVisible) {
      console.log('✅ 100-Agent button found');
      await agentButton.click();

      // Wait for panel to open
      await page.waitForTimeout(1500);

      // Take screenshot of the parallel analysis panel
      await page.screenshot({
        path: 'temp-ing/100-agent-panel-open.png',
        fullPage: true,
      });

      // Check for the 10x10 grid
      const gridExists = await page
        .locator('.grid-cols-10')
        .isVisible()
        .catch(() => false);
      console.log(`10x10 grid visible: ${gridExists}`);

      // Check for start analysis button
      const startButton = page.locator('button:has-text("분석 시작")');
      const startVisible = await startButton.isVisible().catch(() => false);
      console.log(`Start button visible: ${startVisible}`);

      if (startVisible) {
        // Click start analysis
        await startButton.click();
        console.log('Clicked start analysis');

        // Wait for analysis to start and progress
        await page.waitForTimeout(4000);

        // Take screenshot of analysis in progress
        await page.screenshot({
          path: 'temp-ing/100-agent-analysis-progress.png',
          fullPage: true,
        });

        // Wait for more progress
        await page.waitForTimeout(6000);

        // Take final screenshot
        await page.screenshot({
          path: 'temp-ing/100-agent-analysis-complete.png',
          fullPage: true,
        });

        console.log('✅ Analysis completed - screenshots captured');
      }
    } else {
      console.log('❌ 100-Agent button not found');
      // Take debug screenshot with console output
      await page.screenshot({
        path: 'temp-ing/100-agent-debug.png',
        fullPage: true,
      });
    }

    // Final assertion
    expect(isVisible).toBe(true);
  });
});
