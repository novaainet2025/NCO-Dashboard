import { test, expect } from '@playwright/test';

test.describe('Plan-Kanban Sync Verification', () => {
  test('capture Kanban page with auto-created tasks', async ({ page }) => {
    await page.goto('http://localhost:6260/kanban');
    await page.waitForTimeout(2000);

    // Expand NCO-Dashboard workspace
    const ncoBtn = page.locator('button:has-text("NCO-Dashboard")').first();
    if (await ncoBtn.isVisible()) {
      await ncoBtn.click();
      await page.waitForTimeout(1000);
    }

    await page.screenshot({ path: 'temp-ing/plan-kanban-1-board.png', fullPage: false });
    console.log('Screenshot: temp-ing/plan-kanban-1-board.png');
  });

  test('verify Plan API response', async ({ request }) => {
    const response = await request.get('http://localhost:6260/api/plans/');
    expect(response.ok()).toBeTruthy();

    const data = await response.json();
    console.log(`Plans count: ${data.plans?.length || 0}`);

    // Find our test plan
    const testPlan = data.plans?.find((p: any) => p.title?.includes('AUTO-TASK-TEST'));
    if (testPlan) {
      console.log(`Test Plan Status: ${testPlan.status}`);
      console.log(`Registered Tasks: ${testPlan.taskIds?.length || 0}`);
      expect(testPlan.taskIds?.length).toBeGreaterThan(0);
    }
  });

  test('verify Tasks API response', async ({ request }) => {
    const response = await request.get('http://localhost:6260/api/tasks?workspace=NCO-Dashboard&limit=10');
    expect(response.ok()).toBeTruthy();

    const data = await response.json();
    console.log(`Tasks count: ${data.tasks?.length || 0}`);

    // Check for auto-created tasks
    const autoTasks = data.tasks?.filter((t: any) => t.prompt?.includes('AUTO-'));
    console.log(`Auto-created tasks: ${autoTasks?.length || 0}`);

    if (autoTasks?.length > 0) {
      autoTasks.forEach((t: any) => {
        console.log(`  - ${t.prompt} | AI: ${t.ai} | Status: ${t.status}`);
      });
    }
  });
});
