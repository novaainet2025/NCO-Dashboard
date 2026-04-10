import { test, expect } from '@playwright/test';

test('Kanban Page Visual Verification', async ({ page }) => {
  // Navigate to Kanban page
  await page.goto('http://localhost:6260/kanban', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);

  // Screenshot 1: Initial page load
  await page.screenshot({ path: 'temp-ing/kanban-verify-1-initial.png', fullPage: true });
  console.log('Screenshot 1: Initial page saved');

  // Check for Kanban columns
  const columns = await page.locator('[class*="kanban"]').count();
  console.log('Found ' + columns + ' kanban elements');

  // Check for task cards
  const taskCards = await page.locator('[class*="card"], [class*="Card"]').count();
  console.log('Found ' + taskCards + ' card elements');

  // Check for execute/play buttons
  const playButtons = await page.locator('button:has(svg)').count();
  console.log('Found ' + playButtons + ' buttons with SVG icons');

  // Click on a task card if exists to open details
  const firstCard = page.locator('[class*="rounded-lg"][class*="cursor"]').first();
  if (await firstCard.isVisible()) {
    await firstCard.click();
    await page.waitForTimeout(1000);
    await page.screenshot({ path: 'temp-ing/kanban-verify-2-task-detail.png', fullPage: true });
    console.log('Screenshot 2: Task detail saved');

    // Check for Execute button in sidebar
    const executeBtn = page.locator('button:has-text("Execute"), button:has-text("Retry")');
    const executeBtnCount = await executeBtn.count();
    console.log('Execute/Retry button count: ' + executeBtnCount);
  }

  // Test drag functionality - check for draggable elements
  const draggable = await page.locator('[class*="cursor-grab"], [draggable="true"]').count();
  console.log('Draggable elements: ' + draggable);

  console.log('Kanban verification complete');
});
