/**
 * Dashboard OpenCode Verification
 * Verifies OpenCode card appears in the AI status section
 */
import { test, expect } from '@playwright/test';

test.describe('Dashboard OpenCode Verification', () => {
  test('verify opencode card in AI status section', async ({ page }) => {
    // Navigate directly to dashboard
    await page.goto('/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);

    // Click Get Started to enter dashboard
    const getStartedBtn = page.locator('text=Get Started Free').first();
    if (await getStartedBtn.isVisible().catch(() => false)) {
      await getStartedBtn.click();
      await page.waitForTimeout(3000);
    }

    // Take screenshot of dashboard
    await page.screenshot({ path: 'temp-ing/dashboard-opencode-1.png', fullPage: true });

    // Check page content for OpenCode
    const pageContent = await page.content();
    const hasOpencode = pageContent.toLowerCase().includes('opencode');
    const hasOpn = pageContent.includes('OPN');

    console.log('=== Dashboard OpenCode Verification ===');
    console.log(`OpenCode text found: ${hasOpencode}`);
    console.log(`OPN shortname found: ${hasOpn}`);

    // Count AI cards (look for provider cards in the dashboard)
    const aiCards = await page.locator('.bg-green-500\\/10, [class*="card"], [class*="daemon"]').count();
    console.log(`AI card elements found: ${aiCards}`);

    // Check for 9 providers in status bar
    const statusBarProviders = ['GEM', 'GAP', 'CDX', 'OLL', 'CLA', 'COP', 'CUR', 'AID', 'OPN'];
    for (const shortName of statusBarProviders) {
      const found = pageContent.includes(shortName);
      console.log(`${shortName}: ${found ? '✓' : '✗'}`);
    }

    // Final check
    if (hasOpencode || hasOpn) {
      console.log('\\n✅ SUCCESS: OpenCode is visible in dashboard!');
    } else {
      console.log('\\n❌ FAILED: OpenCode NOT found in dashboard');
    }
  });
});
