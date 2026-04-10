import { test, expect } from '@playwright/test';

test('Kanban actual drag-and-drop test', async ({ page }) => {
  // Set up console listener BEFORE navigation
  const consoleLogs: string[] = [];
  page.on('console', msg => {
    const text = msg.text();
    if (text.includes('[Kanban') || text.includes('Drag')) {
      consoleLogs.push(text);
      console.log('Browser:', text);
    }
  });

  // Navigate to Kanban page
  await page.goto('http://localhost:6260/kanban');
  await page.waitForLoadState('domcontentloaded');
  await page.waitForTimeout(3000);

  // Screenshot initial state
  await page.screenshot({ path: 'temp-ing/kanban-drag-1-before.png', fullPage: true });

  // Check for task cards with cursor-grab class
  const taskCards = page.locator('[class*="cursor-grab"]');
  const taskCount = await taskCards.count();
  console.log(`Found ${taskCount} task cards with cursor-grab`);

  if (taskCount > 0) {
    const firstTask = taskCards.first();
    const taskTitle = await firstTask.locator('h4').textContent();
    console.log('Dragging task:', taskTitle);

    // Get bounding boxes
    const taskBox = await firstTask.boundingBox();
    const columns = page.locator('[class*="w-72 min-w-72"]');
    const inProgressColumn = columns.nth(1);
    const targetBox = await inProgressColumn.boundingBox();

    if (taskBox && targetBox) {
      console.log('Task start position:', taskBox.x, taskBox.y);
      console.log('Target column position:', targetBox.x, targetBox.y);
      console.log('Distance to move:', targetBox.x - taskBox.x, 'px');

      // Manual drag - more reliable for dnd-kit
      const startX = taskBox.x + taskBox.width / 2;
      const startY = taskBox.y + taskBox.height / 2;
      // Target center of the In Progress column drop zone
      const endX = targetBox.x + targetBox.width / 2;
      const endY = targetBox.y + 150; // Drop near top of column

      console.log(`Dragging from (${startX}, ${startY}) to (${endX}, ${endY})`);

      // Move to start position
      await page.mouse.move(startX, startY);
      await page.waitForTimeout(100);

      // Press down
      await page.mouse.down();
      await page.waitForTimeout(100);

      // Move slowly to trigger dnd-kit (needs 5px distance)
      // First move a bit to activate drag
      await page.mouse.move(startX + 10, startY);
      await page.waitForTimeout(100);

      // Now move in smooth steps to target
      const steps = 20;
      for (let i = 1; i <= steps; i++) {
        const progress = i / steps;
        const currentX = startX + (endX - startX) * progress;
        const currentY = startY + (endY - startY) * progress;
        await page.mouse.move(currentX, currentY);
        await page.waitForTimeout(30);
      }

      // Small pause at target
      await page.waitForTimeout(200);

      // Release
      await page.mouse.up();
      console.log('Manual drag completed at', endX, endY);

      // Wait for UI update
      await page.waitForTimeout(3000);
    }
  }

  // Screenshot after drag
  await page.screenshot({ path: 'temp-ing/kanban-drag-2-after.png', fullPage: true });

  console.log('Total console logs captured:', consoleLogs.length);

  // Check In Progress column count
  const inProgressCount = await page.locator('[class*="w-72 min-w-72"]').nth(1).locator('[class*="cursor-grab"]').count();
  console.log('Tasks in In Progress column:', inProgressCount);
});
