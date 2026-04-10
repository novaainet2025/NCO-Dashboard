import { test, expect } from '@playwright/test';

test('verify Task Master data flow', async ({ page }) => {
  // Intercept API calls
  const apiCalls: any[] = [];

  page.on('response', async (response) => {
    const url = response.url();
    if (url.includes('/api/stats') || url.includes('/api/tasks')) {
      try {
        const data = await response.json();
        apiCalls.push({ url, status: response.status(), data });
        console.log(`API Response [${url}]:`, JSON.stringify(data).substring(0, 500));
      } catch (e) {
        // ignore non-json responses
      }
    }
  });

  await page.goto('http://localhost:6260/tasks?view=taskmaster');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(3000);

  // Check stats API was called
  const statsCall = apiCalls.find((c) => c.url.includes('/api/stats'));
  console.log('\n=== Stats API Response ===');
  if (statsCall) {
    console.log('Total:', statsCall.data.total);
    console.log('byAI:', JSON.stringify(statsCall.data.byAI, null, 2));
  }

  // Evaluate what data the component received
  const componentState = await page.evaluate(() => {
    // Try to access React component state via window
    return {
      // Check if AI Distribution section exists with data
      hasAISection: !!document.querySelector('[class*="AIDistributionChart"]'),
      aiDistributionText: document.querySelector('section:has([class*="BarChart"])')
        ? document.querySelector('section:has([class*="BarChart"])')?.textContent
        : 'No AI chart section found',
      // Count visible elements in AI section
      aiMetricsVisible: document.querySelectorAll('.space-y-1 .flex.items-center.justify-between')
        .length,
    };
  });

  console.log('\n=== Component State ===');
  console.log('Has AI Section:', componentState.hasAISection);
  console.log('AI Metrics Visible:', componentState.aiMetricsVisible);

  // Screenshot the AI Distribution area specifically
  const aiSection = page.locator('text=AI Resource Distribution').first();
  if (await aiSection.isVisible()) {
    const parent = aiSection.locator('xpath=ancestor::section[1]');
    await parent.screenshot({ path: 'temp-ing/ai-distribution-section.png' });
    console.log('\nAI Distribution section screenshot saved');
  }

  // Take full page screenshot
  await page.screenshot({ path: 'temp-ing/taskmaster-data-flow.png', fullPage: true });
});
