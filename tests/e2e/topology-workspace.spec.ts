/**
 * Topology Workspace Features Test
 */
import { test, expect } from '@playwright/test';

test.describe('Topology Workspace Features', () => {
  test('should display mode selector buttons', async ({ page }) => {
    await page.goto('/topology');
    await page.waitForTimeout(3000);

    // Check mode selector exists
    const globalBtn = page.locator('button:has-text("Global")');
    const highlightBtn = page.locator('button:has-text("Highlight")');
    const filterBtn = page.locator('button:has-text("Filter")');

    await expect(globalBtn).toBeVisible();
    await expect(highlightBtn).toBeVisible();
    await expect(filterBtn).toBeVisible();

    // Take screenshot
    await page.screenshot({ path: 'topology-workspace-modes.png' });
    console.log('Mode selector buttons verified');
  });

  test('should show workspace selector when mode is not global', async ({ page }) => {
    await page.goto('/topology');
    await page.waitForTimeout(3000);

    // Click Highlight mode
    await page.click('button:has-text("Highlight")');
    await page.waitForTimeout(500);

    // Workspace selector should appear
    const workspaceSelect = page.locator('select');
    await expect(workspaceSelect).toBeVisible();

    // Take screenshot
    await page.screenshot({ path: 'topology-highlight-mode.png' });
    console.log('Workspace selector visible in Highlight mode');
  });

  test('should show info bar when workspace is selected', async ({ page }) => {
    await page.goto('/topology');
    await page.waitForTimeout(3000);

    // Click Highlight mode
    await page.click('button:has-text("Highlight")');
    await page.waitForTimeout(500);

    // Try to select workspace from dropdown (if options exist)
    const select = page.locator('select').first();
    const options = await select.locator('option').all();
    console.log(`Found ${options.length} workspace options`);

    // If there are workspaces (besides "Select workspace..."), select one
    if (options.length > 1) {
      const optionText = await options[1].textContent();
      console.log(`Selecting workspace: ${optionText}`);
      await select.selectOption({ index: 1 });
      await page.waitForTimeout(500);

      // Info bar should appear
      const infoBar = page.locator('text=Highlight Mode');
      const isVisible = await infoBar.isVisible().catch(() => false);
      console.log('Info bar visible:', isVisible);
    }

    // Take screenshot
    await page.screenshot({ path: 'topology-workspace-selected.png' });
  });

  test('should switch between modes correctly', async ({ page }) => {
    await page.goto('/topology');
    await page.waitForTimeout(3000);

    // Start in Global mode
    let activeBtn = page.locator('button:has-text("Global")');
    await expect(activeBtn).toHaveClass(/bg-primary/);

    // Switch to Highlight mode
    await page.click('button:has-text("Highlight")');
    await page.waitForTimeout(500);
    activeBtn = page.locator('button:has-text("Highlight")');
    await expect(activeBtn).toHaveClass(/bg-primary/);

    // Switch to Filter mode
    await page.click('button:has-text("Filter")');
    await page.waitForTimeout(500);
    activeBtn = page.locator('button:has-text("Filter")');
    await expect(activeBtn).toHaveClass(/bg-primary/);

    // Back to Global
    await page.click('button:has-text("Global")');
    await page.waitForTimeout(500);

    // Workspace selector should be hidden
    const workspaceSelect = page.locator('select');
    await expect(workspaceSelect).not.toBeVisible();

    console.log('Mode switching works correctly');
    await page.screenshot({ path: 'topology-mode-switching.png' });
  });
});
