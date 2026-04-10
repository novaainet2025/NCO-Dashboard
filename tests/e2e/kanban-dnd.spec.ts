import { test, expect } from '@playwright/test';

test('Kanban Drag and Drop Execute Test', async ({ page }) => {
  // Navigate to Kanban page
  await page.goto('http://localhost:6260/kanban');
  await page.waitForLoadState('domcontentloaded');
  await page.waitForTimeout(3000);

  // Screenshot initial state
  await page.screenshot({ path: 'temp-ing/kanban-dnd-1-initial.png', fullPage: true });
  console.log('Screenshot 1: Initial page saved');

  // Check for tasks
  const taskCards = await page.locator('[class*="rounded-lg"][class*="cursor"]').count();
  console.log(`Found ${taskCards} task cards`);

  // Check console logs
  page.on('console', msg => {
    if (msg.text().includes('[KanbanStore]')) {
      console.log('Browser console:', msg.text());
    }
  });

  // If there are pending tasks, try to drag one to in_progress
  const pendingColumn = page.locator('[data-column-id="pending"], .kanban-column').first();
  const firstTask = page.locator('[class*="rounded-lg"][class*="cursor-grab"]').first();

  if (await firstTask.isVisible()) {
    console.log('Found a draggable task');

    // Get task info
    const taskTitle = await firstTask.locator('h4').textContent();
    console.log('Task title:', taskTitle);

    // Click on the task to see details
    await firstTask.click();
    await page.waitForTimeout(1000);

    // Screenshot with details panel
    await page.screenshot({ path: 'temp-ing/kanban-dnd-2-details.png', fullPage: true });
    console.log('Screenshot 2: Task details panel saved');

    // Check for Execute button
    const executeBtn = page.locator('button:has-text("Execute"), button:has-text("Retry")');
    if (await executeBtn.isVisible()) {
      console.log('Execute button is visible');
    }
  } else {
    console.log('No draggable tasks found');
  }

  // Wait and take final screenshot
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'temp-ing/kanban-dnd-3-final.png', fullPage: true });
  console.log('Screenshot 3: Final state saved');
});
