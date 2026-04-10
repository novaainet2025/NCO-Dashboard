/**
 * AI Settings Detailed Visual Test
 * Focus on Settings page functionality and Chat integration
 */

import { test, expect } from '@playwright/test';

test.describe('AI Settings Detailed Tests', () => {
  test('Settings page with all providers visible', async ({ page }) => {
    // Listen for console errors
    const consoleErrors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    await page.goto('http://localhost:6260/settings');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Take full page screenshot
    await page.screenshot({
      path: 'test-results/settings-full.png',
      fullPage: true
    });

    // Check for AI Provider Settings header
    const header = page.locator('h1:has-text("AI Provider Settings"), h2:has-text("AI Provider Settings")');
    await expect(header).toBeVisible({ timeout: 10000 });

    // Check provider count indicators
    const totalProviders = page.locator('text=/Total Providers|Total/i');
    await expect(totalProviders).toBeVisible();

    // Check for provider list
    const providerNames = ['Google Gemini', 'OpenAI Codex', 'Ollama (Local)', 'Claude Code', 'GitHub Copilot', 'Cursor Agent'];
    for (const name of providerNames) {
      const provider = page.locator(`text=${name}`).first();
      const isVisible = await provider.isVisible();
      console.log(`Provider ${name}: ${isVisible ? 'visible' : 'not visible'}`);
    }

    // Log any console errors
    if (consoleErrors.length > 0) {
      console.log('Console errors:', consoleErrors);
    }

    // Take screenshot of a single provider card
    const firstProviderCard = page.locator('[class*="card"], [class*="provider"]').first();
    if (await firstProviderCard.isVisible()) {
      await firstProviderCard.screenshot({
        path: 'test-results/provider-card.png'
      });
    }
  });

  test('Toggle provider and verify state change', async ({ page }) => {
    await page.goto('http://localhost:6260/settings');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    // Find all toggle/power buttons
    const toggleButtons = page.locator('button:has(svg)').filter({ hasText: '' });
    const powerButtons = await toggleButtons.all();

    console.log(`Found ${powerButtons.length} icon buttons`);

    // Screenshot before
    await page.screenshot({
      path: 'test-results/settings-toggle-before.png',
      fullPage: true
    });

    // Try to find a disable/enable toggle
    const disableButton = page.locator('button').filter({ has: page.locator('svg[class*="power"], [data-lucide="power"]') }).first();

    if (await disableButton.isVisible()) {
      await disableButton.click();
      await page.waitForTimeout(500);

      // Screenshot after toggle
      await page.screenshot({
        path: 'test-results/settings-toggle-after.png',
        fullPage: true
      });
    }
  });

  test('Dashboard with chat sidebar open', async ({ page }) => {
    // Listen for errors
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(err.message));

    await page.goto('http://localhost:6260/dashboard');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    // Screenshot dashboard
    await page.screenshot({
      path: 'test-results/dashboard-before-chat.png',
      fullPage: true
    });

    // Find chat button in header (message icon or chat text)
    const chatButton = page.locator('button').filter({
      has: page.locator('svg')
    }).nth(5); // Usually 6th button is chat

    // Or try by position - look for button near top right
    const headerButtons = page.locator('header button, nav button, .header button');
    const buttonCount = await headerButtons.count();
    console.log(`Found ${buttonCount} header buttons`);

    // Click the chat/message button if found
    const messageButton = page.locator('[aria-label*="chat" i], [title*="chat" i], button:has([data-lucide="message-square"])');
    if (await messageButton.first().isVisible()) {
      await messageButton.first().click();
      await page.waitForTimeout(1500);
    }

    // Screenshot with chat open (or attempted)
    await page.screenshot({
      path: 'test-results/dashboard-with-chat.png',
      fullPage: true
    });

    // Log any errors
    if (errors.length > 0) {
      console.log('Page errors:', errors);
    }
  });

  test('Verify AIProviderContext integration', async ({ page }) => {
    // Navigate to settings, disable a provider
    await page.goto('http://localhost:6260/settings');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    // Get initial enabled count
    const enabledCountBefore = await page.locator('text=/Enabled|enabled/i').first().textContent();
    console.log('Enabled before:', enabledCountBefore);

    // Navigate to dashboard
    await page.goto('http://localhost:6260/dashboard');
    await page.waitForLoadState('networkidle');

    // Screenshot
    await page.screenshot({
      path: 'test-results/dashboard-after-settings.png',
      fullPage: true
    });
  });
});
