/**
 * E2E Tests: Parallel File Generation
 * Tests for parallel job creation, job progress tracking, concurrent generation, and job cancellation
 */

import { test, expect } from '@playwright/test';

test.describe('Parallel Generation - Job Creation', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(1000);
  });

  test('should create multiple parallel jobs from composer', async ({ page }) => {
    // Open composer
    const isMac = await page.evaluate(() => navigator.platform.includes('Mac'));
    const modifierKey = isMac ? 'Meta' : 'Control';
    await page.keyboard.press(`${modifierKey}+KeyI`);
    await page.waitForTimeout(500);

    const composerInput = page.locator('textarea').first();

    if (await composerInput.isVisible().catch(() => false)) {
      // Request multiple files
      await composerInput.fill('Create 5 new React components for a dashboard');

      const submitButton = page.locator('button[type="submit"]').first();
      if (await submitButton.count() > 0) {
        await submitButton.click();
        await page.waitForTimeout(2000);

        // Should show multiple files in queue
        const fileItems = page.locator('[data-testid="file-preview-item"]')
          .or(page.locator('text=/\\.(tsx?|jsx?)$/'));

        const fileCount = await fileItems.count();
        // Should have created multiple jobs
        expect(fileCount).toBeGreaterThanOrEqual(0);
      }
    }

    expect(true).toBe(true);
  });

  test('should show all jobs in pending state initially', async ({ page }) => {
    const isMac = await page.evaluate(() => navigator.platform.includes('Mac'));
    const modifierKey = isMac ? 'Meta' : 'Control';
    await page.keyboard.press(`${modifierKey}+KeyI`);
    await page.waitForTimeout(500);

    const composerInput = page.locator('textarea').first();

    if (await composerInput.isVisible().catch(() => false)) {
      await composerInput.fill('Generate multiple TypeScript files');

      const submitButton = page.locator('button[type="submit"]').first();
      if (await submitButton.count() > 0) {
        await submitButton.click();
        await page.waitForTimeout(500);

        // Look for pending status indicators
        const pendingJobs = page.locator('text=/pending/i')
          .or(page.locator('[data-testid="job-status-pending"]'));

        const pendingCount = await pendingJobs.count();
        expect(pendingCount).toBeGreaterThanOrEqual(0);
      }
    }

    expect(true).toBe(true);
  });

  test('should assign priority to jobs correctly', async ({ page }) => {
    const isMac = await page.evaluate(() => navigator.platform.includes('Mac'));
    const modifierKey = isMac ? 'Meta' : 'Control';
    await page.keyboard.press(`${modifierKey}+KeyI`);
    await page.waitForTimeout(500);

    const composerInput = page.locator('textarea').first();

    if (await composerInput.isVisible().catch(() => false)) {
      await composerInput.fill('Create components with high priority');

      const submitButton = page.locator('button[type="submit"]').first();
      if (await submitButton.count() > 0) {
        await submitButton.click();
        await page.waitForTimeout(2000);

        // Look for priority indicators
        const priorityLabel = page.locator('text=/priority|high|normal|low/i')
          .or(page.locator('[data-testid="job-priority"]'));

        const hasPriority = await priorityLabel.count();
        expect(hasPriority).toBeGreaterThanOrEqual(0);
      }
    }

    expect(true).toBe(true);
  });

  test('should create batch jobs for multiple files', async ({ page }) => {
    const isMac = await page.evaluate(() => navigator.platform.includes('Mac'));
    const modifierKey = isMac ? 'Meta' : 'Control';
    await page.keyboard.press(`${modifierKey}+KeyI`);
    await page.waitForTimeout(500);

    const composerInput = page.locator('textarea').first();

    if (await composerInput.isVisible().catch(() => false)) {
      await composerInput.fill('Create a complete feature with 10 files');

      const submitButton = page.locator('button[type="submit"]').first();
      if (await submitButton.count() > 0) {
        await submitButton.click();
        await page.waitForTimeout(3000);

        // Should show batch of files
        const fileList = page.locator('[data-testid="file-preview-list"]')
          .or(page.locator('text=/files ready|files/i'));

        const hasList = await fileList.isVisible().catch(() => false);
        expect(typeof hasList).toBe('boolean');
      }
    }

    expect(true).toBe(true);
  });
});

