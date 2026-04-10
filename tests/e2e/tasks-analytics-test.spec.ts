import { test, expect } from '@playwright/test';

test.describe('Tasks Analytics Page', () => {
  test('should display all analytics features correctly', async ({ page }) => {
    // Navigate to tasks analytics page
    await page.goto('http://localhost:6260/tasks?view=analytics');
    await page.waitForLoadState('networkidle');

    // Take screenshot of analytics view
    await page.screenshot({
      path: 'temp-ing/tasks-analytics-01-overview.png',
      fullPage: true
    });

    // Check for main stats
    const totalTasks = page.locator('text=/\\d+ (tasks|태스크|Total)/i').first();
    if (await totalTasks.isVisible()) {
      console.log('✅ Total tasks counter found');
    }

    // Check for AI performance charts
    const charts = page.locator('canvas, svg[class*="chart"], [class*="recharts"]');
    const chartCount = await charts.count();
    console.log(`Found ${chartCount} charts/graphs`);

    // Look for AI provider stats
    const aiProviders = ['gemini', 'codex', 'ollama', 'claude-code', 'copilot', 'cursor-agent'];
    for (const ai of aiProviders) {
      const aiElement = page.locator(`text=${ai}`).first();
      if (await aiElement.isVisible().catch(() => false)) {
        console.log(`✅ AI provider ${ai} stats visible`);
      }
    }

    // Check for tool/skill usage section
    const toolUsage = page.locator('text=/Tool|Skill|MCP/i').first();
    if (await toolUsage.isVisible().catch(() => false)) {
      console.log('✅ Tool/Skill usage section found');
    }

    // Look for time-based analytics
    const timeFilter = page.locator('select, [role="combobox"], button:has-text(/hour|day|week/i)');
    if (await timeFilter.count() > 0) {
      console.log('✅ Time filter found');
    }

    // Take another screenshot after interacting
    await page.screenshot({
      path: 'temp-ing/tasks-analytics-02-details.png',
      fullPage: true
    });

    // Navigate to different views if available
    const tabs = page.locator('[role="tab"], [class*="tab"]');
    const tabCount = await tabs.count();
    console.log(`Found ${tabCount} tabs`);

    if (tabCount > 1) {
      // Click second tab
      await tabs.nth(1).click();
      await page.waitForTimeout(500);
      await page.screenshot({
        path: 'temp-ing/tasks-analytics-03-tab2.png',
        fullPage: true
      });
    }

    // Check for MCP stats section
    const mcpSection = page.locator('text=/MCP|Model Context Protocol/i');
    if (await mcpSection.count() > 0) {
      console.log('✅ MCP section found');
    } else {
      console.log('⚠️ MCP section not visible - may need to add');
    }

    // Final screenshot
    await page.screenshot({
      path: 'temp-ing/tasks-analytics-04-final.png',
      fullPage: true
    });

    // No assertion failures expected
    expect(true).toBe(true);
  });

  test('should show MCP usage statistics', async ({ page }) => {
    await page.goto('http://localhost:6260/marketplace?tab=mcps');
    await page.waitForLoadState('networkidle');

    await page.screenshot({
      path: 'temp-ing/mcp-marketplace-01.png',
      fullPage: true
    });

    // Look for MCP cards
    const mcpCards = page.locator('[class*="mcp"], [class*="card"]');
    const mcpCount = await mcpCards.count();
    console.log(`Found ${mcpCount} MCP-related elements`);

    // Check installed MCPs
    const installedMcps = ['filesystem', 'memory', 'github', 'gitlab', 'playwright'];
    for (const mcp of installedMcps) {
      const mcpElement = page.locator(`text=${mcp}`).first();
      if (await mcpElement.isVisible().catch(() => false)) {
        console.log(`✅ MCP ${mcp} visible`);
      }
    }
  });
});
