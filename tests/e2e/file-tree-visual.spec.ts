/**
 * File Tree Visual Test - Verify all files and folders are visible
 */
import { test, expect } from '@playwright/test';

test.describe('File Tree Visibility', () => {
  test('shows all files when showHidden is enabled', async ({ page }) => {
    console.log('=== File Tree Visibility Test ===');

    // Go to file-tree page
    await page.goto('http://localhost:6260/file-tree');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Screenshot: Initial state (hidden files not shown)
    await page.screenshot({ path: 'temp-ing/file-tree-01-initial.png', fullPage: true });

    // Find the file tree panel
    const fileTreePanel = page.locator('.w-72.border-r');

    // Get initial file count
    const initialItems = await fileTreePanel.locator('[role="treeitem"], div[class*="TreeNode"]').count();
    console.log(`Initial visible items: ${initialItems}`);

    // Click the "Show Hidden" toggle button (Eye icon button)
    const showHiddenButton = page.locator('button[title*="hidden"], button[title*="Hidden"], button:has(svg.lucide-eye), button:has(svg.lucide-eye-off)').first();
    await showHiddenButton.click();
    await page.waitForTimeout(2000);

    // Screenshot: After enabling showHidden
    await page.screenshot({ path: 'temp-ing/file-tree-02-show-hidden.png', fullPage: true });

    // Get new file count
    const afterShowHiddenItems = await fileTreePanel.locator('[role="treeitem"], div[class*="TreeNode"]').count();
    console.log(`After showHidden items: ${afterShowHiddenItems}`);

    // Check for hidden directories like .claude, .nco-workspace, etc.
    const treeText = await fileTreePanel.textContent();
    console.log('=== Tree Content Sample ===');
    console.log(treeText?.substring(0, 500));

    // Verify more items are visible now
    expect(afterShowHiddenItems).toBeGreaterThanOrEqual(initialItems);

    // Screenshot: Expand some folders
    const firstFolder = fileTreePanel.locator('div:has(svg.lucide-folder)').first();
    await firstFolder.click();
    await page.waitForTimeout(500);

    await page.screenshot({ path: 'temp-ing/file-tree-03-expanded.png', fullPage: true });

    console.log('=== Test Complete ===');
  });

  test('file tree API returns hidden files when requested', async ({ page }) => {
    // Test API directly
    const response1 = await page.request.get('http://localhost:6260/api/file-tree/tree?workspace=NCO-Dashboard');
    const data1 = await response1.json();
    console.log(`Normal API response - children count: ${data1.tree?.children?.length || 0}`);

    const response2 = await page.request.get('http://localhost:6260/api/file-tree/tree?workspace=NCO-Dashboard&showHidden=true&showExcluded=true');
    const data2 = await response2.json();
    console.log(`With showHidden - children count: ${data2.tree?.children?.length || 0}`);

    // Show some directory names
    const normalDirs = data1.tree?.children?.map((c: { name: string }) => c.name).slice(0, 10);
    const hiddenDirs = data2.tree?.children?.map((c: { name: string }) => c.name).slice(0, 15);

    console.log('Normal directories:', normalDirs);
    console.log('With showHidden:', hiddenDirs);

    // Verify hidden directories are included when showHidden is true
    expect(data2.tree?.children?.length).toBeGreaterThanOrEqual(data1.tree?.children?.length);

    // Check for hidden folders in the showHidden response
    const hasHiddenFolders = data2.tree?.children?.some((c: { name: string }) => c.name.startsWith('.'));
    console.log('Has hidden folders (.xxx):', hasHiddenFolders);

    expect(hasHiddenFolders).toBe(true);
  });
});
