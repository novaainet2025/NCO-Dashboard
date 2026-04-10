/**
 * TaskMaster Button Debug Test
 * Tests the AI 분석, 재시도 buttons in TaskMaster task detail modal
 */

import { test, expect } from '@playwright/test';

test.describe('TaskMaster Buttons Debug', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to TaskMaster page
    await page.goto('http://localhost:6260/tasks?view=taskmaster');
    await page.waitForLoadState('networkidle');
  });

  test('API - Check NCO Gateway availability', async ({ request }) => {
    // Test NCO Gateway health
    try {
      const healthRes = await request.get('http://localhost:6200/health', { timeout: 5000 });
      console.log('[NCO Gateway] Status:', healthRes.status());
      console.log('[NCO Gateway] Available:', healthRes.ok());

      if (healthRes.ok()) {
        const body = await healthRes.json();
        console.log('[NCO Gateway] Response:', JSON.stringify(body));
      }
    } catch (e) {
      console.log('[NCO Gateway] ERROR - Not available:', e);
    }
  });

  test('API - Test analyze endpoint directly', async ({ request }) => {
    // Get a task ID first
    const tasksRes = await request.get('http://localhost:6200/api/tasks?limit=5');
    console.log('[Tasks API] Status:', tasksRes.status());

    if (tasksRes.ok()) {
      const data = await tasksRes.json();
      console.log('[Tasks API] Response:', JSON.stringify(data).slice(0, 500));

      // Find a failed task
      const tasks = data.tasks || [];
      const failedTask = tasks.find((t: any) => t.status === 'failed');

      if (failedTask) {
        console.log('[Found Failed Task]:', failedTask.id);

        // Test analyze endpoint
        const analyzeRes = await request.post(
          `http://localhost:6260/api/task-master/tasks/${failedTask.id}/analyze`,
          {
            data: { ai: 'gemini' },
          }
        );
        console.log('[Analyze API] Status:', analyzeRes.status());
        const analyzeBody = await analyzeRes.text();
        console.log('[Analyze API] Response:', analyzeBody.slice(0, 500));
      } else {
        console.log('[No failed tasks found]');
      }
    }
  });

  test('API - Test retry endpoint directly', async ({ request }) => {
    // Get a task ID first
    const tasksRes = await request.get('http://localhost:6200/api/tasks?limit=5');

    if (tasksRes.ok()) {
      const data = await tasksRes.json();
      const tasks = data.tasks || [];
      const failedTask = tasks.find((t: any) => t.status === 'failed');

      if (failedTask) {
        console.log('[Found Failed Task]:', failedTask.id);

        // Test retry endpoint
        const retryRes = await request.post(
          `http://localhost:6260/api/task-master/tasks/${failedTask.id}/retry`,
          {
            data: { ai: 'gemini', reason: 'Test retry from Playwright' },
          }
        );
        console.log('[Retry API] Status:', retryRes.status());
        const retryBody = await retryRes.text();
        console.log('[Retry API] Response:', retryBody.slice(0, 500));
      }
    }
  });

  test('UI - Open task detail modal and click buttons', async ({ page }) => {
    // Wait for page to load
    await page.waitForTimeout(2000);

    // Take screenshot of initial state
    await page.screenshot({ path: 'temp-ing/taskmaster-buttons-1-initial.png', fullPage: true });

    // Check if there are any projects
    const projectCards = page.locator('[data-testid="project-card"], .cursor-pointer');
    const projectCount = await projectCards.count();
    console.log('[UI] Project cards found:', projectCount);

    if (projectCount > 0) {
      // Click on first project to open detail view
      await projectCards.first().click();
      await page.waitForTimeout(1500);

      await page.screenshot({
        path: 'temp-ing/taskmaster-buttons-2-project-detail.png',
        fullPage: true,
      });

      // Look for failed task items
      const failedItems = page.locator('text=FAILED, text=failed, .text-red-500').first();
      const failedCount = await failedItems.count();
      console.log('[UI] Failed items found:', failedCount);

      // Look for task list items that could be clicked
      const taskItems = page.locator('.cursor-pointer, [role="button"]');
      const taskCount = await taskItems.count();
      console.log('[UI] Clickable items:', taskCount);

      // Try to find and click a task to open detail modal
      const taskListItem = page.locator('text=FAILED').first();
      if (await taskListItem.isVisible()) {
        await taskListItem.click();
        await page.waitForTimeout(1000);

        await page.screenshot({ path: 'temp-ing/taskmaster-buttons-3-modal.png', fullPage: true });

        // Look for the buttons
        const analyzeButton = page.locator('text=AI 분석');
        const retryButton = page.locator('text=재시도');

        console.log('[UI] AI 분석 button visible:', await analyzeButton.isVisible());
        console.log('[UI] 재시도 button visible:', await retryButton.isVisible());

        // Set up network listener
        const requests: string[] = [];
        page.on('request', (req) => {
          if (req.url().includes('/api/task-master/tasks/')) {
            requests.push(`${req.method()} ${req.url()}`);
            console.log('[Network Request]:', req.method(), req.url());
          }
        });

        page.on('response', (res) => {
          if (res.url().includes('/api/task-master/tasks/')) {
            console.log('[Network Response]:', res.status(), res.url());
          }
        });

        // Click AI 분석 button
        if (await analyzeButton.isVisible()) {
          console.log('[UI] Clicking AI 분석 button...');
          await analyzeButton.click();
          await page.waitForTimeout(3000);
          console.log('[UI] Requests made:', requests);

          await page.screenshot({
            path: 'temp-ing/taskmaster-buttons-4-after-analyze.png',
            fullPage: true,
          });
        }

        // Click 재시도 button
        if (await retryButton.isVisible()) {
          console.log('[UI] Clicking 재시도 button...');
          await retryButton.click();
          await page.waitForTimeout(3000);
          console.log('[UI] Requests made:', requests);

          await page.screenshot({
            path: 'temp-ing/taskmaster-buttons-5-after-retry.png',
            fullPage: true,
          });
        }
      }
    } else {
      console.log('[UI] No projects found, looking for direct task view');

      // Try to find task items directly
      const allFailedText = await page.locator('text=failed').all();
      console.log('[UI] Found "failed" text elements:', allFailedText.length);
    }
  });

  test('UI - Check console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(msg.text());
      }
    });

    await page.goto('http://localhost:6260/tasks?view=taskmaster');
    await page.waitForTimeout(3000);

    console.log('[Console Errors]:', errors);

    // Check for any JS errors
    await page.screenshot({ path: 'temp-ing/taskmaster-console-check.png', fullPage: true });
  });
});