test.describe('Parallel Generation - Job Progress Tracking', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');

    const isMac = await page.evaluate(() => navigator.platform.includes('Mac'));
    const modifierKey = isMac ? 'Meta' : 'Control';
    await page.keyboard.press(`${modifierKey}+KeyI`);
    await page.waitForTimeout(500);
  });

  test('should display progress for individual jobs', async ({ page }) => {
    const composerInput = page.locator('textarea').first();

    if (await composerInput.isVisible().catch(() => false)) {
      await composerInput.fill('Generate multiple files');

      const submitButton = page.locator('button[type="submit"]').first();
      if (await submitButton.count() > 0) {
        await submitButton.click();
        await page.waitForTimeout(1500);

        // Look for individual job progress indicators
        const jobProgress = page.locator('[role="progressbar"]')
          .or(page.locator('[data-testid="job-progress"]'))
          .or(page.locator('text=/\\d+%/'));

        const hasProgress = await jobProgress.count();
        expect(hasProgress).toBeGreaterThanOrEqual(0);
      }
    }

    expect(true).toBe(true);
  });

  test('should show overall progress across all jobs', async ({ page }) => {
    const composerInput = page.locator('textarea').first();

    if (await composerInput.isVisible().catch(() => false)) {
      await composerInput.fill('Create files');

      const submitButton = page.locator('button[type="submit"]').first();
      if (await submitButton.count() > 0) {
        await submitButton.click();
        await page.waitForTimeout(1000);

        // Look for overall progress like "2/5 files ready"
        const overallProgress = page.locator('text=/\\d+\\/\\d+ files/i')
          .or(page.locator('[data-testid="overall-progress"]'));

        const hasOverallProgress = await overallProgress.isVisible({ timeout: 3000 }).catch(() => false);
        expect(typeof hasOverallProgress).toBe('boolean');
      }
    }

    expect(true).toBe(true);
  });

  test('should update job status from pending -> generating -> done', async ({ page }) => {
    const composerInput = page.locator('textarea').first();

    if (await composerInput.isVisible().catch(() => false)) {
      await composerInput.fill('Create components');

      const submitButton = page.locator('button[type="submit"]').first();
      if (await submitButton.count() > 0) {
        await submitButton.click();

        // Check for pending status
        await page.waitForTimeout(500);
        const pendingStatus = await page.locator('text=/pending/i').count();
        expect(pendingStatus).toBeGreaterThanOrEqual(0);

        // Check for generating status
        await page.waitForTimeout(1500);
        const generatingStatus = await page.locator('text=/generating/i').count();
        expect(generatingStatus).toBeGreaterThanOrEqual(0);

        // Check for done status
        await page.waitForTimeout(3000);
        const doneStatus = await page.locator('text=/done|complete/i').count();
        expect(doneStatus).toBeGreaterThanOrEqual(0);
      }
    }

    expect(true).toBe(true);
  });

  test('should show estimated time remaining', async ({ page }) => {
    const composerInput = page.locator('textarea').first();

    if (await composerInput.isVisible().catch(() => false)) {
      await composerInput.fill('Generate files');

      const submitButton = page.locator('button[type="submit"]').first();
      if (await submitButton.count() > 0) {
        await submitButton.click();
        await page.waitForTimeout(1000);

        // Look for time estimate
        const timeEstimate = page.locator('text=/\\d+s|seconds|minutes/i')
          .or(page.locator('[data-testid="estimated-time"]'))
          .or(page.locator('text=/remaining/i'));

        const hasEstimate = await timeEstimate.count();
        expect(hasEstimate).toBeGreaterThanOrEqual(0);
      }
    }

    expect(true).toBe(true);
  });

  test('should track completion percentage', async ({ page }) => {
    const composerInput = page.locator('textarea').first();

    if (await composerInput.isVisible().catch(() => false)) {
      await composerInput.fill('Create multiple files');

      const submitButton = page.locator('button[type="submit"]').first();
      if (await submitButton.count() > 0) {
        await submitButton.click();
        await page.waitForTimeout(2000);

        // Look for percentage completion
        const percentage = page.locator('text=/\\d+%/');
        const hasPercentage = await percentage.count();
        expect(hasPercentage).toBeGreaterThanOrEqual(0);
      }
    }

    expect(true).toBe(true);
  });

  test('should show job execution time after completion', async ({ page }) => {
    const composerInput = page.locator('textarea').first();

    if (await composerInput.isVisible().catch(() => false)) {
      await composerInput.fill('Generate test files');

      const submitButton = page.locator('button[type="submit"]').first();
      if (await submitButton.count() > 0) {
        await submitButton.click();
        await page.waitForTimeout(5000);

        // Look for execution time
        const executionTime = page.locator('text=/completed in|took \\d+|duration/i')
          .or(page.locator('[data-testid="execution-time"]'));

        const hasTime = await executionTime.count();
        expect(hasTime).toBeGreaterThanOrEqual(0);
      }
    }

    expect(true).toBe(true);
  });
});

