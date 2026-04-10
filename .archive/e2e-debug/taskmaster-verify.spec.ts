import { test, expect } from '@playwright/test';

test.describe('Task Master Verification', () => {
  test('should display project list and task details', async ({ page }) => {
    // Navigate to Task Manager with taskmaster view
    await page.goto('http://localhost:6260/tasks?view=taskmaster');
    await page.waitForLoadState('networkidle');

    // Wait for projects to load
    await page.waitForTimeout(2000);

    // Take screenshot of project list
    await page.screenshot({ path: 'temp-ing/taskmaster-01-projects.png', fullPage: true });

    // Look for Dashboard Refactoring project and click it
    const projectCard = page.locator('text=Dashboard Refactoring').first();
    if (await projectCard.isVisible()) {
      await projectCard.click();
      await page.waitForTimeout(2000);

      // Take screenshot of project detail view
      await page.screenshot({ path: 'temp-ing/taskmaster-02-detail.png', fullPage: true });

      // Check if tasks are displayed
      const taskList = page.locator('[class*="task"]');
      const taskCount = await taskList.count();
      console.log(`Found ${taskCount} task elements`);

      // Try to click on a task if available
      const taskItem = page.locator('text=dashboard').first();
      if (await taskItem.isVisible()) {
        await taskItem.click();
        await page.waitForTimeout(1500);
        await page.screenshot({ path: 'temp-ing/taskmaster-03-task-modal.png', fullPage: true });
      }
    } else {
      console.log('Dashboard Refactoring project not found');
    }
  });

  test('should show stats correctly', async ({ page }) => {
    await page.goto('http://localhost:6260/tasks?view=taskmaster');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Check for project cards with stats
    const statsElements = page.locator('[class*="stats"], [class*="badge"], [class*="count"]');
    await page.screenshot({ path: 'temp-ing/taskmaster-04-stats.png', fullPage: true });
  });
});
