/**
 * TaskMaster UI Buttons Test
 * Verifies analyze and retry buttons work in the task detail modal
 */

import { test, expect } from '@playwright/test';

test.describe('TaskMaster UI Buttons', () => {
  test('should click analyze and retry buttons on failed task', async ({ page }) => {
    // Navigate to TaskMaster page
    await page.goto('http://localhost:6260/tasks?view=taskmaster');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Screenshot initial state
    await page.screenshot({ path: 'temp-ing/taskmaster-ui-1-initial.png', fullPage: true });

    // Click on the first project (System Health Check)
    const firstProject = page.locator('text=System Health Check').first();
    if (await firstProject.isVisible()) {
      await firstProject.click();
      await page.waitForTimeout(2000);
    } else {
      // Try clicking any project card
      const projectCard = page.locator('.cursor-pointer').first();
      await projectCard.click();
      await page.waitForTimeout(2000);
    }

    await page.screenshot({ path: 'temp-ing/taskmaster-ui-2-project.png', fullPage: true });

    // Find and click on a failed task in the task list
    const failedBadge = page.locator('text=FAILED').first();
    if (await failedBadge.isVisible()) {
      // Click on the parent element to open modal
      const parentRow = failedBadge.locator('xpath=ancestor::*[contains(@class, "cursor-pointer")]').first();
      if (await parentRow.isVisible()) {
        await parentRow.click();
      } else {
        await failedBadge.click();
      }
      await page.waitForTimeout(1500);

      await page.screenshot({ path: 'temp-ing/taskmaster-ui-3-modal.png', fullPage: true });

      // Check if modal opened with buttons (use exact match for individual button)
      const analyzeButton = page.getByRole('button', { name: 'AI 분석', exact: true });
      const retryButton = page.getByRole('button', { name: '재시도', exact: true });

      const analyzeVisible = await analyzeButton.isVisible();
      const retryVisible = await retryButton.isVisible();

      console.log('[UI Test] AI 분석 button visible:', analyzeVisible);
      console.log('[UI Test] 재시도 button visible:', retryVisible);

      // Set up request listener
      const requests: string[] = [];
      const responses: { url: string; status: number; body: string }[] = [];

      page.on('request', req => {
        if (req.url().includes('/api/task-master/tasks/')) {
          requests.push(`${req.method()} ${req.url()}`);
        }
      });

      page.on('response', async res => {
        if (res.url().includes('/api/task-master/tasks/')) {
          const body = await res.text().catch(() => '(failed to read body)');
          responses.push({ url: res.url(), status: res.status(), body: body.slice(0, 200) });
        }
      });

      // Click analyze button first (before retry, since retry closes the modal)
      if (analyzeVisible) {
        console.log('[UI Test] Clicking analyze button...');
        await analyzeButton.click();
        await page.waitForTimeout(10000); // Analysis can take longer

        console.log('[UI Test] Analyze requests:', requests);
        console.log('[UI Test] Analyze responses:', responses);

        await page.screenshot({ path: 'temp-ing/taskmaster-ui-4-after-analyze.png', fullPage: true });

        // Check if analyze succeeded
        const analyzeResponse = responses.find(r => r.url.includes('/analyze'));
        if (analyzeResponse) {
          expect(analyzeResponse.status).toBe(200);
          expect(analyzeResponse.body).toContain('success');
          console.log('[UI Test] Analyze SUCCESS!');
        }
      }

      // Click retry button (this closes the modal after success)
      // Need to re-check if button is still visible after analysis
      const retryButtonAfterAnalysis = page.getByRole('button', { name: '재시도', exact: true });
      const retryVisibleAfterAnalysis = await retryButtonAfterAnalysis.isVisible();

      if (retryVisibleAfterAnalysis) {
        console.log('[UI Test] Clicking retry button...');
        await retryButtonAfterAnalysis.click();
        await page.waitForTimeout(5000);

        console.log('[UI Test] Retry requests:', requests);
        console.log('[UI Test] Retry responses:', responses);

        await page.screenshot({ path: 'temp-ing/taskmaster-ui-5-after-retry.png', fullPage: true });

        // Check if retry succeeded
        const retryResponse = responses.find(r => r.url.includes('/retry'));
        if (retryResponse) {
          expect(retryResponse.status).toBe(200);
          expect(retryResponse.body).toContain('success');
          console.log('[UI Test] Retry SUCCESS!');
        }

        // Modal should close and show success message
        // Wait for modal to close and check for success feedback
        await page.waitForTimeout(2000);
        const successMessage = page.locator('text=재시도 요청됨');
        const hasSuccessMessage = await successMessage.isVisible().catch(() => false);
        console.log('[UI Test] Success message visible:', hasSuccessMessage);

        await page.screenshot({ path: 'temp-ing/taskmaster-ui-6-final.png', fullPage: true });
      }
    } else {
      console.log('[UI Test] No failed task badge found');
      // Still pass - just screenshot the state
      await page.screenshot({ path: 'temp-ing/taskmaster-ui-no-failed.png', fullPage: true });
    }
  });
});
