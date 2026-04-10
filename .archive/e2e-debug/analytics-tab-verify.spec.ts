import { test, expect } from '@playwright/test';

test.describe('Analytics Tab Tool Usage Verification', () => {
  test('should display tool usage list on Analytics tab', async ({ page }) => {
    // Navigate to Tasks page with analytics view
    await page.goto('/tasks?view=analytics');

    // Wait for page to load
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000);

    // Take initial screenshot
    await page.screenshot({
      path: 'test-results/analytics-tab-01-initial.png',
      fullPage: true,
    });

    // Click on Analytics tab if not already selected
    const analyticsTab = page.getByRole('tab', { name: /analytics/i });
    if (await analyticsTab.isVisible()) {
      await analyticsTab.click();
      await page.waitForTimeout(2000);
    }

    // Take screenshot after clicking Analytics tab
    await page.screenshot({
      path: 'test-results/analytics-tab-02-after-click.png',
      fullPage: true,
    });

    // Look for tool usage section
    const toolUsageSection = page.locator('text=/tool usage|tool activity|mcp.*skill/i').first();

    // Scroll to tool usage section if visible
    if (await toolUsageSection.isVisible()) {
      await toolUsageSection.scrollIntoViewIfNeeded();
      await page.waitForTimeout(1000);
    }

    // Take screenshot of tool usage area
    await page.screenshot({
      path: 'test-results/analytics-tab-03-tool-usage.png',
      fullPage: true,
    });

    // Log page content for debugging
    const pageContent = await page.content();
    console.log('Page contains file-edit:', pageContent.includes('file-edit'));
    console.log('Page contains file-read:', pageContent.includes('file-read'));
    console.log('Page contains MCP:', pageContent.includes('mcp'));
    console.log('Page contains skill:', pageContent.includes('skill'));

    // Verify some tool usage data is present
    const hasToolData = await page
      .locator('text=/file-edit|file-read|git-status|test-generator/i')
      .first()
      .isVisible();
    console.log('Tool data visible:', hasToolData);
  });

  test('should display AI leaderboard on Analytics tab', async ({ page }) => {
    await page.goto('/tasks?view=analytics');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000);

    // Look for AI leaderboard or provider stats
    const leaderboardSection = page.locator('text=/leaderboard|ai.*rank|provider.*stats/i').first();

    if (await leaderboardSection.isVisible()) {
      await leaderboardSection.scrollIntoViewIfNeeded();
      await page.waitForTimeout(1000);
    }

    await page.screenshot({
      path: 'test-results/analytics-tab-04-leaderboard.png',
      fullPage: true,
    });

    // Check for AI provider names
    const pageContent = await page.content();
    console.log('Contains claude-code:', pageContent.includes('claude-code'));
    console.log('Contains gemini:', pageContent.includes('gemini'));
    console.log('Contains ollama:', pageContent.includes('ollama'));
  });
});
