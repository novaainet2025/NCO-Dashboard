/**
 * File Tree Toggle Hidden Test
 */
import { test, expect } from '@playwright/test';

test.describe('File Tree Toggle', () => {
  test.setTimeout(60000);

  test('toggle show hidden files', async ({ page }) => {
    await page.goto('http://localhost:6260/file-tree', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(3000);

    // Screenshot: Before toggle
    await page.screenshot({ path: 'temp-ing/file-tree-before-toggle.png', fullPage: true });

    // Find and click the show hidden button (eye icon)
    const showHiddenBtn = page.locator('button').filter({ has: page.locator('svg.lucide-eye-off, svg.lucide-eye') }).first();
    await showHiddenBtn.click();
    await page.waitForTimeout(4000); // Wait for API response

    // Screenshot: After toggle
    await page.screenshot({ path: 'temp-ing/file-tree-after-toggle.png', fullPage: true });

    // Verify hidden folders are now visible
    const fileTreePanel = page.locator('.w-72.border-r');
    const treeText = await fileTreePanel.textContent();
    console.log('Tree contains .claude:', treeText?.includes('.claude'));
    console.log('Tree contains .nco-workspace:', treeText?.includes('.nco-workspace'));

    // Check for hidden folders
    expect(treeText).toContain('.claude');
    expect(treeText).toContain('.nco-workspace');
  });
});
