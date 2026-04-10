import { test, expect } from '@playwright/test';

test('debug: edit workflow from list and capture errors', async ({ page }) => {
  // Listen for console errors
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push('[Console Error] ' + msg.text());
    }
  });

  page.on('pageerror', (err) => {
    errors.push('[Page Error] ' + err.message);
  });

  await page.goto('/workflow-editor');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1000);

  // Screenshot list view
  await page.screenshot({ path: 'temp-ing/debug-1-list.png' });
  console.log('Screenshot: debug-1-list.png');

  // Check if there are workflows in the list
  const editButton = page.locator('button:has-text("NCO 편집")').first();
  const hasEditButton = await editButton.isVisible({ timeout: 3000 }).catch(() => false);

  if (hasEditButton) {
    console.log('Found edit button, clicking...');
    await editButton.click();
    await page.waitForTimeout(3000);

    // Screenshot after edit click
    await page.screenshot({ path: 'temp-ing/debug-2-after-edit.png' });
    console.log('Screenshot: debug-2-after-edit.png');
  } else {
    console.log('No workflows with edit button found in list');
  }

  // Also test n8n iframe
  await page.goto('/workflow-editor');
  await page.waitForLoadState('networkidle');
  await page.click('button:has-text("n8n 고급")');
  await page.waitForTimeout(4000);
  await page.screenshot({ path: 'temp-ing/debug-3-n8n-iframe.png' });
  console.log('Screenshot: debug-3-n8n-iframe.png');

  // Print all captured errors
  console.log('\n=== Captured Errors ===');
  if (errors.length === 0) {
    console.log('No JavaScript errors captured');
  } else {
    errors.forEach((e, i) => console.log(i + 1 + '. ' + e));
  }
  console.log('=== End Errors ===\n');
});
