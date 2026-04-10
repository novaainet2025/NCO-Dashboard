/**
 * File Tree Panel Toggle and Resize Test
 */

import { test, expect } from '@playwright/test';

test('file tree page has panel toggle buttons and resize handles', async ({ page }) => {
  // Navigate to file tree
  await page.goto('/file-tree');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1000);

  // Screenshot 1: Initial state with all panels
  await page.screenshot({ path: 'temp-ing/file-tree-panels-01-initial.png', fullPage: true });

  // Check for toggle buttons
  const filesBtn = page.locator('button').filter({ hasText: /파일|Files/ });
  const editorBtn = page.locator('button').filter({ hasText: /편집기|Editor/ });
  const terminalBtn = page.locator('button').filter({ hasText: /터미널|Terminal/ });
  const diagramBtn = page.locator('button').filter({ hasText: /다이어그램|Diagram/ });

  await expect(filesBtn).toBeVisible();
  await expect(editorBtn).toBeVisible();
  await expect(terminalBtn).toBeVisible();
  await expect(diagramBtn).toBeVisible();

  // Click diagram button to open diagram panel
  await diagramBtn.click();
  await page.waitForTimeout(500);

  // Screenshot 2: Diagram panel opened
  await page.screenshot({ path: 'temp-ing/file-tree-panels-02-diagram.png', fullPage: true });

  // Toggle off file tree
  await filesBtn.click();
  await page.waitForTimeout(300);

  // Screenshot 3: File tree hidden
  await page.screenshot({ path: 'temp-ing/file-tree-panels-03-no-filetree.png', fullPage: true });

  // Toggle file tree back on
  await filesBtn.click();
  await page.waitForTimeout(300);

  // Screenshot 4: File tree shown again
  await page.screenshot({ path: 'temp-ing/file-tree-panels-04-filetree-back.png', fullPage: true });

  // Check for resize handle (should be visible as a thin vertical bar)
  const resizeHandle = page.locator('.cursor-ew-resize').first();
  await expect(resizeHandle).toBeVisible();

  console.log('Panel toggle and resize test completed!');
});
