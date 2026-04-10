import { test, expect } from '@playwright/test';
import * as path from 'path';

test('Verify system status section removed from dashboard', async ({ page }) => {
  // Navigate to dashboard
  await page.goto('http://localhost:6260/dashboard');

  // Wait for page to load
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);

  // Check that "시스템 상태" text is NOT present
  const systemStatusText = page.getByText('시스템 상태');
  await expect(systemStatusText).not.toBeVisible();

  // Check that AI status cards (Gemini, Codex, etc.) are NOT present in the old location
  const geminiCard = page.locator('text=Gemini').filter({ hasText: /Running|Stopped/ });
  await expect(geminiCard).not.toBeVisible();

  // Take screenshot
  await page.screenshot({
    path: 'temp-ing/dashboard-system-status-removed.png',
    fullPage: true,
  });

  console.log('✅ Screenshot saved: temp-ing/dashboard-system-status-removed.png');
  console.log('✅ System status section successfully removed from dashboard');
});
