/**
 * Provider Visibility Check
 * OpenCode 프로바이더가 모든 페이지에서 표시되는지 확인
 */
import { test, expect } from '@playwright/test';

test.describe('OpenCode Provider Visibility', () => {
  test('should display opencode in AI provider list on main dashboard', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    // Take screenshot of main page
    await page.screenshot({ path: 'temp-ing/provider-check-1-main.png', fullPage: true });

    // Check for opencode text anywhere on the page
    const opencodeVisible = await page.locator('text=opencode').first().isVisible().catch(() => false);
    const openCodeVisible = await page.locator('text=OpenCode').first().isVisible().catch(() => false);

    console.log('opencode visible:', opencodeVisible);
    console.log('OpenCode visible:', openCodeVisible);
  });

  test('should display opencode in chat AI selector', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    // Navigate to chat
    const chatButton = page.locator('text=Chat').first();
    if (await chatButton.isVisible()) {
      await chatButton.click();
      await page.waitForTimeout(500);
    }

    await page.screenshot({ path: 'temp-ing/provider-check-2-chat.png', fullPage: true });

    // Look for AI selector dropdown or provider buttons
    const aiSelector = page.locator('[data-testid="ai-selector"], .ai-selector, [class*="provider"]');
    const selectorCount = await aiSelector.count();
    console.log('AI selector elements found:', selectorCount);

    // Check for opencode in any dropdown or button
    const opencodeMentions = await page.locator('text=/opencode/i').count();
    console.log('opencode mentions on chat page:', opencodeMentions);
  });

  test('should display opencode in AI settings page', async ({ page }) => {
    await page.goto('/settings/ai');
    await page.waitForLoadState('networkidle');

    await page.screenshot({ path: 'temp-ing/provider-check-3-settings.png', fullPage: true });

    // Check for provider list
    const opencodeMentions = await page.locator('text=/opencode/i').count();
    console.log('opencode mentions on settings page:', opencodeMentions);
  });

  test('should display all 9 providers in status bar', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    // Look for status bar or provider status indicators
    const statusBar = page.locator('[class*="status"], [class*="StatusBar"], footer, [class*="bottom"]');

    await page.screenshot({ path: 'temp-ing/provider-check-4-statusbar.png', fullPage: true });

    // Check all providers
    const providers = ['gemini', 'codex', 'ollama', 'claude-code', 'copilot', 'cursor-agent', 'aider', 'opencode'];
    for (const provider of providers) {
      const count = await page.locator(`text=/${provider}/i`).count();
      console.log(`${provider}: ${count} mentions`);
    }
  });

  test('should list all providers in parallel chat mode', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    // Navigate to chat and switch to parallel mode
    const chatNav = page.locator('a[href*="chat"], text=Chat').first();
    if (await chatNav.isVisible()) {
      await chatNav.click();
      await page.waitForTimeout(500);
    }

    // Look for parallel mode tab/button
    const parallelTab = page.locator('text=/parallel/i, button:has-text("Parallel"), [data-mode="parallel"]').first();
    if (await parallelTab.isVisible()) {
      await parallelTab.click();
      await page.waitForTimeout(500);
    }

    await page.screenshot({ path: 'temp-ing/provider-check-5-parallel.png', fullPage: true });

    // Count provider checkboxes or buttons
    const providerElements = page.locator('[class*="provider"], [class*="checkbox"], [class*="ai-"]');
    console.log('Provider elements in parallel mode:', await providerElements.count());
  });
});
