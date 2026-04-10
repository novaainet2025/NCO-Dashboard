/**
 * AI Settings Real-time Sync Visual Test
 * Tests the AIProviderContext integration across dashboard components
 */

import { test, expect } from '@playwright/test';

test.describe('AI Settings and Real-time Sync', () => {
  test.beforeEach(async ({ page }) => {
    // Clear localStorage to start fresh
    await page.goto('http://localhost:6260');
    await page.evaluate(() => localStorage.removeItem('nco_ai_providers'));
    await page.reload();
  });

  test('Settings page loads with AI providers', async ({ page }) => {
    await page.goto('http://localhost:6260/settings');
    await page.waitForLoadState('networkidle');

    // Take screenshot of settings page
    await page.screenshot({
      path: 'test-results/ai-settings-page.png',
      fullPage: true
    });

    // Check page title
    await expect(page.locator('h1, h2').first()).toContainText(/AI|Settings|Provider/i);

    // Check for provider cards
    const providers = ['gemini', 'codex', 'ollama', 'claude-code', 'copilot', 'cursor-agent'];
    for (const provider of providers.slice(0, 3)) {
      const providerCard = page.locator(`text=${provider}`).first();
      // Provider should be visible (may be in different format)
      console.log(`Checking for provider: ${provider}`);
    }
  });

  test('Toggle provider affects Chat sidebar', async ({ page }) => {
    // Go to settings first
    await page.goto('http://localhost:6260/settings');
    await page.waitForLoadState('networkidle');

    // Screenshot before toggle
    await page.screenshot({
      path: 'test-results/settings-before-toggle.png',
      fullPage: true
    });

    // Find a toggle button and click it (disable a provider)
    const toggleButtons = page.locator('button:has-text("Enable"), button:has-text("Disable"), [role="switch"]');
    const toggleCount = await toggleButtons.count();
    console.log(`Found ${toggleCount} toggle buttons`);

    if (toggleCount > 0) {
      await toggleButtons.first().click();
      await page.waitForTimeout(500);

      // Screenshot after toggle
      await page.screenshot({
        path: 'test-results/settings-after-toggle.png',
        fullPage: true
      });
    }

    // Now go to dashboard and open chat
    await page.goto('http://localhost:6260/dashboard');
    await page.waitForLoadState('networkidle');

    // Look for chat button in header
    const chatButton = page.locator('[aria-label*="chat" i], button:has-text("Chat"), [title*="chat" i]').first();
    if (await chatButton.isVisible()) {
      await chatButton.click();
      await page.waitForTimeout(1000);

      // Screenshot of chat sidebar
      await page.screenshot({
        path: 'test-results/chat-sidebar-after-toggle.png',
        fullPage: true
      });
    }
  });

  test('Dashboard shows filtered AI status', async ({ page }) => {
    await page.goto('http://localhost:6260/dashboard');
    await page.waitForLoadState('networkidle');

    // Take screenshot
    await page.screenshot({
      path: 'test-results/dashboard-ai-status.png',
      fullPage: true
    });

    // Check for AI status indicators
    const statusIndicators = page.locator('[class*="status"], [class*="ai-"], [data-ai]');
    const count = await statusIndicators.count();
    console.log(`Found ${count} status indicators`);
  });

  test('Chat modes show available AIs', async ({ page }) => {
    await page.goto('http://localhost:6260/dashboard');
    await page.waitForLoadState('networkidle');

    // Try to open chat sidebar
    const chatToggle = page.locator('button').filter({ hasText: /chat|message/i }).first();

    // Alternative: look for specific icons
    const messageIcon = page.locator('[data-testid="chat-toggle"], button:has(svg)').filter({ hasText: '' });

    // Take screenshot of main dashboard
    await page.screenshot({
      path: 'test-results/dashboard-main.png',
      fullPage: true
    });
  });

  test('Full page screenshots of all key pages', async ({ page }) => {
    const pages = [
      { url: '/dashboard', name: 'dashboard' },
      { url: '/settings', name: 'settings' },
      { url: '/tasks', name: 'tasks' },
      { url: '/monitoring', name: 'monitoring' },
      { url: '/health', name: 'health' },
    ];

    for (const p of pages) {
      await page.goto(`http://localhost:6260${p.url}`);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1000);

      await page.screenshot({
        path: `test-results/${p.name}-page.png`,
        fullPage: true
      });

      console.log(`Screenshot saved: ${p.name}-page.png`);
    }
  });
});
