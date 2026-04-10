import { test, expect } from '@playwright/test';

test('full debug: workflow editor all scenarios', async ({ page }) => {
  const errors: string[] = [];
  const warnings: string[] = [];

  // Capture all console messages
  page.on('console', (msg) => {
    const text = msg.text();
    if (msg.type() === 'error') {
      errors.push('[ERROR] ' + text);
    } else if (msg.type() === 'warning') {
      warnings.push('[WARN] ' + text);
    }
  });

  page.on('pageerror', (err) => {
    errors.push('[PAGE ERROR] ' + err.message + '\n' + err.stack);
  });

  // Test 1: Load list view
  console.log('=== Test 1: Loading list view ===');
  await page.goto('/workflow-editor');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'temp-ing/full-debug-1-list.png' });

  // Test 2: Click edit button on workflow
  console.log('=== Test 2: Clicking edit button ===');
  const editButton = page.locator('button:has-text("NCO 편집")').first();
  if (await editButton.isVisible({ timeout: 3000 }).catch(() => false)) {
    await editButton.click();
    await page.waitForTimeout(3000);
    await page.screenshot({ path: 'temp-ing/full-debug-2-editor.png' });

    // Check for React Flow canvas
    const reactFlow = page.locator('.react-flow');
    const hasReactFlow = await reactFlow.isVisible({ timeout: 5000 }).catch(() => false);
    console.log('React Flow visible: ' + hasReactFlow);

    // Check for nodes
    const nodes = page.locator('.react-flow__node');
    const nodeCount = await nodes.count();
    console.log('Node count: ' + nodeCount);
  }

  // Test 3: Go back to list and try n8n iframe
  console.log('=== Test 3: Testing n8n iframe ===');
  await page.goto('/workflow-editor');
  await page.waitForLoadState('networkidle');
  await page.click('button:has-text("n8n 고급")');
  await page.waitForTimeout(4000);
  await page.screenshot({ path: 'temp-ing/full-debug-3-n8n.png' });

  // Test 4: Click n8n button on specific workflow
  console.log('=== Test 4: Opening workflow in n8n ===');
  await page.goto('/workflow-editor');
  await page.waitForLoadState('networkidle');
  const n8nButton = page.locator('button:has-text("n8n")').first();
  if (await n8nButton.isVisible({ timeout: 3000 }).catch(() => false)) {
    await n8nButton.click();
    await page.waitForTimeout(4000);
    await page.screenshot({ path: 'temp-ing/full-debug-4-n8n-workflow.png' });
  }

  // Print all errors and warnings
  console.log('\n========== ERRORS ==========');
  if (errors.length === 0) {
    console.log('No errors captured');
  } else {
    errors.forEach((e) => console.log(e));
  }

  console.log('\n========== WARNINGS ==========');
  if (warnings.length === 0) {
    console.log('No warnings captured');
  } else {
    warnings.forEach((w) => console.log(w));
  }
  console.log('\n========== END ==========');
});
