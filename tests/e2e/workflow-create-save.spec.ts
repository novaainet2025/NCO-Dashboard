import { test, expect } from '@playwright/test';

test.describe('Workflow Create and Save', () => {
  test('should create a new workflow and save it', async ({ page }) => {
    // Debug console logs
    page.on('console', msg => {
      const text = msg.text();
      if (text.includes('workflow') || text.includes('Saving') || text.includes('Created')) {
        console.log('CONSOLE:', text);
      }
    });

    // Navigate to workflow editor
    await page.goto('/workflow-editor');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    // Screenshot: Initial list view
    await page.screenshot({ path: 'temp-ing/workflow-test-1-initial.png' });

    // Verify empty list message
    const emptyMessage = page.locator('text=워크플로우가 없습니다');
    await expect(emptyMessage).toBeVisible({ timeout: 5000 });

    // Click "새 워크플로우" button
    const newWorkflowBtn = page.locator('button:has-text("새 워크플로우")');
    await expect(newWorkflowBtn).toBeVisible();
    await newWorkflowBtn.click();
    await page.waitForTimeout(2000);

    // Screenshot: Editor view
    await page.screenshot({ path: 'temp-ing/workflow-test-2-editor.png' });

    // Verify editor is loaded
    const nodeCanvas = page.locator('.react-flow');
    await expect(nodeCanvas).toBeVisible({ timeout: 10000 });

    // Verify default nodes are created
    const nodes = page.locator('.react-flow__node');
    const nodeCount = await nodes.count();
    console.log('Default nodes count:', nodeCount);
    expect(nodeCount).toBeGreaterThanOrEqual(3);

    // Change workflow name
    const nameInput = page.locator('input[placeholder="워크플로우 이름"]');
    await nameInput.fill('');
    await nameInput.fill('테스트 워크플로우');

    // Screenshot: After name change
    await page.screenshot({ path: 'temp-ing/workflow-test-3-named.png' });

    // Click save button
    const saveBtn = page.locator('button:has-text("저장")');
    await expect(saveBtn).toBeVisible();
    await saveBtn.click();
    await page.waitForTimeout(2000);

    // Screenshot: After save
    await page.screenshot({ path: 'temp-ing/workflow-test-4-saved.png' });

    // Verify we're back to list view and workflow exists
    const workflowCard = page.locator('text=테스트 워크플로우').first();
    await expect(workflowCard).toBeVisible({ timeout: 5000 });

    // Screenshot: Final list with new workflow
    await page.screenshot({ path: 'temp-ing/workflow-test-5-list.png' });

    console.log('=== TEST PASSED: Workflow created and saved ===');
  });

  test('should edit an existing workflow and save changes', async ({ page }) => {
    // First create a workflow
    await page.goto('/workflow-editor');
    await page.waitForLoadState('networkidle');

    // If no workflows exist, create one first
    const emptyMessage = page.locator('text=워크플로우가 없습니다');
    const isEmpty = await emptyMessage.isVisible().catch(() => false);

    if (isEmpty) {
      await page.locator('button:has-text("새 워크플로우")').click();
      await page.waitForTimeout(2000);
      await page.locator('input[placeholder="워크플로우 이름"]').fill('편집 테스트');
      await page.locator('button:has-text("저장")').click();
      await page.waitForTimeout(2000);
    }

    // Now find and edit a workflow
    const editBtn = page.locator('button:has-text("NCO 편집")').first();
    await expect(editBtn).toBeVisible({ timeout: 5000 });
    await editBtn.click();
    await page.waitForTimeout(2000);

    // Screenshot: Editor with existing workflow
    await page.screenshot({ path: 'temp-ing/workflow-test-6-edit.png' });

    // Verify editor loaded with workflow data
    const nodes = page.locator('.react-flow__node');
    const nodeCount = await nodes.count();
    console.log('Existing workflow nodes:', nodeCount);
    expect(nodeCount).toBeGreaterThanOrEqual(1);

    // Modify the name
    const nameInput = page.locator('input[placeholder="워크플로우 이름"]');
    const currentName = await nameInput.inputValue();
    await nameInput.fill(currentName + ' (수정됨)');

    // Save changes
    await page.locator('button:has-text("저장")').click();
    await page.waitForTimeout(2000);

    // Screenshot: After editing
    await page.screenshot({ path: 'temp-ing/workflow-test-7-edited.png' });

    // Verify the modified name is shown
    const modifiedName = page.locator('text=(수정됨)').first();
    await expect(modifiedName).toBeVisible({ timeout: 5000 });

    console.log('=== TEST PASSED: Workflow edited and saved ===');
  });

  test('should delete a workflow', async ({ page }) => {
    await page.goto('/workflow-editor');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    // Check if there are any workflows to delete
    const deleteBtn = page.locator('button[title="삭제"]').first();
    const hasWorkflows = await deleteBtn.isVisible().catch(() => false);

    if (!hasWorkflows) {
      // Create a workflow first
      await page.locator('button:has-text("새 워크플로우")').click();
      await page.waitForTimeout(2000);
      await page.locator('input[placeholder="워크플로우 이름"]').fill('삭제 테스트');
      await page.locator('button:has-text("저장")').click();
      await page.waitForTimeout(2000);
    }

    // Screenshot before delete
    await page.screenshot({ path: 'temp-ing/workflow-test-8-before-delete.png' });

    // Count workflows before
    const workflowsBeforeCount = await page.locator('button:has-text("NCO 편집")').count();
    console.log('Workflows before delete:', workflowsBeforeCount);

    // Handle the confirm dialog
    page.on('dialog', async dialog => {
      console.log('Dialog message:', dialog.message());
      await dialog.accept();
    });

    // Click delete button
    await page.locator('button[title="삭제"]').first().click();
    await page.waitForTimeout(1000);

    // Screenshot after delete
    await page.screenshot({ path: 'temp-ing/workflow-test-9-after-delete.png' });

    // Verify workflow count decreased or empty message shown
    const workflowsAfterCount = await page.locator('button:has-text("NCO 편집")').count();
    const emptyAfter = await page.locator('text=워크플로우가 없습니다').isVisible().catch(() => false);

    console.log('Workflows after delete:', workflowsAfterCount);
    expect(workflowsAfterCount < workflowsBeforeCount || emptyAfter).toBeTruthy();

    console.log('=== TEST PASSED: Workflow deleted ===');
  });
});
