import { test, expect } from '@playwright/test';

test('DEBUG: Check edge creation logs', async ({ page }) => {
  page.on('console', (msg) => {
    const text = msg.text();
    if (text.includes('[NCOFlowEditor]')) {
      console.log(text);
    }
  });

  await page.goto('/workflow-editor');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1000);

  // Click 목록 to ensure list view
  await page.click('button:has-text("목록")');
  await page.waitForTimeout(1000);

  // Click first NCO 편집 button
  const editBtn = page.locator('button:has-text("NCO 편집")').first();
  await editBtn.click();
  await page.waitForTimeout(3000);

  // Check edges
  const edgeCount = await page.locator('.react-flow__edge').count();
  console.log('Final edge count: ' + edgeCount);

  await page.screenshot({ path: 'temp-ing/edges-debug.png', fullPage: true });
});
