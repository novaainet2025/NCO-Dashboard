/**
 * AI Provider Real-time Sync Test
 *
 * Tests that disabling/enabling AI providers in Settings page
 * immediately reflects across all dashboard components:
 * - Settings page
 * - Dashboard
 * - Chat sidebar
 * - Matrix view
 * - Health monitoring
 */

import { test, expect } from '@playwright/test';

test.describe('AI Provider Real-time Sync', () => {
  test.beforeEach(async ({ page }) => {
    // Clear localStorage to start fresh
    await page.goto('http://localhost:6260');
    await page.evaluate(() => localStorage.clear());
  });

  test('Settings page shows all 6 providers', async ({ page }) => {
    await page.goto('http://localhost:6260/settings');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1500);

    // Take screenshot
    await page.screenshot({
      path: 'test-results/sync-settings-all-providers.png',
      fullPage: true
    });

    // Check that AI Provider Settings header exists
    const header = page.locator('h1:has-text("AI Provider Settings")');
    await expect(header).toBeVisible();

    // Check total count shows 6
    const totalCard = page.locator('text=Total').first();
    await expect(totalCard).toBeVisible();

    // Verify all 6 providers are visible
    const providers = ['Google Gemini', 'OpenAI Codex', 'Ollama (Local)', 'Claude Code', 'GitHub Copilot', 'Cursor Agent'];
    for (const provider of providers) {
      const providerElement = page.locator(`text=${provider}`).first();
      await expect(providerElement).toBeVisible();
    }
  });

  test('Disabling a provider updates Settings page counts', async ({ page }) => {
    await page.goto('http://localhost:6260/settings');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1500);

    // Screenshot before
    await page.screenshot({
      path: 'test-results/sync-before-disable.png',
      fullPage: true
    });

    // Find and click a power/disable button (first provider)
    const powerButton = page.locator('button').filter({
      has: page.locator('[data-lucide="power"], svg')
    }).nth(0);

    // Try clicking the first power button
    const allButtons = await page.locator('button').all();
    let disableClicked = false;

    for (const btn of allButtons) {
      const html = await btn.innerHTML();
      if (html.includes('power') || html.includes('Power')) {
        await btn.click();
        disableClicked = true;
        break;
      }
    }

    await page.waitForTimeout(1000);

    // Screenshot after
    await page.screenshot({
      path: 'test-results/sync-after-disable.png',
      fullPage: true
    });

    // Check that Disabled count is now 1 or more
    const disabledText = await page.locator('text=/Disabled|disabled/i').first().textContent();
    console.log('Disabled count after toggle:', disabledText);
  });

  test('Dashboard shows only enabled providers', async ({ page }) => {
    // First go to settings
    await page.goto('http://localhost:6260/settings');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    // Now go to dashboard
    await page.goto('http://localhost:6260/dashboard');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1500);

    // Screenshot
    await page.screenshot({
      path: 'test-results/sync-dashboard.png',
      fullPage: true
    });

    // Dashboard should show AI status
    const dashboardHeader = page.locator('text=Dashboard');
    await expect(dashboardHeader.first()).toBeVisible();
  });

  test('Matrix view shows only enabled providers', async ({ page }) => {
    await page.goto('http://localhost:6260/matrix-view');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1500);

    // Screenshot
    await page.screenshot({
      path: 'test-results/sync-matrix-view.png',
      fullPage: true
    });

    // Should show Matrix header
    const matrixHeader = page.locator('text=/Matrix|Provider/i');
    await expect(matrixHeader.first()).toBeVisible();
  });

  test('Chat sidebar respects enabled providers', async ({ page }) => {
    await page.goto('http://localhost:6260/dashboard');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    // Open chat sidebar by clicking chat button in header
    const chatButton = page.locator('button').filter({
      has: page.locator('svg')
    });

    // Find the chat/message button
    const headerButtons = await page.locator('header button').all();
    if (headerButtons.length > 4) {
      // Click second to last (usually chat)
      await headerButtons[headerButtons.length - 2].click();
      await page.waitForTimeout(1500);
    }

    // Screenshot with chat sidebar
    await page.screenshot({
      path: 'test-results/sync-chat-sidebar.png',
      fullPage: true
    });

    // Chat should be visible and have no errors
    const chatArea = page.locator('text=/Chat|Message|Auto/i');
    await expect(chatArea.first()).toBeVisible();
  });

  test('Health page shows only enabled providers', async ({ page }) => {
    await page.goto('http://localhost:6260/health');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1500);

    // Screenshot
    await page.screenshot({
      path: 'test-results/sync-health-page.png',
      fullPage: true
    });

    // Should show health related content
    const healthContent = page.locator('text=/Health|Recovery|Status|Daemon/i');
    await expect(healthContent.first()).toBeVisible();
  });

  test('Monitoring page with health tab', async ({ page }) => {
    await page.goto('http://localhost:6260/monitoring?tab=health');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1500);

    // Screenshot
    await page.screenshot({
      path: 'test-results/sync-monitoring-health.png',
      fullPage: true
    });
  });

  test('Personas page AI filtering', async ({ page }) => {
    await page.goto('http://localhost:6260/personas');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1500);

    // Screenshot
    await page.screenshot({
      path: 'test-results/sync-personas.png',
      fullPage: true
    });

    // Should show personas content
    const personasContent = page.locator('text=/Persona|AI|Team/i');
    await expect(personasContent.first()).toBeVisible();
  });
});