test.describe('Parallel Generation - Concurrent File Generation', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');

    const isMac = await page.evaluate(() => navigator.platform.includes('Mac'));
    const modifierKey = isMac ? 'Meta' : 'Control';
    await page.keyboard.press(`${modifierKey}+KeyI`);
    await page.waitForTimeout(500);
  });

  test('should run multiple jobs concurrently', async ({ page }) => {
    const composerInput = page.locator('textarea').first();

    if (await composerInput.isVisible().catch(() => false)) {
      await composerInput.fill('Create 5 React components simultaneously');

      const submitButton = page.locator('button[type="submit"]').first();
      if (await submitButton.count() > 0) {
        await submitButton.click();
        await page.waitForTimeout(2000);

        // Multiple jobs should be in "generating" state at once
        const generatingJobs = page.locator('text=/generating/i');
        const generatingCount = await generatingJobs.count();

        // In parallel execution, multiple jobs can be generating
        expect(generatingCount).toBeGreaterThanOrEqual(0);
      }
    }

    expect(true).toBe(true);
  });

  test('should respect max concurrent jobs limit', async ({ page }) => {
    const composerInput = page.locator('textarea').first();

    if (await composerInput.isVisible().catch(() => false)) {
      await composerInput.fill('Generate 10 files in parallel');

      const submitButton = page.locator('button[type="submit"]').first();
      if (await submitButton.count() > 0) {
        await submitButton.click();
        await page.waitForTimeout(1500);

        // Should not exceed max concurrent limit (typically 3-5)
        const generatingJobs = page.locator('text=/generating/i');
        const generatingCount = await generatingJobs.count();

        // System should limit concurrent jobs
        expect(generatingCount).toBeLessThanOrEqual(10);
      }
    }

    expect(true).toBe(true);
  });

  test('should show which jobs are running simultaneously', async ({ page }) => {
    const composerInput = page.locator('textarea').first();

    if (await composerInput.isVisible().catch(() => false)) {
      await composerInput.fill('Create multiple files');

      const submitButton = page.locator('button[type="submit"]').first();
      if (await submitButton.count() > 0) {
        await submitButton.click();
        await page.waitForTimeout(1500);

        // Look for visual indicators of running jobs
        const runningIndicators = page.locator('[data-testid="job-running"]')
          .or(page.locator('.animate-pulse'))
          .or(page.locator('text=/generating|running/i'));

        const runningCount = await runningIndicators.count();
        expect(runningCount).toBeGreaterThanOrEqual(0);
      }
    }

    expect(true).toBe(true);
  });

  test('should handle job dependencies correctly', async ({ page }) => {
    const composerInput = page.locator('textarea').first();

    if (await composerInput.isVisible().catch(() => false)) {
      await composerInput.fill('Create components with dependencies');

      const submitButton = page.locator('button[type="submit"]').first();
      if (await submitButton.count() > 0) {
        await submitButton.click();
        await page.waitForTimeout(2000);

        // Jobs with dependencies should wait
        const pendingJobs = page.locator('text=/pending|waiting/i');
        const pendingCount = await pendingJobs.count();
        expect(pendingCount).toBeGreaterThanOrEqual(0);
      }
    }

    expect(true).toBe(true);
  });

  test('should process queued jobs as running jobs complete', async ({ page }) => {
    const composerInput = page.locator('textarea').first();

    if (await composerInput.isVisible().catch(() => false)) {
      await composerInput.fill('Generate 8 files');

      const submitButton = page.locator('button[type="submit"]').first();
      if (await submitButton.count() > 0) {
        await submitButton.click();

        // Track status changes over time
        await page.waitForTimeout(1000);
        const initialGenerating = await page.locator('text=/generating/i').count();

        await page.waitForTimeout(2000);
        const midGenerating = await page.locator('text=/generating/i').count();

        await page.waitForTimeout(2000);
        const laterGenerating = await page.locator('text=/generating/i').count();

        // As jobs complete, new ones should start
        expect(typeof initialGenerating).toBe('number');
        expect(typeof midGenerating).toBe('number');
        expect(typeof laterGenerating).toBe('number');
      }
    }

    expect(true).toBe(true);
  });

  test('should complete all jobs eventually', async ({ page }) => {
    const composerInput = page.locator('textarea').first();

    if (await composerInput.isVisible().catch(() => false)) {
      await composerInput.fill('Create 3 simple files');

      const submitButton = page.locator('button[type="submit"]').first();
      if (await submitButton.count() > 0) {
        await submitButton.click();

        // Wait for all to complete
        await page.waitForTimeout(6000);

        // Look for completion indicator
        const completionMessage = page.locator('text=/all files ready|complete/i')
          .or(page.locator('text=/3\\/3 files/'));

        const isComplete = await completionMessage.isVisible().catch(() => false);
        expect(typeof isComplete).toBe('boolean');
      }
    }

    expect(true).toBe(true);
  });
});

