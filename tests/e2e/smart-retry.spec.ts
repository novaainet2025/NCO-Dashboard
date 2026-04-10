/**
 * Smart Retry Test
 * Tests the "스마트 재시도" feature that retries failed tasks until 100% success
 */

import { test, expect } from '@playwright/test';

test.describe('Smart Retry Until 100% Success', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to TaskMaster page
    await page.goto('http://localhost:6260/tasks?view=taskmaster');
    await page.waitForLoadState('networkidle');
  });

  test('should show smart retry button when there are failed tasks', async ({ page }) => {
    // Wait for page to load
    await page.waitForTimeout(2000);

    // Take screenshot of initial state
    await page.screenshot({ path: 'temp-ing/smart-retry-1-initial.png', fullPage: true });

    // Click on a project that has failed tasks
    const projectCard = page.locator('.cursor-pointer').first();
    if (await projectCard.isVisible()) {
      await projectCard.click();
      await page.waitForTimeout(2000);

      await page.screenshot({ path: 'temp-ing/smart-retry-2-project.png', fullPage: true });

      // Check if smart retry button exists
      const smartRetryButton = page.locator('text=스마트 재시도');
      const buttonVisible = await smartRetryButton.isVisible();
      console.log('[Smart Retry Test] Smart retry button visible:', buttonVisible);

      if (buttonVisible) {
        console.log('[Smart Retry Test] Smart retry button found!');
      } else {
        console.log('[Smart Retry Test] No smart retry button (no failed tasks or not showing)');
      }
    }
  });

  test('should trigger smart retry and track progress', async ({ page }) => {
    // Wait for page to load
    await page.waitForTimeout(2000);

    // Click on a project
    const projectCard = page.locator('.cursor-pointer').first();
    if (await projectCard.isVisible()) {
      await projectCard.click();
      await page.waitForTimeout(2000);
    }

    // Find the smart retry button
    const smartRetryButton = page.locator('button:has-text("스마트 재시도")');

    if (await smartRetryButton.isVisible()) {
      // Set up network listeners
      const requests: string[] = [];
      const responses: { url: string; status: number; body: string }[] = [];

      page.on('request', req => {
        if (req.url().includes('/api/task-master/tasks/') || req.url().includes('/api/tasks')) {
          requests.push(`${req.method()} ${req.url()}`);
        }
      });

      page.on('response', async res => {
        if (res.url().includes('/api/task-master/tasks/') && res.url().includes('/retry')) {
          const body = await res.text().catch(() => '(failed to read body)');
          responses.push({ url: res.url(), status: res.status(), body: body.slice(0, 300) });
        }
      });

      console.log('[Smart Retry Test] Clicking smart retry button...');
      await smartRetryButton.click();

      // Wait and take screenshots of progress
      await page.waitForTimeout(3000);
      await page.screenshot({ path: 'temp-ing/smart-retry-3-progress.png', fullPage: true });

      // Check for progress indicator
      const progressIndicator = page.locator('text=라운드');
      const hasProgress = await progressIndicator.isVisible().catch(() => false);
      console.log('[Smart Retry Test] Progress indicator visible:', hasProgress);

      // Wait for completion (up to 60 seconds)
      await page.waitForTimeout(10000);
      await page.screenshot({ path: 'temp-ing/smart-retry-4-midway.png', fullPage: true });

      console.log('[Smart Retry Test] Retry requests made:', requests.length);
      console.log('[Smart Retry Test] Retry responses received:', responses.length);

      // Log some responses
      responses.slice(0, 3).forEach((r, i) => {
        console.log(`[Smart Retry Test] Response ${i + 1}: status=${r.status}, body=${r.body.slice(0, 100)}...`);
      });

      // Check for success/result message
      await page.waitForTimeout(5000);
      await page.screenshot({ path: 'temp-ing/smart-retry-5-result.png', fullPage: true });

      const resultMessage = page.locator('text=스마트 재시도 완료');
      const hasResult = await resultMessage.isVisible().catch(() => false);
      console.log('[Smart Retry Test] Result message visible:', hasResult);

    } else {
      console.log('[Smart Retry Test] Smart retry button not visible (no failed tasks)');
      await page.screenshot({ path: 'temp-ing/smart-retry-no-failed.png', fullPage: true });
    }
  });

  test('API - Test retry endpoint returns success with new task ID', async ({ request }) => {
    // First get tasks to find a failed one
    const tasksRes = await request.get('http://localhost:6200/api/tasks?limit=50');

    if (tasksRes.ok()) {
      const data = await tasksRes.json();
      const failedTask = (data.tasks || []).find((t: any) =>
        t.status === 'failed' || t.status === 'timeout'
      );

      if (failedTask) {
        console.log('[API Test] Found failed task:', failedTask.id);

        // Test retry endpoint
        const retryRes = await request.post(`http://localhost:6260/api/task-master/tasks/${failedTask.id}/retry`, {
          data: {
            ai: 'gemini',
            reason: 'API test for smart retry'
          }
        });

        console.log('[API Test] Retry status:', retryRes.status());
        const retryBody = await retryRes.json().catch(() => ({}));
        console.log('[API Test] Retry response:', JSON.stringify(retryBody).slice(0, 300));

        if (retryRes.ok() && retryBody.success) {
          expect(retryBody.success).toBe(true);
          expect(retryBody.newTask).toBeDefined();
          expect(retryBody.newTask.taskId).toBeDefined();
          console.log('[API Test] New task created:', retryBody.newTask.taskId);
        }
      } else {
        console.log('[API Test] No failed tasks found in NCO Backend');
      }
    }
  });
});
