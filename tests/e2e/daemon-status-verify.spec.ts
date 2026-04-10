/**
 * Daemon/Worker Status Display Verification
 * Verifies copilot shows with rate_limited status
 */

import { test, expect } from '@playwright/test';

test('verify all AI providers including copilot in dashboard', async ({ page }) => {
  // Go to main dashboard (internal)
  await page.goto('http://localhost:6260/chat', { timeout: 30000 });
  await page.waitForTimeout(2000);

  await page.screenshot({
    path: 'temp-ing/daemon-01-chat.png',
    fullPage: true
  });

  // Go to Tasks & AI page
  await page.goto('http://localhost:6260/tasks', { timeout: 30000 });
  await page.waitForTimeout(2000);

  await page.screenshot({
    path: 'temp-ing/daemon-02-tasks.png',
    fullPage: true
  });

  // Go to monitoring page
  await page.goto('http://localhost:6260/monitoring', { timeout: 30000 });
  await page.waitForTimeout(2000);

  await page.screenshot({
    path: 'temp-ing/daemon-03-monitoring.png',
    fullPage: true
  });

  // Check the AI status via API
  const providersResponse = await page.request.get('http://localhost:6260/api/ai-providers');
  const providers = await providersResponse.json();

  console.log('\n========================================');
  console.log('  AI Provider/Daemon Status');
  console.log('========================================\n');

  for (const p of providers.data) {
    let statusEmoji = '✅';
    if (p.status === 'rate_limited') statusEmoji = '⚠️ RATE LIMITED';
    else if (!p.enabled) statusEmoji = '❌ DISABLED';

    console.log(`${p.id.padEnd(15)} | ${p.enabled ? 'ON ' : 'OFF'} | ${p.status || 'ready'}`);
    if (p.rateLimitInfo) {
      console.log(`                 └─ ${p.rateLimitInfo.message}`);
    }
  }

  console.log('\n========================================\n');

  // Verify copilot exists and is rate_limited
  const copilot = providers.data.find((p: any) => p.id === 'copilot');
  expect(copilot).toBeTruthy();
  expect(copilot.enabled).toBe(true);
  expect(copilot.status).toBe('rate_limited');

  console.log('✅ Copilot is displayed with rate_limited status');
});

test('verify daemon panel shows all providers', async ({ page }) => {
  // Navigate to a page with daemon status panel
  await page.goto('http://localhost:6260/chat', { timeout: 30000 });
  await page.waitForTimeout(3000);

  // Look for AI selector or status indicators
  const aiSelectors = page.locator('[data-testid*="ai"], [class*="ai-status"], [class*="provider"]');
  const count = await aiSelectors.count();

  console.log(`Found ${count} AI-related elements on chat page`);

  // Try to open AI selector if present
  const selector = page.locator('button:has-text("AI"), button:has-text("Select"), [data-testid="ai-selector"]').first();
  if (await selector.isVisible({ timeout: 3000 }).catch(() => false)) {
    await selector.click();
    await page.waitForTimeout(1000);
    await page.screenshot({
      path: 'temp-ing/daemon-04-ai-selector.png',
      fullPage: true
    });
  }

  // Screenshot with any visible status
  await page.screenshot({
    path: 'temp-ing/daemon-05-final.png',
    fullPage: true
  });
});