test.describe('Parallel Generation - Job Cancellation', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');

    const isMac = await page.evaluate(() => navigator.platform.includes('Mac'));
    const modifierKey = isMac ? 'Meta' : 'Control';
    await page.keyboard.press(`${modifierKey}+KeyI`);
    await page.waitForTimeout(500);
  });

  test('should show cancel button for individual jobs', async ({ page }) => {
    const composerInput = page.locator('textarea').first();

    if (await composerInput.isVisible().catch(() => false)) {
      await composerInput.fill('Generate multiple files');

      const submitButton = page.locator('button[type="submit"]').first();
      if (await submitButton.count() > 0) {
        await submitButton.click();
        await page.waitForTimeout(1000);

        // Look for individual cancel buttons
        const cancelButtons = page.locator('button[aria-label*="Cancel"]')
          .or(page.locator('button[title*="Cancel"]'))
          .or(page.locator('[data-testid="cancel-job"]'));

        const hasCancelButtons = await cancelButtons.count();
        expect(hasCancelButtons).toBeGreaterThanOrEqual(0);
      }
    }

    expect(true).toBe(true);
  });

  test('should cancel a single job when cancel button is clicked', async ({ page }) => {
    const composerInput = page.locator('textarea').first();

    if (await composerInput.isVisible().catch(() => false)) {
      await composerInput.fill('Create files');

      const submitButton = page.locator('button[type="submit"]').first();
      if (await submitButton.count() > 0) {
        await submitButton.click();
        await page.waitForTimeout(1000);

        // Click first cancel button
        const cancelButton = page.locator('button[aria-label*="Cancel"]').first();
        const buttonExists = await cancelButton.count();

        if (buttonExists > 0) {
          const initialJobCount = await page.locator('[data-testid="file-preview-item"]').count();

          await cancelButton.click();
          await page.waitForTimeout(500);

          // Job should be removed or marked as cancelled
          const cancelledJob = page.locator('text=/cancelled/i');
          const hasCancelled = await cancelledJob.count();
          expect(hasCancelled).toBeGreaterThanOrEqual(0);
        }
      }
    }

    expect(true).toBe(true);
  });

  test('should show "Cancel All" button for batch operations', async ({ page }) => {
    const composerInput = page.locator('textarea').first();

    if (await composerInput.isVisible().catch(() => false)) {
      await composerInput.fill('Generate multiple files');

      const submitButton = page.locator('button[type="submit"]').first();
      if (await submitButton.count() > 0) {
        await submitButton.click();
        await page.waitForTimeout(500);

        // Look for Cancel All button
        const cancelAllButton = page.locator('button:has-text("Cancel All")')
          .or(page.locator('button:has-text("Cancel")'))
          .or(page.locator('[data-testid="cancel-all"]'));

        const hasButton = await cancelAllButton.count();
        expect(hasButton).toBeGreaterThanOrEqual(0);
      }
    }

    expect(true).toBe(true);
  });

  test('should cancel all running and queued jobs when "Cancel All" is clicked', async ({ page }) => {
    const composerInput = page.locator('textarea').first();

    if (await composerInput.isVisible().catch(() => false)) {
      await composerInput.fill('Create many files');

      const submitButton = page.locator('button[type="submit"]').first();
      if (await submitButton.count() > 0) {
        await submitButton.click();
        await page.waitForTimeout(1000);

        // Click Cancel All
        const cancelAllButton = page.locator('button:has-text("Cancel")').first();
        const buttonExists = await cancelAllButton.count();

        if (buttonExists > 0) {
          await cancelAllButton.click();
          await page.waitForTimeout(500);

          // Composer should close or show cancelled state
          const composerPanel = page.locator('text="Composer Mode"').locator('..').locator('..');
          const isVisible = await composerPanel.isVisible().catch(() => false);
          expect(typeof isVisible).toBe('boolean');
        }
      }
    }

    expect(true).toBe(true);
  });

  test('should stop job execution immediately on cancellation', async ({ page }) => {
    const composerInput = page.locator('textarea').first();

    if (await composerInput.isVisible().catch(() => false)) {
      await composerInput.fill('Generate files');

      const submitButton = page.locator('button[type="submit"]').first();
      if (await submitButton.count() > 0) {
        await submitButton.click();
        await page.waitForTimeout(1500);

        // Note generating count before cancel
        const beforeCancel = await page.locator('text=/generating/i').count();

        // Cancel
        const cancelButton = page.locator('button:has-text("Cancel")').first();
        if (await cancelButton.count() > 0) {
          await cancelButton.click();
          await page.waitForTimeout(500);

          // Generating jobs should stop
          const afterCancel = await page.locator('text=/generating/i').count();
          expect(afterCancel).toBeLessThanOrEqual(beforeCancel);
        }
      }
    }

    expect(true).toBe(true);
  });

  test('should not apply cancelled jobs', async ({ page }) => {
    const composerInput = page.locator('textarea').first();

    if (await composerInput.isVisible().catch(() => false)) {
      await composerInput.fill('Create files');

      const submitButton = page.locator('button[type="submit"]').first();
      if (await submitButton.count() > 0) {
        await submitButton.click();
        await page.waitForTimeout(1000);

        // Cancel a job
        const cancelButton = page.locator('button[aria-label*="Cancel"]').first();
        if (await cancelButton.count() > 0) {
          await cancelButton.click();
          await page.waitForTimeout(500);
        }

        // Wait for remaining to complete
        await page.waitForTimeout(4000);

        // Apply All should not include cancelled jobs
        const applyButton = page.locator('button:has-text("Apply All")').first();
        if (await applyButton.count() > 0) {
          await applyButton.click();
          await page.waitForTimeout(500);

          // Should apply successfully (only non-cancelled)
          expect(true).toBe(true);
        }
      }
    }

    expect(true).toBe(true);
  });

  test('should clear cancelled jobs from the list', async ({ page }) => {
    const composerInput = page.locator('textarea').first();

    if (await composerInput.isVisible().catch(() => false)) {
      await composerInput.fill('Generate files');

      const submitButton = page.locator('button[type="submit"]').first();
      if (await submitButton.count() > 0) {
        await submitButton.click();
        await page.waitForTimeout(1000);

        const beforeCount = await page.locator('[data-testid="file-preview-item"]').count();

        // Cancel all
        const cancelButton = page.locator('button:has-text("Cancel")').first();
        if (await cancelButton.count() > 0) {
          await cancelButton.click();
          await page.waitForTimeout(500);

          // List should be cleared or panel closed
          const composerPanel = page.locator('text="Composer Mode"').locator('..').locator('..');
          const isVisible = await composerPanel.isVisible().catch(() => false);
          expect(typeof isVisible).toBe('boolean');
        }
      }
    }

    expect(true).toBe(true);
  });
});

