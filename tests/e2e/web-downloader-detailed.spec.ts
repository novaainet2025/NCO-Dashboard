import { test, expect } from '@playwright/test';

test.setTimeout(120000);

test('Web Downloader - Detailed Feature Test', async ({ page }) => {
  console.log('=== Web Downloader Detailed Test ===');

  // Navigate to web-downloader page
  await page.goto('http://localhost:6260/web-downloader');
  await page.waitForTimeout(3000);

  await page.screenshot({ path: 'temp-ing/wd-01-initial.png', fullPage: true });
  console.log('Screenshot 1: Initial page');

  // Find download task cards
  const taskCards = page.locator('.bg-card, [class*="card"]').filter({ hasText: 'completed' });
  const taskCount = await taskCards.count();
  console.log(`Completed task cards: ${taskCount}`);

  if (taskCount > 0) {
    // Click on first completed task to see details
    const firstTask = taskCards.first();
    await firstTask.click();
    await page.waitForTimeout(1500);

    await page.screenshot({ path: 'temp-ing/wd-02-task-selected.png', fullPage: true });
    console.log('Screenshot 2: Task selected');
  }

  // Look for action buttons with icons (preview, edit, compare, etc.)
  // These are typically in the task card footer
  const actionButtons = page.locator('button svg, button[title], [role="button"]').filter({ has: page.locator('svg') });
  const actionCount = await actionButtons.count();
  console.log(`Action buttons with icons: ${actionCount}`);

  // Find preview/view button (eye icon or 미리보기)
  const previewBtn = page.locator('button[title*="Preview"], button[title*="미리보기"], button:has(svg[class*="eye"])').first();
  if (await previewBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
    console.log('Preview button found');
    await previewBtn.click();
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'temp-ing/wd-03-preview.png', fullPage: true });
    console.log('Screenshot 3: Preview mode');
  }

  // Find local server button (로컬 서버 시작)
  const localServerBtn = page.locator('button:has-text("Local"), button:has-text("로컬 서버")').first();
  if (await localServerBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
    console.log('Local server button found');
  }

  // Find comparison button
  const compareBtn = page.locator('button[title*="Compare"], button[title*="비교"]').first();
  if (await compareBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
    console.log('Compare button found');
  }

  // Find files/folder button
  const filesBtn = page.locator('button[title*="Files"], button[title*="파일"]').first();
  if (await filesBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
    console.log('Files button found');
    await filesBtn.click();
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'temp-ing/wd-04-files.png', fullPage: true });
    console.log('Screenshot 4: Files view');
  }

  // Check Next.js tab
  const nextjsTab = page.locator('button:has-text("Next.js"), [role="tab"]:has-text("Next.js")').first();
  if (await nextjsTab.isVisible({ timeout: 2000 }).catch(() => false)) {
    console.log('Next.js tab found');
    await nextjsTab.click();
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'temp-ing/wd-05-nextjs.png', fullPage: true });
    console.log('Screenshot 5: Next.js tab');
  }

  // Check Test Results tab
  const testResultsTab = page.locator('button:has-text("테스트 결과"), [role="tab"]:has-text("테스트")').first();
  if (await testResultsTab.isVisible({ timeout: 2000 }).catch(() => false)) {
    console.log('Test Results tab found');
    await testResultsTab.click();
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'temp-ing/wd-06-test-results.png', fullPage: true });
    console.log('Screenshot 6: Test results');
  }

  // Go back to downloads tab
  const downloadsTab = page.locator('button:has-text("다운로드"), [role="tab"]:has-text("다운로드")').first();
  if (await downloadsTab.isVisible({ timeout: 2000 }).catch(() => false)) {
    await downloadsTab.click();
    await page.waitForTimeout(1500);
  }

  // Test the first task's preview iframe
  const previewIframe = page.locator('iframe[src*="localhost"], iframe[src*="preview"]').first();
  if (await previewIframe.isVisible({ timeout: 3000 }).catch(() => false)) {
    console.log('Preview iframe found');
    await page.screenshot({ path: 'temp-ing/wd-07-iframe-preview.png', fullPage: true });
  }

  // Final screenshot
  await page.screenshot({ path: 'temp-ing/wd-08-final.png', fullPage: true });
  console.log('Screenshot 8: Final state');

  console.log('=== Detailed Test Complete ===');
});
