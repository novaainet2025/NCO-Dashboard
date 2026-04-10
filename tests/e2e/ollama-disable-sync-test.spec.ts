/**
 * Ollama Disable Sync Test
 * Comprehensive test to verify Ollama disable propagates across all dashboard components
 */

import { test, expect } from '@playwright/test';

test.describe('Ollama Disable Sync Verification', () => {
  test.beforeEach(async ({ page }) => {
    // Clear localStorage to start fresh
    await page.goto('http://localhost:6260');
    await page.evaluate(() => localStorage.clear());
    await page.waitForTimeout(500);
  });

  test('Disable Ollama in Settings and verify sync across dashboard', async ({ page }) => {
    // Step 1: Go to Settings and verify Ollama is visible and enabled
    await page.goto('http://localhost:6260/settings');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Screenshot - Settings page before disable
    await page.screenshot({
      path: 'test-results/ollama-sync-01-settings-before.png',
      fullPage: true
    });

    // Find Ollama card and its power/toggle button
    const ollamaCard = page.locator('text=Ollama (Local)').first();
    await expect(ollamaCard).toBeVisible();

    // Check localStorage before
    const beforeStorage = await page.evaluate(() => {
      return localStorage.getItem('nco_ai_providers');
    });
    console.log('Storage BEFORE disable:', beforeStorage);

    // Find the toggle/power button near Ollama - look for the card containing Ollama
    const ollamaSection = page.locator('[class*="card"], [class*="border"]').filter({
      has: page.locator('text=Ollama (Local)')
    }).first();

    // Look for a button/switch in the Ollama section
    const toggleButton = ollamaSection.locator('button, [role="switch"]').first();

    if (await toggleButton.isVisible()) {
      console.log('Found toggle button, clicking...');
      await toggleButton.click();
      await page.waitForTimeout(1000);
    } else {
      // Try to find any clickable element that looks like a toggle
      const powerIcon = ollamaSection.locator('svg').first();
      if (await powerIcon.isVisible()) {
        await powerIcon.click();
        await page.waitForTimeout(1000);
      }
    }

    // Screenshot - Settings page after disable attempt
    await page.screenshot({
      path: 'test-results/ollama-sync-02-settings-after-click.png',
      fullPage: true
    });

    // Check localStorage after
    const afterStorage = await page.evaluate(() => {
      return localStorage.getItem('nco_ai_providers');
    });
    console.log('Storage AFTER disable:', afterStorage);

    // Step 2: Navigate to Dashboard and check if Ollama is filtered
    await page.goto('http://localhost:6260/dashboard');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    await page.screenshot({
      path: 'test-results/ollama-sync-03-dashboard.png',
      fullPage: true
    });

    // Check the daemon status panel
    const daemonPanel = page.locator('text=Daemon Status').first();
    const dashboardContent = await page.content();
    console.log('Dashboard has Ollama?:', dashboardContent.includes('ollama'));

    // Step 3: Check Matrix View
    await page.goto('http://localhost:6260/matrix-view');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    await page.screenshot({
      path: 'test-results/ollama-sync-04-matrix-view.png',
      fullPage: true
    });

    const matrixContent = await page.content();
    console.log('Matrix View has Ollama?:', matrixContent.includes('ollama') || matrixContent.includes('Ollama'));

    // Step 4: Check Health page
    await page.goto('http://localhost:6260/health');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    await page.screenshot({
      path: 'test-results/ollama-sync-05-health.png',
      fullPage: true
    });

    // Step 5: Check Monitoring page
    await page.goto('http://localhost:6260/monitoring?tab=health');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    await page.screenshot({
      path: 'test-results/ollama-sync-06-monitoring.png',
      fullPage: true
    });

    // Final verification - check localStorage value
    const finalStorage = await page.evaluate(() => {
      const data = localStorage.getItem('nco_ai_providers');
      if (data) {
        const providers = JSON.parse(data);
        const ollama = providers.find((p: any) => p.id === 'ollama');
        return ollama ? { id: ollama.id, enabled: ollama.enabled } : null;
      }
      return null;
    });
    console.log('Final Ollama state:', finalStorage);
  });

  test('Debug: Check actual daemon names from API', async ({ page }) => {
    await page.goto('http://localhost:6260/dashboard');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Try to intercept daemon API response
    const daemonResponse = await page.evaluate(async () => {
      try {
        const res = await fetch('/api/daemons');
        if (res.ok) {
          return await res.json();
        }
        return { error: 'fetch failed' };
      } catch (e) {
        return { error: String(e) };
      }
    });
    console.log('Daemon API response:', JSON.stringify(daemonResponse, null, 2));

    // Check what's in the DOM for daemon cards
    const daemonCards = await page.locator('[class*="daemon"], [class*="card"]').allTextContents();
    console.log('Daemon card texts:', daemonCards.filter(t => t.includes('daemon') || t.includes('Daemon')));
  });

  test('Manual Ollama disable via localStorage and verify', async ({ page }) => {
    await page.goto('http://localhost:6260/settings');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    // Manually set Ollama as disabled in localStorage
    await page.evaluate(() => {
      const providers = [
        { id: 'gemini', name: 'gemini', displayName: 'Google Gemini', enabled: true, status: 'unknown', color: 'bg-blue-500' },
        { id: 'codex', name: 'codex', displayName: 'OpenAI Codex', enabled: true, status: 'unknown', color: 'bg-green-500' },
        { id: 'ollama', name: 'ollama', displayName: 'Ollama (Local)', enabled: false, status: 'unknown', color: 'bg-purple-500' },
        { id: 'claude-code', name: 'claude-code', displayName: 'Claude Code', enabled: true, status: 'unknown', color: 'bg-orange-500' },
        { id: 'copilot', name: 'copilot', displayName: 'GitHub Copilot', enabled: true, status: 'unknown', color: 'bg-gray-500' },
        { id: 'cursor-agent', name: 'cursor-agent', displayName: 'Cursor Agent', enabled: true, status: 'unknown', color: 'bg-cyan-500' },
      ];
      localStorage.setItem('nco_ai_providers', JSON.stringify(providers));
      // Dispatch event to notify components
      window.dispatchEvent(new CustomEvent('ai-providers-updated', { detail: providers }));
    });

    await page.waitForTimeout(500);

    // Screenshot settings after manual disable
    await page.screenshot({
      path: 'test-results/ollama-manual-01-settings.png',
      fullPage: true
    });

    // Refresh and go to Dashboard
    await page.goto('http://localhost:6260/dashboard');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    await page.screenshot({
      path: 'test-results/ollama-manual-02-dashboard.png',
      fullPage: true
    });

    // Check if Ollama daemon is visible
    const dashboardHtml = await page.content();
    const hasOllamaDaemon = dashboardHtml.toLowerCase().includes('ollama');
    console.log('Dashboard shows Ollama daemon after disable?:', hasOllamaDaemon);

    // Go to Matrix View
    await page.goto('http://localhost:6260/matrix-view');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    await page.screenshot({
      path: 'test-results/ollama-manual-03-matrix.png',
      fullPage: true
    });

    const matrixHtml = await page.content();
    const matrixHasOllama = matrixHtml.toLowerCase().includes('ollama');
    console.log('Matrix View shows Ollama after disable?:', matrixHasOllama);

    // Verify localStorage is correct
    const storageCheck = await page.evaluate(() => {
      const data = localStorage.getItem('nco_ai_providers');
      if (data) {
        const providers = JSON.parse(data);
        return providers.map((p: any) => ({ id: p.id, enabled: p.enabled }));
      }
      return [];
    });
    console.log('Final storage state:', storageCheck);
  });
});
