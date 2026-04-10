import { test, expect } from '@playwright/test';

test('Create workflow and verify save', async ({ page }) => {
  // Debug all console logs
  page.on('console', msg => {
    console.log('BROWSER:', msg.text());
  });

  // Navigate to workflow editor
  await page.goto('/workflow-editor');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1000);

  console.log('=== Step 1: Initial load ===');
  await page.screenshot({ path: 'temp-ing/simple-1-initial.png' });

  // Click new workflow button
  console.log('=== Step 2: Create new workflow ===');
  await page.locator('button:has-text("새 워크플로우")').click();
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'temp-ing/simple-2-editor.png' });

  // Check nodes exist
  const nodeCount = await page.locator('.react-flow__node').count();
  console.log('Node count:', nodeCount);
  expect(nodeCount).toBeGreaterThanOrEqual(3);

  // Change workflow name
  console.log('=== Step 3: Change name ===');
  const nameInput = page.locator('input[placeholder="워크플로우 이름"]');
  await nameInput.click();
  await nameInput.fill('Simple Test ' + Date.now());
  await page.screenshot({ path: 'temp-ing/simple-3-named.png' });

  // Click save button
  console.log('=== Step 4: Save workflow ===');
  await page.locator('button:has-text("저장")').click();

  // Wait for save to complete and list to refresh
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'temp-ing/simple-4-after-save.png' });

  // Verify we're on list view by checking for "목록" tab being active or workflow cards
  const listTabActive = await page.locator('button:has-text("목록")').evaluate(el =>
    el.className.includes('bg-orange-600')
  );
  console.log('List tab active:', listTabActive);

  // Check if there are any workflow cards
  const editButtons = await page.locator('button:has-text("NCO 편집")').count();
  console.log('Edit buttons (workflows) found:', editButtons);

  await page.screenshot({ path: 'temp-ing/simple-5-final.png' });

  // Also check the API directly
  const response = await page.evaluate(async () => {
    const res = await fetch('/api/n8n/workflows');
    return res.json();
  });
  console.log('API response:', JSON.stringify(response, null, 2));

  expect(editButtons).toBeGreaterThanOrEqual(1);
});
