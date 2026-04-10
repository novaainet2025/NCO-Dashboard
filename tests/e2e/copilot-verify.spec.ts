/**
 * Copilot Rate Limit Display Verification
 */

import { test, expect } from '@playwright/test';

test('verify copilot displays as rate limited', async ({ page }) => {
  // Go to dashboard
  await page.goto('http://localhost:6260/', { timeout: 30000 });
  await page.waitForTimeout(3000);

  // Take screenshot of dashboard
  await page.screenshot({
    path: 'temp-ing/copilot-01-dashboard.png',
    fullPage: true
  });

  // Go to health page to see provider status
  await page.goto('http://localhost:6260/health', { timeout: 30000 });
  await page.waitForTimeout(2000);

  await page.screenshot({
    path: 'temp-ing/copilot-02-health.png',
    fullPage: true
  });

  // Go to bolt.diy to check provider list
  await page.goto('http://localhost:6260/bolt-diy', { timeout: 30000 });
  await page.waitForTimeout(3000);

  await page.screenshot({
    path: 'temp-ing/copilot-03-bolt-diy.png',
    fullPage: true
  });

  // Check API
  const response = await page.request.get('http://localhost:6260/api/ai-providers');
  const data = await response.json();

  console.log('\n=== AI Provider Status ===');
  for (const provider of data.data) {
    const statusIcon = provider.status === 'rate_limited' ? '⚠️' :
                       provider.enabled ? '✅' : '❌';
    console.log(`${statusIcon} ${provider.id}: enabled=${provider.enabled}, status=${provider.status || 'unknown'}`);
  }

  // Verify copilot is enabled but rate limited
  const copilot = data.data.find((p: any) => p.id === 'copilot');
  expect(copilot).toBeTruthy();
  expect(copilot.enabled).toBe(true);
  expect(copilot.status).toBe('rate_limited');

  console.log('\n✅ Copilot correctly shows as rate_limited');
});
