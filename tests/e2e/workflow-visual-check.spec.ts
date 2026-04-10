import { test } from '@playwright/test';

test('NCOFlowEditor visual check with console logs', async ({ page }) => {
  test.setTimeout(120000);

  // Capture console errors
  const consoleErrors: string[] = [];
  page.on('console', msg => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });

  // Go to n8n control dashboard
  await page.goto('http://localhost:6260/n8n', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3000);

  await page.screenshot({ path: 'temp-ing/nco-editor-1-n8n-initial.png', fullPage: true });
  console.log('Screenshot 1: n8n Control Dashboard');

  // Click Workflows tab
  const workflowsTab = page.locator('button:has-text("Workflows")');
  console.log('Workflows tab count:', await workflowsTab.count());

  if (await workflowsTab.first().isVisible({ timeout: 5000 }).catch(() => false)) {
    await workflowsTab.first().click();
    await page.waitForTimeout(2000);
    console.log('Clicked Workflows tab');
  } else {
    console.log('Workflows tab NOT visible');
  }

  await page.screenshot({ path: 'temp-ing/nco-editor-2-workflows.png', fullPage: true });
  console.log('Screenshot 2: After clicking Workflows');

  // Find Edit button inside workflow card (orange bg-orange-600 button)
  const workflowCards = page.locator('.bg-card');
  console.log('Workflow cards count:', await workflowCards.count());

  // Find Edit button inside the workflow card area
  const editButton = page.locator('.bg-card button.bg-orange-600:has-text("Edit")').first();
  console.log('Edit button in card visible:', await editButton.isVisible({ timeout: 3000 }).catch(() => false));

  if (await editButton.isVisible({ timeout: 5000 }).catch(() => false)) {
    console.log('Found Edit button in workflow card');
    await editButton.click();
    console.log('Clicked Edit button');

    // Wait longer for lazy loading
    await page.waitForTimeout(8000);
  } else {
    console.log('Edit button in workflow card NOT visible');
    // Try alternate selector
    const altEditBtn = page.locator('button.bg-orange-600').first();
    if (await altEditBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await altEditBtn.click();
      console.log('Clicked alternate Edit button');
      await page.waitForTimeout(8000);
    }
  }

  await page.screenshot({ path: 'temp-ing/nco-editor-3-editor.png', fullPage: true });
  console.log('Screenshot 3: Editor view');

  // Check for react-flow
  const reactFlowVisible = await page.locator('.react-flow').isVisible({ timeout: 3000 }).catch(() => false);
  console.log('React Flow visible:', reactFlowVisible);

  // Check for nodes
  if (reactFlowVisible) {
    const nodeCount = await page.locator('.react-flow__node').count();
    console.log('Node count:', nodeCount);
  }

  // Print console errors
  if (consoleErrors.length > 0) {
    console.log('Console errors:');
    consoleErrors.forEach(err => console.log('  -', err.substring(0, 200)));
  } else {
    console.log('No console errors');
  }

  // Check current URL and page state
  console.log('Current URL:', page.url());

  await page.screenshot({ path: 'temp-ing/nco-editor-4-final.png', fullPage: true });
  console.log('Screenshot 4: Final');
});
