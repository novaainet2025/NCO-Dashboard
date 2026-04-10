/**
 * Task Master Fix Verification
 */

import { test, expect } from '@playwright/test';

test('Task Master 세부 내역 복구 확인', async ({ page }) => {
  // Navigate to Task Master
  await page.goto('http://localhost:6260/tasks?view=taskmaster');
  await page.waitForTimeout(3000);

  // Screenshot initial state
  await page.screenshot({
    path: 'temp-ing/taskmaster-fix-1-projects.png',
    fullPage: true,
  });

  // Click on a project with tasks (보안 수정 테스트 has 343 tasks)
  const projectCard = page.locator('text=보안 수정 테스트').first();
  if (await projectCard.isVisible()) {
    await projectCard.click();
    await page.waitForTimeout(2000);

    // Screenshot project detail
    await page.screenshot({
      path: 'temp-ing/taskmaster-fix-2-detail.png',
      fullPage: true,
    });

    // Check for task list
    const taskList = page.locator('[class*="task"], [class*="Task"]');
    const taskCount = await taskList.count();
    console.log(`Found ${taskCount} task elements`);

    // Check for timeline
    const timeline = page.locator('text=Timeline, text=Progress');
    if (await timeline.first().isVisible()) {
      console.log('Timeline visible');
    }

    // Screenshot with tasks
    await page.screenshot({
      path: 'temp-ing/taskmaster-fix-3-tasks.png',
      fullPage: true,
    });
  }

  // Try another project (Dashboard Refactoring)
  await page.click('text=프로젝트 목록');
  await page.waitForTimeout(1000);

  const dashboardProject = page.locator('text=Dashboard Refactoring').first();
  if (await dashboardProject.isVisible()) {
    await dashboardProject.click();
    await page.waitForTimeout(2000);

    await page.screenshot({
      path: 'temp-ing/taskmaster-fix-4-dashboard.png',
      fullPage: true,
    });
  }

  console.log('Task Master fix verification completed');
});
