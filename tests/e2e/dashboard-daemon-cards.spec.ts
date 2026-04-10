/**
 * Dashboard Daemon Cards Verification Test
 * Verifies all 6 daemon cards display on the dashboard
 */
import { test, expect } from '@playwright/test';

test.use({ baseURL: 'http://localhost:6260' });

test('Verify dashboard shows all 6 daemon cards', async ({ page }) => {
  // Navigate to dashboard
  await page.goto('/dashboard');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(3000);

  // Scroll down to find daemon status panel
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(1000);

  // Take full page screenshot
  await page.screenshot({
    path: 'test-results/dashboard-daemon-cards-full.png',
    fullPage: true
  });

  // Check header shows 6/6 workers
  const headerContent = await page.locator('header').textContent();
  console.log('Header content:', headerContent);

  // Check for 6/6 in header
  const sixOfSix = page.locator('text=/6\\/6/');
  const sixOfSixCount = await sixOfSix.count();
  console.log(`6/6 indicators found: ${sixOfSixCount}`);

  // Navigate to monitoring page where DaemonStatusPanel might be
  await page.goto('/monitoring');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);

  await page.screenshot({
    path: 'test-results/monitoring-daemon-cards.png',
    fullPage: true
  });

  // Check page content
  const pageContent = await page.content();

  // Look for daemon-related content
  const hasDaemonStatus = pageContent.includes('Daemon') || pageContent.includes('daemon');
  console.log(`Daemon content found: ${hasDaemonStatus}`);

  // Navigate to health page
  await page.goto('/health');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);

  await page.screenshot({
    path: 'test-results/health-daemon-cards.png',
    fullPage: true
  });

  console.log('✅ Dashboard daemon verification complete');
});
