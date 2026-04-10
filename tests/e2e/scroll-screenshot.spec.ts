import { test } from '@playwright/test';

test('scroll and capture daemon and rate limit sections', async ({ page }) => {
  await page.goto('http://localhost:6260/');
  await page.waitForTimeout(3000);
  
  // Scroll to Daemon Status section
  const daemonSection = page.locator('text=Daemon Status by Workspace');
  await daemonSection.scrollIntoViewIfNeeded({ timeout: 10000 });
  await page.waitForTimeout(1000);
  
  // Take screenshot of daemon section
  await page.screenshot({ path: '/tmp/nco-daemon-section.png' });
  
  // Scroll to AI Rate Limits section
  const rateLimitSection = page.locator('text=AI Rate Limits');
  await rateLimitSection.scrollIntoViewIfNeeded({ timeout: 10000 });
  await page.waitForTimeout(1000);
  
  // Take screenshot of rate limits section
  await page.screenshot({ path: '/tmp/nco-ratelimit-section.png' });
  
  console.log('Screenshots captured successfully');
});
