import { test, expect } from '@playwright/test';

test.describe('Performance Charts Visual Verification', () => {
  test('Average Response Time chart should display data', async ({ page }) => {
    // Navigate to dashboard
    await page.goto('http://localhost:6260/');

    // Wait for the page to load
    await page.waitForLoadState('networkidle');

    // Wait for the stats API to be called
    const statsResponse = await page.waitForResponse(
      (response) => response.url().includes('/api/stats') && response.status() === 200,
      { timeout: 10000 }
    );

    // Verify the API returns avg_duration_ms data
    const statsData = await statsResponse.json();
    console.log('Stats API Response:', JSON.stringify(statsData, null, 2));

    // Check that byAI has avg_duration_ms values
    expect(statsData.byAI).toBeDefined();
    const aiNames = Object.keys(statsData.byAI);
    expect(aiNames.length).toBeGreaterThan(0);

    // Verify at least one AI has avg_duration_ms > 0
    const hasAvgDuration = aiNames.some(
      (ai) => statsData.byAI[ai].avg_duration_ms && statsData.byAI[ai].avg_duration_ms > 0
    );
    expect(hasAvgDuration).toBe(true);

    // Wait for charts to render
    await page.waitForTimeout(2000);

    // Find the Average Response Time chart section
    const responseTimeSection = page
      .locator('h3:has-text("Average Response Time by AI")')
      .locator('..');
    await expect(responseTimeSection).toBeVisible();

    // Check if "No response time data available" message is NOT shown
    const noDataMessage = responseTimeSection.locator('text="No response time data available"');
    const hasNoDataMessage = await noDataMessage.isVisible().catch(() => false);

    if (hasNoDataMessage) {
      // Take screenshot for debugging
      await page.screenshot({
        path: 'tests/screenshots/response-time-no-data.png',
        fullPage: true,
      });
      console.log('ERROR: "No response time data available" is shown despite API having data');

      // Debug: Log what the frontend received
      const statsFromPage = await page.evaluate(async () => {
        const response = await fetch('/api/stats');
        return response.json();
      });
      console.log('Stats from page context:', JSON.stringify(statsFromPage, null, 2));
    }

    // Verify chart is displayed (should have recharts-wrapper)
    const chartWrapper = responseTimeSection.locator('.recharts-wrapper');

    // Either chart should be visible OR we take a screenshot to investigate
    if (await chartWrapper.isVisible().catch(() => false)) {
      console.log('SUCCESS: Chart is visible with data');
      await page.screenshot({
        path: 'tests/screenshots/response-time-with-data.png',
        fullPage: true,
      });
    } else {
      await page.screenshot({ path: 'tests/screenshots/response-time-debug.png', fullPage: true });
    }

    // The test should fail if no data message is shown
    expect(hasNoDataMessage).toBe(false);
  });

  test('Success Rate by AI chart should display data', async ({ page }) => {
    await page.goto('http://localhost:6260/');
    await page.waitForLoadState('networkidle');

    // Wait for charts to render
    await page.waitForTimeout(2000);

    // Find the Success Rate chart section
    const successRateSection = page.locator('h3:has-text("Success Rate by AI")').locator('..');
    await expect(successRateSection).toBeVisible();

    // Verify chart wrapper exists
    const chartWrapper = successRateSection.locator('.recharts-wrapper');
    await expect(chartWrapper).toBeVisible();

    // Take screenshot
    await page.screenshot({ path: 'tests/screenshots/success-rate-chart.png', fullPage: true });

    console.log('SUCCESS: Success Rate chart is visible');
  });
});
