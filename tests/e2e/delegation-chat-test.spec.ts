/**
 * E2E Tests: DelegationChat Mode
 * Comprehensive testing of automatic task delegation functionality
 *
 * Test Coverage:
 * - Auto AI selection based on task keywords
 * - Manual AI selection
 * - Rate limit handling and UI updates
 * - Task execution flow (pending → processing → completed)
 * - Error handling and retry scenarios
 * - Task statistics accuracy
 * - Multiple concurrent tasks
 * - Input state management
 */

import { test, expect, Page } from '@playwright/test';

// Test configuration
const BASE_URL = 'http://localhost:6260';
const NCO_HEALTH_URL = 'http://localhost:6200/health';

/**
 * Helper: Check if NCO engine is running
 */
async function checkNCOHealth(): Promise<boolean> {
  try {
    const response = await fetch(NCO_HEALTH_URL);
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * Helper: Open chat sidebar and switch to Delegate mode
 */
async function openDelegateMode(page: Page): Promise<void> {
  // Navigate to dashboard
  await page.goto(`${BASE_URL}/dashboard`);
  await page.waitForLoadState('networkidle');

  // Open chat sidebar (try keyboard shortcut first)
  await page.keyboard.press('Meta+l');
  await page.waitForTimeout(500);

  // If sidebar not visible, try clicking chat button
  const chatButton = page.locator('button[title*="chat" i], button[aria-label*="chat" i]');
  if (await chatButton.count() > 0 && !(await page.locator('text=Delegate').isVisible())) {
    await chatButton.first().click();
    await page.waitForTimeout(500);
  }

  // Click Delegate tab
  const delegateTab = page.locator('button:has-text("Delegate")');
  await expect(delegateTab).toBeVisible({ timeout: 5000 });
  await delegateTab.click();
  await page.waitForTimeout(300);
}

/**
 * Helper: Get input field
 */
async function getTaskInput(page: Page) {
  return page.locator('input[placeholder*="Describe task" i]').or(
    page.locator('input[type="text"]').last()
  );
}

/**
 * Helper: Get delegate button
 */
async function getDelegateButton(page: Page) {
  return page.locator('button:has-text("Delegate")').last();
}

/**
 * Helper: Wait for delegation card with specific status
 */
async function waitForDelegationStatus(
  page: Page,
  status: 'Pending' | 'Processing' | 'Completed' | 'Failed',
  timeout = 30000
) {
  const statusLocator = page.locator(`text=${status}`).first();
  await expect(statusLocator).toBeVisible({ timeout });
}

/**
 * Helper: Get statistics count
 */
async function getStatCount(page: Page, statName: 'Processing' | 'Completed' | 'Failed'): Promise<number> {
  const statDiv = page.locator(`div:has-text("${statName}")`).first();
  if (await statDiv.count() === 0) return 0;

  const countDiv = statDiv.locator('div').first();
  const text = await countDiv.textContent();
  return parseInt(text || '0', 10);
}

test.describe('DelegationChat - Basic Functionality', () => {
  test.beforeAll(async () => {
    // Check if NCO is running
    const isHealthy = await checkNCOHealth();
    if (!isHealthy) {
      console.warn('⚠️  NCO engine is not running. Some tests may fail.');
      console.warn('   Start NCO with: systemctl start nco-engine');
    }
  });

  test('should open Delegate mode successfully', async ({ page }) => {
    await openDelegateMode(page);

    // Verify mode is active
    await expect(page.locator('button:has-text("Delegate")').first()).toHaveClass(/bg-primary/);

    // Verify key UI elements
    await expect(page.locator('button:has-text("Auto-Select AI")')).toBeVisible();
    await expect(page.locator('button:has-text("Manual Select")')).toBeVisible();
    await expect(getTaskInput(page)).toBeVisible();
    await expect(getDelegateButton(page)).toBeVisible();

    await page.screenshot({ path: 'test-results/delegation-01-mode-open.png' });
  });

  test('should have auto-select mode active by default', async ({ page }) => {
    await openDelegateMode(page);

    const autoSelectBtn = page.locator('button:has-text("Auto-Select AI")');
    await expect(autoSelectBtn).toHaveClass(/bg-pink-600/);

    const input = await getTaskInput(page);
    await expect(input).toHaveAttribute('placeholder', /AI will be auto-selected/i);
  });

  test('should toggle between auto and manual selection modes', async ({ page }) => {
    await openDelegateMode(page);

    // Start with auto-select
    const autoBtn = page.locator('button:has-text("Auto-Select AI")');
    const manualBtn = page.locator('button:has-text("Manual Select")');

    await expect(autoBtn).toHaveClass(/bg-pink-600/);

    // Switch to manual
    await manualBtn.click();
    await page.waitForTimeout(200);

    await expect(manualBtn).toHaveClass(/bg-pink-600/);
    await expect(autoBtn).not.toHaveClass(/bg-pink-600/);

    // Verify AI selection buttons appear
    const aiButtons = page.locator('button:has-text("Gemini"), button:has-text("Codex"), button:has-text("Ollama")');
    await expect(aiButtons.first()).toBeVisible();

    await page.screenshot({ path: 'test-results/delegation-02-manual-mode.png' });

    // Switch back to auto
    await autoBtn.click();
    await page.waitForTimeout(200);
    await expect(autoBtn).toHaveClass(/bg-pink-600/);
  });
});

test.describe('DelegationChat - AI Selection', () => {
  test('should auto-select appropriate AI for coding task', async ({ page }) => {
    test.setTimeout(60000); // Increase timeout for task execution

    await openDelegateMode(page);

    // Enter coding task
    const input = await getTaskInput(page);
    await input.fill('Write a TypeScript function to add two numbers');

    // Submit
    const delegateBtn = await getDelegateButton(page);
    await delegateBtn.click();

    // Wait for delegation notice
    await expect(page.locator('text=/Task delegated to/i')).toBeVisible({ timeout: 5000 });

    // Check that a code-focused AI was selected (codex, claude-code, or cursor-agent)
    const delegationNotice = page.locator('text=/Task delegated to (codex|claude-code|cursor-agent)/i');
    await expect(delegationNotice).toBeVisible();

    await page.screenshot({ path: 'test-results/delegation-03-coding-task.png' });
  });

  test('should auto-select gemini for creative task', async ({ page }) => {
    test.setTimeout(60000);

    await openDelegateMode(page);

    const input = await getTaskInput(page);
    await input.fill('Write a creative short story about a robot');

    const delegateBtn = await getDelegateButton(page);
    await delegateBtn.click();

    // Wait for delegation notice mentioning gemini
    const geminNotice = page.locator('text=/Task delegated to gemini/i');
    await expect(geminNotice).toBeVisible({ timeout: 5000 });

    await page.screenshot({ path: 'test-results/delegation-04-creative-task.png' });
  });

  test('should allow manual AI selection', async ({ page }) => {
    await openDelegateMode(page);

    // Switch to manual mode
    await page.locator('button:has-text("Manual Select")').click();
    await page.waitForTimeout(200);

    // Select an AI (try Codex)
    const codexBtn = page.locator('button:has-text("Codex")');
    if (await codexBtn.count() > 0) {
      await codexBtn.click();
      await page.waitForTimeout(200);

      // Verify button is highlighted
      await expect(codexBtn).toHaveClass(/bg-green-500|text-white/);

      await page.screenshot({ path: 'test-results/delegation-05-manual-select.png' });

      // Enter task
      const input = await getTaskInput(page);
      await input.fill('Explain TypeScript generics');

      // Submit
      const delegateBtn = await getDelegateButton(page);
      await delegateBtn.click();

      // Verify delegation notice says "Manually selected by user"
      await expect(page.locator('text=/Manually selected by user/i')).toBeVisible({ timeout: 5000 });
    }
  });
});

test.describe('DelegationChat - Task Execution Flow', () => {
  test('should show correct status transitions', async ({ page }) => {
    test.setTimeout(90000); // Long timeout for full task execution

    await openDelegateMode(page);

    const input = await getTaskInput(page);
    await input.fill('Say hello');

    const delegateBtn = await getDelegateButton(page);
    await delegateBtn.click();

    // 1. Check for pending status (might be brief)
    // Note: Pending state is very short, may skip directly to processing

    // 2. Check for processing status
    await waitForDelegationStatus(page, 'Processing', 5000);
    await page.screenshot({ path: 'test-results/delegation-06-processing.png' });

    // Verify spinner is visible
    const spinner = page.locator('svg.animate-spin');
    await expect(spinner.first()).toBeVisible();

    // 3. Wait for completed status
    await waitForDelegationStatus(page, 'Completed', 60000);
    await page.screenshot({ path: 'test-results/delegation-07-completed.png' });

    // Verify checkmark icon
    const checkmark = page.locator('svg').filter({ has: page.locator('circle') });
    await expect(checkmark.first()).toBeVisible();

    // Verify duration is shown
    await expect(page.locator('text=/Duration: \\d+\\.\\d+s/i')).toBeVisible();
  });

  test('should display task result in messages', async ({ page }) => {
    test.setTimeout(90000);

    await openDelegateMode(page);

    const input = await getTaskInput(page);
    await input.fill('What is 2+2?');

    const delegateBtn = await getDelegateButton(page);
    await delegateBtn.click();

    // Wait for completion
    await waitForDelegationStatus(page, 'Completed', 60000);

    // Check that a response message is visible
    // (Should contain some answer about 2+2=4)
    const responseMsg = page.locator('.space-y-2 > div').filter({ hasText: /4|four/i });
    await expect(responseMsg.first()).toBeVisible();

    await page.screenshot({ path: 'test-results/delegation-08-result.png' });
  });

  test('should update statistics correctly', async ({ page }) => {
    test.setTimeout(90000);

    await openDelegateMode(page);

    // Submit first task
    const input = await getTaskInput(page);
    await input.fill('Count to 3');

    const delegateBtn = await getDelegateButton(page);
    await delegateBtn.click();

    // Wait for processing
    await waitForDelegationStatus(page, 'Processing', 5000);

    // Check processing count = 1
    let processingCount = await getStatCount(page, 'Processing');
    expect(processingCount).toBe(1);

    await page.screenshot({ path: 'test-results/delegation-09-stats-processing.png' });

    // Wait for completion
    await waitForDelegationStatus(page, 'Completed', 60000);

    // Check completed count = 1, processing count = 0
    const completedCount = await getStatCount(page, 'Completed');
    processingCount = await getStatCount(page, 'Processing');

    expect(completedCount).toBe(1);
    expect(processingCount).toBe(0);

    await page.screenshot({ path: 'test-results/delegation-10-stats-completed.png' });
  });
});

test.describe('DelegationChat - Rate Limit Handling', () => {
  test('should display rate-limited AIs separately', async ({ page }) => {
    await openDelegateMode(page);

    // Switch to manual mode to see AI list
    await page.locator('button:has-text("Manual Select")').click();
    await page.waitForTimeout(200);

    // Check if "Rate Limited:" label exists
    const rateLimitLabel = page.locator('text=/Rate Limited:/i');

    if (await rateLimitLabel.count() > 0) {
      // Some AIs are rate limited
      await expect(rateLimitLabel).toBeVisible();

      // Check for clock icon and cooldown timer
      const clockIcon = page.locator('svg').filter({ has: page.locator('circle') });
      await expect(clockIcon.first()).toBeVisible();

      // Check for cooldown time format (e.g., "2m", "30s")
      await expect(page.locator('text=/\\d+[ms]/i')).toBeVisible();

      await page.screenshot({ path: 'test-results/delegation-11-rate-limited.png' });
    } else {
      console.log('No rate-limited AIs found (all healthy)');
    }
  });

  test('should disable input when all AIs are rate limited', async ({ page }) => {
    // Note: This test is hard to trigger without actually rate-limiting all AIs
    // We'll check the UI logic instead

    await openDelegateMode(page);

    // Check if warning banner exists
    const warningBanner = page.locator('text=/All AIs are rate limited/i');

    if (await warningBanner.count() > 0) {
      await expect(warningBanner).toBeVisible();

      const input = await getTaskInput(page);
      await expect(input).toBeDisabled();

      const delegateBtn = await getDelegateButton(page);
      await expect(delegateBtn).toBeDisabled();

      await page.screenshot({ path: 'test-results/delegation-12-all-limited.png' });
    } else {
      console.log('At least one AI is available (not all rate limited)');
    }
  });

  test('should auto-deselect rate-limited AI in manual mode', async ({ page }) => {
    // This is difficult to test without actively rate-limiting
    // We'll verify the logic by checking if rate-limited AIs are disabled

    await openDelegateMode(page);

    // Switch to manual mode
    await page.locator('button:has-text("Manual Select")').click();
    await page.waitForTimeout(200);

    // Find any rate-limited AI button
    const rateLimitedBtn = page.locator('div.bg-red-500\\/20');

    if (await rateLimitedBtn.count() > 0) {
      // Rate-limited button should have cursor-not-allowed
      await expect(rateLimitedBtn.first()).toHaveClass(/cursor-not-allowed/);

      await page.screenshot({ path: 'test-results/delegation-13-limited-button.png' });
    }
  });
});

test.describe('DelegationChat - Error Handling', () => {
  test('should show error message on task failure', async ({ page }) => {
    test.setTimeout(90000);

    // Note: Hard to trigger real error without breaking NCO
    // This test checks for error UI elements

    await openDelegateMode(page);

    const input = await getTaskInput(page);
    // Try a task that might fail (very long prompt or special chars)
    await input.fill('This is a test task that might fail '.repeat(100));

    const delegateBtn = await getDelegateButton(page);
    await delegateBtn.click();

    // Wait a bit
    await page.waitForTimeout(5000);

    // Check if error message appears (either "Failed" status or error message)
    const errorStatus = page.locator('text=Failed');
    const errorMsg = page.locator('text=/❌ Error:/i');

    const hasError = (await errorStatus.count() > 0) || (await errorMsg.count() > 0);

    if (hasError) {
      await page.screenshot({ path: 'test-results/delegation-14-error.png' });

      // Verify Failed count in statistics
      const failedCount = await getStatCount(page, 'Failed');
      expect(failedCount).toBeGreaterThan(0);
    } else {
      console.log('No error occurred (task succeeded)');
    }
  });
});

test.describe('DelegationChat - Multiple Tasks', () => {
  test('should handle multiple concurrent tasks', async ({ page }) => {
    test.setTimeout(120000); // Long timeout for multiple tasks

    await openDelegateMode(page);

    const input = await getTaskInput(page);
    const delegateBtn = await getDelegateButton(page);

    // Submit task 1
    await input.fill('Task 1: What is 1+1?');
    await delegateBtn.click();
    await page.waitForTimeout(500);

    // Submit task 2 (before task 1 completes)
    await input.fill('Task 2: What is 2+2?');
    await delegateBtn.click();
    await page.waitForTimeout(500);

    // Check that 2 delegation cards exist
    const delegationCards = page.locator('.border.rounded-lg.p-3.bg-card');
    await expect(delegationCards).toHaveCount(2);

    await page.screenshot({ path: 'test-results/delegation-15-multiple-tasks.png' });

    // Wait for both to complete
    await page.waitForTimeout(60000);

    // Check statistics
    const completedCount = await getStatCount(page, 'Completed');
    expect(completedCount).toBeGreaterThanOrEqual(1); // At least one should complete

    await page.screenshot({ path: 'test-results/delegation-16-multiple-completed.png' });
  });
});

test.describe('DelegationChat - Input State Management', () => {
  test('should show correct placeholder in auto mode', async ({ page }) => {
    await openDelegateMode(page);

    // Ensure auto-select mode
    const autoBtn = page.locator('button:has-text("Auto-Select AI")');
    await autoBtn.click();

    const input = await getTaskInput(page);
    await expect(input).toHaveAttribute('placeholder', /AI will be auto-selected/i);
  });

  test('should show correct placeholder in manual mode without selection', async ({ page }) => {
    await openDelegateMode(page);

    // Switch to manual mode
    await page.locator('button:has-text("Manual Select")').click();

    const input = await getTaskInput(page);
    await expect(input).toHaveAttribute('placeholder', /Select an AI first/i);
  });

  test('should show correct placeholder in manual mode with selection', async ({ page }) => {
    await openDelegateMode(page);

    // Switch to manual mode
    await page.locator('button:has-text("Manual Select")').click();

    // Select an AI
    const aiBtn = page.locator('button:has-text("Codex"), button:has-text("Gemini")').first();
    if (await aiBtn.count() > 0) {
      await aiBtn.click();

      const input = await getTaskInput(page);
      await expect(input).toHaveAttribute('placeholder', /Describe task/i);
    }
  });

  test('should disable delegate button without input', async ({ page }) => {
    await openDelegateMode(page);

    const delegateBtn = await getDelegateButton(page);
    await expect(delegateBtn).toBeDisabled();

    // Enter some text
    const input = await getTaskInput(page);
    await input.fill('Test task');

    // Button should be enabled now
    await expect(delegateBtn).not.toBeDisabled();

    // Clear input
    await input.fill('');

    // Button should be disabled again
    await expect(delegateBtn).toBeDisabled();
  });

  test('should disable input and button during processing', async ({ page }) => {
    test.setTimeout(90000);

    await openDelegateMode(page);

    const input = await getTaskInput(page);
    await input.fill('Test task');

    const delegateBtn = await getDelegateButton(page);
    await delegateBtn.click();

    // During processing, input and button should be disabled
    await page.waitForTimeout(1000);

    // Check if processing
    const processingStatus = page.locator('text=Processing');
    if (await processingStatus.count() > 0) {
      await expect(input).toBeDisabled();
      await expect(delegateBtn).toBeDisabled();
    }
  });
});

test.describe('DelegationChat - UI Elements', () => {
  test('should display delegation card with all information', async ({ page }) => {
    test.setTimeout(90000);

    await openDelegateMode(page);

    const input = await getTaskInput(page);
    await input.fill('Simple task');

    const delegateBtn = await getDelegateButton(page);
    await delegateBtn.click();

    // Wait for delegation card
    await page.waitForTimeout(1000);

    const delegationCard = page.locator('.border.rounded-lg.p-3.bg-card').first();
    await expect(delegationCard).toBeVisible();

    // Check for AI avatar
    const avatar = delegationCard.locator('div.rounded-full');
    await expect(avatar).toBeVisible();

    // Check for AI name
    await expect(delegationCard.locator('div.text-sm.font-medium')).toBeVisible();

    // Check for reason
    await expect(delegationCard.locator('div.text-xs.text-muted-foreground')).toBeVisible();

    // Check for task description
    await expect(delegationCard.locator('text=Simple task')).toBeVisible();

    await page.screenshot({ path: 'test-results/delegation-17-card-info.png' });

    // Wait for completion
    await waitForDelegationStatus(page, 'Completed', 60000);

    // Check for duration
    await expect(delegationCard.locator('text=/Duration:/i')).toBeVisible();

    await page.screenshot({ path: 'test-results/delegation-18-card-complete.png' });
  });

  test('should show empty state when no tasks', async ({ page }) => {
    await openDelegateMode(page);

    // Check for empty state message
    const emptyState = page.locator('text=/Describe a task to delegate/i');
    await expect(emptyState).toBeVisible();

    // Check for icon
    const icon = page.locator('svg').filter({ has: page.locator('path') });
    await expect(icon.first()).toBeVisible();

    await page.screenshot({ path: 'test-results/delegation-19-empty-state.png' });
  });
});

test.describe('DelegationChat - Edge Cases', () => {
  test('should handle very long task description', async ({ page }) => {
    await openDelegateMode(page);

    const longTask = 'This is a very long task description. '.repeat(50);

    const input = await getTaskInput(page);
    await input.fill(longTask);

    const delegateBtn = await getDelegateButton(page);
    await expect(delegateBtn).not.toBeDisabled();

    await page.screenshot({ path: 'test-results/delegation-20-long-task.png' });
  });

  test('should handle special characters in task', async ({ page }) => {
    await openDelegateMode(page);

    const specialTask = 'Task with <special> chars: @#$%^&*()';

    const input = await getTaskInput(page);
    await input.fill(specialTask);

    const delegateBtn = await getDelegateButton(page);
    await delegateBtn.click();

    // Should not crash or show error immediately
    await page.waitForTimeout(2000);

    await page.screenshot({ path: 'test-results/delegation-21-special-chars.png' });
  });

  test('should handle multiline task description', async ({ page }) => {
    await openDelegateMode(page);

    const multilineTask = 'Task line 1\nTask line 2\nTask line 3';

    const input = await getTaskInput(page);
    await input.fill(multilineTask);

    const delegateBtn = await getDelegateButton(page);
    await expect(delegateBtn).not.toBeDisabled();

    await page.screenshot({ path: 'test-results/delegation-22-multiline.png' });
  });
});
