import { test, expect } from '@playwright/test';

test.setTimeout(60000);

test('Web Downloader - Preview and Editor Test', async ({ page }) => {
  console.log('=== Web Downloader Test ===');
  
  // Navigate to web-downloader page
  await page.goto('http://localhost:6260/web-downloader');
  await page.waitForTimeout(2000);
  
  // Check page loaded
  const title = await page.locator('h1, h2').first().textContent();
  console.log(`Page title: ${title}`);
  
  await page.screenshot({ path: 'temp-ing/web-downloader-01-initial.png', fullPage: true });
  console.log('Screenshot 1: Initial page');
  
  // Check for download tasks
  const tasks = page.locator('[data-testid="download-task"], .download-task, .task-item');
  const taskCount = await tasks.count();
  console.log(`Download tasks found: ${taskCount}`);
  
  // Look for completed downloads
  const completedTasks = page.locator('text=completed, text=100%').first();
  const hasCompleted = await completedTasks.isVisible({ timeout: 3000 }).catch(() => false);
  console.log(`Completed tasks visible: ${hasCompleted}`);
  
  // Check for preview button
  const previewBtn = page.locator('button:has-text("Preview"), button:has-text("미리보기")').first();
  const hasPreview = await previewBtn.isVisible({ timeout: 3000 }).catch(() => false);
  console.log(`Preview button visible: ${hasPreview}`);
  
  if (hasPreview) {
    await previewBtn.click();
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'temp-ing/web-downloader-02-preview.png', fullPage: true });
    console.log('Screenshot 2: Preview mode');
  }
  
  // Check for editor/code view
  const editorBtn = page.locator('button:has-text("Editor"), button:has-text("Code"), button:has-text("편집")').first();
  const hasEditor = await editorBtn.isVisible({ timeout: 3000 }).catch(() => false);
  console.log(`Editor button visible: ${hasEditor}`);
  
  if (hasEditor) {
    await editorBtn.click();
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'temp-ing/web-downloader-03-editor.png', fullPage: true });
    console.log('Screenshot 3: Editor mode');
  }
  
  // Check for split view
  const splitBtn = page.locator('button:has-text("Split"), button:has-text("분할")').first();
  const hasSplit = await splitBtn.isVisible({ timeout: 3000 }).catch(() => false);
  console.log(`Split button visible: ${hasSplit}`);
  
  if (hasSplit) {
    await splitBtn.click();
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'temp-ing/web-downloader-04-split.png', fullPage: true });
    console.log('Screenshot 4: Split view');
  }
  
  // Final screenshot
  await page.screenshot({ path: 'temp-ing/web-downloader-05-final.png', fullPage: true });
  console.log('Screenshot 5: Final state');
  
  console.log('=== Test Complete ===');
});
