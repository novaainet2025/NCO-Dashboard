import { test, expect } from '@playwright/test';

test('verify copilot rate limit status on dashboard', async ({ page }) => {
  await page.goto('http://localhost:6260/');
  await page.waitForTimeout(3000);

  // Scroll to Daemon Status section
  const daemonSection = page.locator('text=Daemon Status by Workspace');
  await daemonSection.scrollIntoViewIfNeeded({ timeout: 10000 });
  await page.waitForTimeout(1000);

  // Take screenshot of daemon section
  await page.screenshot({ path: '/tmp/nco-copilot-rate-limited.png' });

  // Check for Rate Limited text
  const rateLimited = page.locator('text=Rate Limited');
  console.log('Rate Limited count:', await rateLimited.count());

  // Scroll to AI Rate Limits section
  const rateLimitSection = page.locator('text=AI Rate Limits');
  await rateLimitSection.scrollIntoViewIfNeeded({ timeout: 10000 });
  await page.waitForTimeout(1000);

  // Take screenshot of rate limits section
  await page.screenshot({ path: '/tmp/nco-rate-limit-updated.png' });

  // Check for limited status
  const limitedText = page.locator('text=limited');
  console.log('Limited text count:', await limitedText.count());

  console.log('Screenshots captured successfully');
});
