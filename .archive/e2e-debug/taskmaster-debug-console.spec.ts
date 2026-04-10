import { test, expect } from '@playwright/test';

test('debug Task Master console output', async ({ page }) => {
  // Collect console messages
  const consoleLogs: string[] = [];
  page.on('console', (msg) => {
    const text = msg.text();
    if (text.includes('[TaskMaster]') || text.includes('AI Metrics') || text.includes('Stats')) {
      consoleLogs.push(`[${msg.type()}] ${text}`);
      console.log(`[Browser] ${text}`);
    }
  });

  await page.goto('http://localhost:6260/tasks?view=taskmaster');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(5000); // Wait for initial data load

  console.log('\n=== Console Logs ===');
  consoleLogs.forEach((log) => console.log(log));

  // Take screenshot
  await page.screenshot({ path: 'temp-ing/taskmaster-debug-console.png', fullPage: true });

  // Check for AI Distribution chart content
  const aiSection = page.locator('section:has(h3:has-text("AI Resource Distribution"))');
  const sectionContent = await aiSection.textContent();
  console.log('\n=== AI Distribution Section Content ===');
  console.log(sectionContent);
});
