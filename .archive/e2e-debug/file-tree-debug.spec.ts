import { test, expect } from '@playwright/test';

test('debug file-tree page', async ({ page }) => {
  // Capture console logs
  const consoleLogs: string[] = [];
  const consoleErrors: string[] = [];

  page.on('console', (msg) => {
    const text = msg.text();
    if (msg.type() === 'error') {
      consoleErrors.push(text);
    } else {
      consoleLogs.push('[' + msg.type() + '] ' + text);
    }
  });

  page.on('pageerror', (error) => {
    consoleErrors.push('Page Error: ' + error.message);
  });

  await page.goto('http://localhost:6260/file-tree');
  await page.waitForTimeout(5000);

  // Take screenshot
  await page.screenshot({ path: '/tmp/nco-file-tree-debug.png', fullPage: true });

  // Print errors
  if (consoleErrors.length > 0) {
    console.log('\n=== Console Errors ===');
    consoleErrors.forEach((e) => console.log(e));
  }

  // Check for visible elements
  console.log('\n=== Page State ===');

  // Check workspace dropdown
  const workspaceDropdown = page.locator('select');
  const dropdownVisible = await workspaceDropdown
    .first()
    .isVisible()
    .catch(() => false);
  console.log('Workspace dropdown visible:', dropdownVisible);

  // Check file tree
  const fileTree = page.locator('[role="tree"]').first();
  const fileTreeVisible = await fileTree.isVisible().catch(() => false);
  console.log('File tree visible:', fileTreeVisible);

  // Check error message
  const errorMessage = page.locator('text=/error|Error|failed|Failed/i');
  const errorCount = await errorMessage.count();
  console.log('Error messages found:', errorCount);

  if (errorCount > 0) {
    const firstError = await errorMessage.first().textContent();
    console.log('First error:', firstError);
  }

  console.log('\n=== Test Complete ===');
});
