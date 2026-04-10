/**
 * Simple Topology Page Test
 */
import { test, expect } from '@playwright/test';

test('topology page renders', async ({ page }) => {
  // Go directly to topology URL
  const response = await page.goto('/topology', { timeout: 30000 });
  console.log('Response status:', response?.status());

  // Wait for page content
  await page.waitForTimeout(5000);

  // Take screenshot
  await page.screenshot({ path: 'topology-direct.png', fullPage: true });

  // Check page loaded
  const content = await page.content();
  console.log('Page has content:', content.length > 0);
  console.log('Has System Topology text:', content.includes('System Topology'));

  // Check for any visible text
  const bodyText = await page.locator('body').textContent();
  console.log('Body text preview:', bodyText?.substring(0, 500));
});
