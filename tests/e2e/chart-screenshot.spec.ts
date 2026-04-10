import { test, expect } from '@playwright/test';

test('Capture Performance Charts section', async ({ page }) => {
  await page.goto('http://localhost:6260/');
  await page.waitForLoadState('networkidle');

  // Wait for page to fully load
  await page.waitForTimeout(5000);

  // Scroll down to charts section
  const chartsSection = page.locator('h3:has-text("AI Performance")').first();
  await chartsSection.scrollIntoViewIfNeeded();
  await page.waitForTimeout(1000);

  // Take screenshot of charts area
  await page.screenshot({
    path: 'tests/screenshots/charts-section.png',
    fullPage: false,
    clip: { x: 300, y: 0, width: 1000, height: 900 }
  });

  // Find Average Response Time section specifically
  const responseTimeSection = page.locator('h3:has-text("Average Response Time by AI")').locator('..');
  await responseTimeSection.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);

  // Check for chart wrapper (indicates data is rendered)
  const hasChart = await responseTimeSection.locator('.recharts-wrapper').isVisible().catch(() => false);
  const hasNoDataMsg = await responseTimeSection.locator('text="No response time data available"').isVisible().catch(() => false);

  // Take screenshot of just the response time section
  const box = await responseTimeSection.boundingBox();
  if (box) {
    await page.screenshot({
      path: 'tests/screenshots/response-time-section.png',
      clip: { x: box.x, y: box.y, width: box.width, height: box.height }
    });
  }

  console.log(`Chart visible: ${hasChart}`);
  console.log(`No data message visible: ${hasNoDataMsg}`);

  // Test assertion
  expect(hasNoDataMsg).toBe(false);
  expect(hasChart).toBe(true);
});
