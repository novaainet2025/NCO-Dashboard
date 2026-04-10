import { test, expect } from '@playwright/test';

test('Edit existing workflow', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
  });
  const page = await context.newPage();

  page.on('console', msg => {
    const text = msg.text();
    if (text.includes('workflow') || text.includes('Saving') || text.includes('Updated') || text.includes('FlowEditor')) {
      console.log('CONSOLE:', text);
    }
  });

  // Navigate to workflow editor
  await page.goto('/workflow-editor', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);

  console.log('=== Step 1: Check existing workflow ===');
  const editBtn = page.locator('button:has-text("NCO 편집")').first();
  const hasWorkflow = await editBtn.isVisible();
  console.log('Has existing workflow:', hasWorkflow);

  if (!hasWorkflow) {
    console.log('No workflow to edit, creating one first');
    await page.locator('button:has-text("새 워크플로우")').click();
    await page.waitForTimeout(2000);
    await page.locator('button:has-text("저장")').click();
    await page.waitForTimeout(2000);
  }

  // Click edit button
  console.log('=== Step 2: Open editor ===');
  await page.locator('button:has-text("NCO 편집")').first().click();
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'temp-ing/edit-1-editor.png' });

  // Verify workflow is loaded with nodes
  const nodeCount = await page.locator('.react-flow__node').count();
  console.log('Loaded node count:', nodeCount);
  expect(nodeCount).toBeGreaterThanOrEqual(1);

  // Get current workflow name
  const nameInput = page.locator('input[placeholder="워크플로우 이름"]');
  const currentName = await nameInput.inputValue();
  console.log('Current name:', currentName);

  // Update the name
  const newName = currentName + ' (Edited)';
  await nameInput.fill(newName);
  await page.screenshot({ path: 'temp-ing/edit-2-renamed.png' });

  // Wait for PUT request
  console.log('=== Step 3: Save changes ===');
  const apiCallPromise = page.waitForResponse(resp =>
    resp.url().includes('/api/n8n/workflows') && resp.request().method() === 'PUT'
  );

  await page.locator('button:has-text("저장")').click();

  const apiResponse = await apiCallPromise;
  console.log('API response status:', apiResponse.status());
  const responseJson = await apiResponse.json();
  console.log('Workflow updated:', responseJson.success);

  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'temp-ing/edit-3-saved.png' });

  // Verify the updated name is shown in the list
  const updatedCard = page.locator(`text=${newName}`);
  await expect(updatedCard).toBeVisible({ timeout: 5000 });

  console.log('=== TEST PASSED: Workflow edited successfully ===');

  await context.close();
});
