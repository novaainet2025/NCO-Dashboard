import { test, expect } from '@playwright/test';

test('Analyze neura.framer.ai download', async ({ page }) => {
  test.setTimeout(120000);

  // Go to web downloader page
  await page.goto('http://localhost:6260/web-downloader');
  await page.waitForTimeout(3000);

  // Take initial screenshot
  await page.screenshot({ path: 'temp-ing/framer-analysis-1-initial.png', fullPage: true });

  // Click on neura.framer.ai task
  const neuraTask = page.locator('text=neura.framer.ai').first();
  if (await neuraTask.isVisible()) {
    await neuraTask.click();
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'temp-ing/framer-analysis-2-task-selected.png', fullPage: true });
  }

  // Look for preview/editor button
  const previewBtn = page.locator('button:has-text("Preview"), button:has-text("미리보기"), button:has-text("Editor"), button:has-text("편집")').first();
  if (await previewBtn.isVisible()) {
    await previewBtn.click();
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'temp-ing/framer-analysis-3-preview.png', fullPage: true });
  }

  // Check for any comparison/analysis UI
  const compareBtn = page.locator('button:has-text("Compare"), button:has-text("비교"), button:has-text("Analyze")').first();
  if (await compareBtn.isVisible()) {
    await compareBtn.click();
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'temp-ing/framer-analysis-4-compare.png', fullPage: true });
  }

  // Look for detail panel
  await page.screenshot({ path: 'temp-ing/framer-analysis-5-detail.png', fullPage: true });

  console.log('Analysis test completed');
});
