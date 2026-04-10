import { test, expect } from '@playwright/test';

test.setTimeout(90000);

test('Web Downloader - Editor and Split Mode Test', async ({ page }) => {
  console.log('=== Web Downloader Editor Test ===');

  // Navigate to web-downloader page
  await page.goto('http://localhost:6260/web-downloader');
  await page.waitForTimeout(3000);

  // Find and click on a completed task's preview button
  const previewBtn = page.locator('button[title*="미리보기"], button[title*="Preview"]').first();
  await previewBtn.click();
  await page.waitForTimeout(2000);

  await page.screenshot({ path: 'temp-ing/wd-editor-01-preview.png', fullPage: true });
  console.log('Screenshot 1: Preview modal opened');

  // Click on 편집 (Edit) button
  const editBtn = page.locator('button:has-text("편집")').first();
  if (await editBtn.isVisible({ timeout: 3000 })) {
    console.log('Edit button found, clicking...');
    await editBtn.click({ force: true });
    await page.waitForTimeout(3000);

    await page.screenshot({ path: 'temp-ing/wd-editor-02-editor.png', fullPage: true });
    console.log('Screenshot 2: Editor mode');

    // Check for Monaco editor
    const monacoEditor = page.locator('.monaco-editor');
    const hasMonaco = await monacoEditor.isVisible({ timeout: 5000 }).catch(() => false);
    console.log(`Monaco editor visible: ${hasMonaco}`);

    // Check for split view (preview + code side by side)
    const splitView = page.locator('[class*="split"], [class*="grid-cols-2"]');
    const hasSplit = await splitView.first().isVisible({ timeout: 3000 }).catch(() => false);
    console.log(`Split view detected: ${hasSplit}`);

    // Check for file tabs or selector
    const fileTabs = page.locator('[role="tablist"], .file-tabs');
    const hasFileTabs = await fileTabs.isVisible({ timeout: 3000 }).catch(() => false);
    console.log(`File tabs visible: ${hasFileTabs}`);

    await page.screenshot({ path: 'temp-ing/wd-editor-03-split.png', fullPage: true });
    console.log('Screenshot 3: Split/Editor view');
  }

  // Test clicking on an element in preview to sync with code
  // This is for testing the element-code sync feature
  const previewFrame = page.frameLocator('iframe').first();
  try {
    // Try to click on an element in the preview
    const heading = previewFrame.locator('h1, h2, .hero-title').first();
    if (await heading.isVisible({ timeout: 3000 }).catch(() => false)) {
      console.log('Heading element found in preview');
      await heading.click();
      await page.waitForTimeout(1500);

      await page.screenshot({ path: 'temp-ing/wd-editor-04-element-click.png', fullPage: true });
      console.log('Screenshot 4: After clicking element in preview');
    }
  } catch (e) {
    console.log('Could not interact with iframe content');
  }

  // Close modal and check final state
  const closeBtn = page.locator('button:has-text("닫기"), button[aria-label="Close"]').first();
  if (await closeBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
    await closeBtn.click();
    await page.waitForTimeout(1000);
  }

  await page.screenshot({ path: 'temp-ing/wd-editor-05-final.png', fullPage: true });
  console.log('Screenshot 5: Final state');

  console.log('=== Editor Test Complete ===');
});