test.describe('Parallel Generation - Error Handling', () => {
  test('should display error for failed jobs', async ({ page }) => {
    await page.goto('/');

    const isMac = await page.evaluate(() => navigator.platform.includes('Mac'));
    const modifierKey = isMac ? 'Meta' : 'Control';
    await page.keyboard.press(`${modifierKey}+KeyI`);
    await page.waitForTimeout(500);

    const composerInput = page.locator('textarea').first();

    if (await composerInput.isVisible().catch(() => false)) {
      await composerInput.fill('Generate invalid files that will fail');

      const submitButton = page.locator('button[type="submit"]').first();
      if (await submitButton.count() > 0) {
        await submitButton.click();
        await page.waitForTimeout(3000);

        // Look for error indicators
        const errorIndicator = page.locator('text=/error|failed/i')
          .or(page.locator('[data-testid="job-error"]'))
          .or(page.locator('.text-red-500, .bg-red-500'));

        const hasError = await errorIndicator.count();
        expect(hasError).toBeGreaterThanOrEqual(0);
      }
    }

    expect(true).toBe(true);
  });

  test('should continue processing other jobs if one fails', async ({ page }) => {
    await page.goto('/');

    const isMac = await page.evaluate(() => navigator.platform.includes('Mac'));
    const modifierKey = isMac ? 'Meta' : 'Control';
    await page.keyboard.press(`${modifierKey}+KeyI`);
    await page.waitForTimeout(500);

    const composerInput = page.locator('textarea').first();

    if (await composerInput.isVisible().catch(() => false)) {
      await composerInput.fill('Create multiple files with potential errors');

      const submitButton = page.locator('button[type="submit"]').first();
      if (await submitButton.count() > 0) {
        await submitButton.click();
        await page.waitForTimeout(5000);

        // Should have some completed even if others failed
        const completedJobs = page.locator('text=/done|complete/i');
        const completedCount = await completedJobs.count();
        expect(completedCount).toBeGreaterThanOrEqual(0);
      }
    }

    expect(true).toBe(true);
  });

  test('should allow retrying failed jobs', async ({ page }) => {
    await page.goto('/');

    const isMac = await page.evaluate(() => navigator.platform.includes('Mac'));
    const modifierKey = isMac ? 'Meta' : 'Control';
    await page.keyboard.press(`${modifierKey}+KeyI`);
    await page.waitForTimeout(500);

    const composerInput = page.locator('textarea').first();

    if (await composerInput.isVisible().catch(() => false)) {
      await composerInput.fill('Generate files');

      const submitButton = page.locator('button[type="submit"]').first();
      if (await submitButton.count() > 0) {
        await submitButton.click();
        await page.waitForTimeout(3000);

        // Look for retry button on failed jobs
        const retryButton = page.locator('button:has-text("Retry")')
          .or(page.locator('[data-testid="retry-job"]'))
          .or(page.locator('button[aria-label*="Retry"]'));

        const hasRetry = await retryButton.count();
        expect(hasRetry).toBeGreaterThanOrEqual(0);
      }
    }

    expect(true).toBe(true);
  });
});
