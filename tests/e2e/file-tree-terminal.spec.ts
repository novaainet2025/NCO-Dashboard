import { test, expect } from '@playwright/test';

test.describe('File Tree Terminal Path', () => {
  test('terminal should start in selected workspace directory', async ({ page }) => {
    // Navigate to file-tree page
    await page.goto('http://localhost:6260/file-tree');

    // Wait for page to be ready
    await page.waitForTimeout(3000);

    // Take screenshot of initial state
    await page.screenshot({ path: '/tmp/file-tree-initial.png', fullPage: true });

    // Check if workspace selector exists
    const workspaceSelector = page.locator('select').first();
    const selectorVisible = await workspaceSelector.isVisible().catch(() => false);
    console.log('Workspace selector visible:', selectorVisible);

    if (selectorVisible) {
      // Get current selected workspace
      const selectedWorkspace = await workspaceSelector.inputValue();
      console.log('Selected workspace:', selectedWorkspace);
    }

    // Take screenshot
    await page.screenshot({ path: '/tmp/file-tree-after-load.png', fullPage: true });

    console.log('Test completed - check screenshots');
  });

  test('should verify terminal path matches workspace', async ({ page }) => {
    // Navigate to file-tree page
    await page.goto('http://localhost:6260/file-tree');
    await page.waitForTimeout(3000);

    // Select NCO-Dashboard workspace
    const workspaceSelector = page.locator('select').first();

    if (await workspaceSelector.isVisible()) {
      await workspaceSelector.selectOption('NCO-Dashboard');
      console.log('Selected NCO-Dashboard workspace');
      await page.waitForTimeout(1000);
    }

    // Take screenshot after workspace selection
    await page.screenshot({ path: '/tmp/file-tree-workspace-selected.png', fullPage: true });

    // Check if terminal is open, if not click Show Terminal
    const showTerminalBtn = page.locator('button:has-text("Show Terminal")');
    if (await showTerminalBtn.isVisible().catch(() => false)) {
      await showTerminalBtn.click();
      console.log('Clicked Show Terminal');
      await page.waitForTimeout(2000);
    }

    // Click "+" to create new terminal
    const plusBtn = page.locator('button:has-text("+")').first();
    if (await plusBtn.isVisible().catch(() => false)) {
      await plusBtn.click();
      console.log('Created new terminal');
      await page.waitForTimeout(4000);
    }

    // Take screenshot after terminal creation
    await page.screenshot({ path: '/tmp/file-tree-terminal-created.png', fullPage: true });

    // Get terminal text
    const xtermRows = page.locator('.xterm-rows');
    const terminalText = await xtermRows.textContent().catch(() => '');

    console.log('\n=== TERMINAL OUTPUT ===');
    console.log(terminalText?.substring(0, 800) || 'No terminal text found');
    console.log('========================\n');

    // Check for workspace path in terminal
    const hasNCODashboard = terminalText?.includes('NCO-Dashboard');
    const hasMntD = terminalText?.includes('/mnt/d/');

    console.log('Contains NCO-Dashboard:', hasNCODashboard);
    console.log('Contains /mnt/d/:', hasMntD);

    // Final screenshot
    await page.screenshot({ path: '/tmp/file-tree-final.png', fullPage: true });

    // Verify result
    expect(hasNCODashboard || hasMntD).toBeTruthy();
  });
});
