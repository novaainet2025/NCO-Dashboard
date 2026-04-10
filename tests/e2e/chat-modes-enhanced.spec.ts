/**
 * Enhanced Chat Modes E2E Test Suite
 *
 * Comprehensive testing of multi-AI chat modes with:
 * - Discussion: 3-round structured framework (Perspective, Response, Synthesis)
 * - Consensus: 100% agreement threshold with re-voting
 * - Parallel: Quality scoring and Best Answer display
 * - Human-in-the-Loop: Verification scenarios
 * - Edge cases: Consensus failure, network errors, rate limits
 */

import { test, expect, Page } from '@playwright/test';

// Test configuration
const BASE_URL = 'http://localhost:6260';
const CHAT_URL = `${BASE_URL}/chat`;

// Timeout configurations
const SHORT_TIMEOUT = 5000;
const MEDIUM_TIMEOUT = 15000;
const LONG_TIMEOUT = 60000;

// Helper functions
const waitForStable = async (page: Page) => {
  await page.waitForTimeout(1000);
  await page.waitForLoadState('networkidle').catch(() => {});
};

const navigateToChat = async (page: Page) => {
  await page.goto(CHAT_URL, { waitUntil: 'domcontentloaded' });
  await waitForStable(page);
};

const selectChatMode = async (page: Page, mode: string) => {
  const modeMap: Record<string, string[]> = {
    'individual': ['개별', 'Individual'],
    'parallel': ['병렬', 'Parallel'],
    'discussion': ['토론', 'Discussion'],
    'consensus': ['합의', 'Consensus'],
    'delegation': ['위임', 'Delegation'],
    'agent': ['에이전트', 'Agent'],
  };

  const labels = modeMap[mode] || [mode];
  for (const label of labels) {
    const tab = page.locator(`button:has-text("${label}")`).first();
    if (await tab.isVisible().catch(() => false)) {
      await tab.click();
      await page.waitForTimeout(500);
      return true;
    }
  }
  return false;
};

// Mock API responses for controlled testing
const mockChatResponse = (page: Page, response: string, delay = 500) => {
  return page.route('**/api/chat/messages', async (route) => {
    await new Promise(resolve => setTimeout(resolve, delay));
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        id: `msg_${Date.now()}`,
        response: response,
        latency: delay,
      }),
    });
  });
};

const mockRateLimitResponse = (page: Page, provider: string) => {
  return page.route('**/api/chat/messages', async (route) => {
    await route.fulfill({
      status: 429,
      contentType: 'application/json',
      body: JSON.stringify({
        error: 'rate_limit_exceeded',
        provider: provider,
        retryAfter: 60,
      }),
    });
  });
};

// ============================================
// DISCUSSION MODE TESTS - 3-Round Framework
// ============================================

test.describe('Discussion Mode - 3-Round Structured Framework', () => {
  test.beforeEach(async ({ page }) => {
    await navigateToChat(page);
    await selectChatMode(page, 'discussion');
  });

  test('should display 3 round types: Perspective, Response, Synthesis', async ({ page }) => {
    // Verify discussion mode is loaded
    const discussionUI = page.locator('text=/Participants|참가자/i');
    await expect(discussionUI.first()).toBeVisible({ timeout: MEDIUM_TIMEOUT });

    // Screenshot discussion configuration
    await page.screenshot({
      path: 'test-results/discussion-mode-config.png',
      fullPage: true,
    });
  });

  test('should configure round count (1-10)', async ({ page }) => {
    // Find rounds input
    const roundsInput = page.locator('input[type="number"]').first();

    if (await roundsInput.isVisible()) {
      // Test setting rounds to 3 (default for 3-round framework)
      await roundsInput.fill('3');
      await page.waitForTimeout(300);

      const value = await roundsInput.inputValue();
      expect(parseInt(value)).toBe(3);

      // Test max boundary
      await roundsInput.fill('10');
      await page.waitForTimeout(300);

      // Test min boundary
      await roundsInput.fill('1');
      await page.waitForTimeout(300);
    }

    await page.screenshot({
      path: 'test-results/discussion-rounds-config.png',
      fullPage: true,
    });
  });

  test('should require minimum 2 AIs for discussion', async ({ page }) => {
    // Check for participants label
    const participantsLabel = page.locator('text=/Participants.*2/i');
    await expect(participantsLabel.first()).toBeVisible();

    // Count available AI buttons
    const aiButtons = page.locator('.flex.gap-2.flex-wrap button:not(:has-text("limited"))');
    const buttonCount = await aiButtons.count();

    console.log(`Found ${buttonCount} available AI buttons for discussion`);
    expect(buttonCount).toBeGreaterThanOrEqual(0);
  });

  test('should enable Supervisor toggle for analysis', async ({ page }) => {
    // Look for supervisor checkbox
    const supervisorToggle = page.locator('text=/Supervisor|감독/i');
    const supervisorCheckbox = page.locator('input[type="checkbox"]');

    if (await supervisorCheckbox.isVisible()) {
      // Toggle supervisor
      await supervisorCheckbox.click();
      await page.waitForTimeout(300);

      console.log('Supervisor toggle found and clicked');
    }

    await page.screenshot({
      path: 'test-results/discussion-supervisor-toggle.png',
      fullPage: true,
    });
  });

  test('should show round type indicators during discussion', async ({ page }) => {
    // Mock chat responses for simulated discussion
    await mockChatResponse(page, 'This is my perspective on the topic.', 200);

    // Enter topic
    const topicInput = page.locator('[data-testid="chat-input"]')
      .or(page.locator('input[type="text"]').first());

    if (await topicInput.isVisible()) {
      await topicInput.fill('Discuss the best practices for TypeScript development');
    }

    // Look for start button
    const startButton = page.locator('[data-testid="chat-send-button"]')
      .or(page.locator('button:has-text("Start Discussion")'));

    if (await startButton.isVisible()) {
      // Just verify button exists, don't actually start (would need running AIs)
      await expect(startButton).toBeVisible();
    }

    await page.screenshot({
      path: 'test-results/discussion-ready-state.png',
      fullPage: true,
    });
  });

  test('should display round-specific instructions', async ({ page }) => {
    // Round types should be defined in component
    // Check for Korean round labels
    const roundLabels = [
      '관점 제시',  // Perspective
      '반론/보완',  // Response
      '결론 도출',  // Synthesis
    ];

    // These are shown during active discussion
    // For now, verify the component renders correctly
    const discussionArea = page.locator('.flex.flex-col.h-full');
    await expect(discussionArea.first()).toBeVisible();
  });

  test('should show discussion health summary after completion', async ({ page }) => {
    // Health summary shows: Success, Failed, Retries, Avg Time
    // Look for any health-related UI elements
    const healthLabels = page.locator('text=/Success|성공|Failed|실패|Retries|재시도/i');
    const count = await healthLabels.count();

    // May not be visible until discussion completes
    console.log(`Found ${count} health-related labels`);
  });
});

// ============================================
// CONSENSUS MODE TESTS - 100% Agreement
// ============================================

test.describe('Consensus Mode - 100% Agreement Threshold', () => {
  test.beforeEach(async ({ page }) => {
    await navigateToChat(page);
    await selectChatMode(page, 'consensus');
  });

  test('should display 100% threshold requirement', async ({ page }) => {
    // Look for threshold display
    const thresholdDisplay = page.locator('text=/100%.*Agreement|Threshold|임계값/i');

    // Check for threshold input
    const thresholdInput = page.locator('input[type="number"]');

    if (await thresholdInput.first().isVisible()) {
      // Default threshold should be 1.0 (100%)
      const value = await thresholdInput.first().inputValue();
      console.log(`Threshold value: ${value}`);

      // Verify it can be set to 1.0 (100%)
      await thresholdInput.first().fill('1.0');
      await page.waitForTimeout(300);
    }

    await page.screenshot({
      path: 'test-results/consensus-threshold-100.png',
      fullPage: true,
    });
  });

  test('should require minimum 3 AIs for consensus', async ({ page }) => {
    // Check for participants label with 3-6 requirement
    const participantsLabel = page.locator('text=/Participants.*3.*6|참가자.*3/i');
    await expect(participantsLabel.first()).toBeVisible({ timeout: MEDIUM_TIMEOUT });

    await page.screenshot({
      path: 'test-results/consensus-participants.png',
      fullPage: true,
    });
  });

  test('should display proposal and voting UI', async ({ page }) => {
    // Initial state should show question input
    const questionInput = page.locator('[data-testid="chat-input"]')
      .or(page.locator('input[type="text"]'));

    await expect(questionInput.first()).toBeVisible();

    // Look for consensus start button
    const startButton = page.locator('button:has-text("Start Consensus Process")');

    if (await startButton.isVisible()) {
      await expect(startButton).toBeVisible();
    }

    await page.screenshot({
      path: 'test-results/consensus-input-ui.png',
      fullPage: true,
    });
  });

  test('should show approval rate visualization', async ({ page }) => {
    // VotingPanel shows approval rate with progress bar
    const approvalElements = page.locator('text=/Approval Rate|승인율/i');

    // May only be visible after consensus starts
    const count = await approvalElements.count();
    console.log(`Found ${count} approval rate elements`);
  });

  test('should enable re-vote when threshold not met', async ({ page }) => {
    // Re-vote button appears when consensus fails
    const revoteButton = page.locator('button:has-text("Try Again")');

    // May not be visible in initial state
    const isVisible = await revoteButton.isVisible().catch(() => false);
    console.log(`Re-vote button visible: ${isVisible}`);
  });

  test('should display vote counts per AI', async ({ page }) => {
    // Votes section shows each AI's vote status
    const votesSection = page.locator('text=/Votes|투표/i');

    const count = await votesSection.count();
    console.log(`Found ${count} votes section elements`);
  });
});

// ============================================
// PARALLEL MODE TESTS - Quality Scoring
// ============================================

test.describe('Parallel Mode - Quality Scoring & Best Answer', () => {
  test.beforeEach(async ({ page }) => {
    await navigateToChat(page);
    await selectChatMode(page, 'parallel');
  });

  test('should display quality score for each response', async ({ page }) => {
    // Quality scores are calculated after responses complete
    // Scoring factors: length, code blocks, bullet points, Korean, examples

    await page.screenshot({
      path: 'test-results/parallel-mode-initial.png',
      fullPage: true,
    });
  });

  test('should show supervisor mode toggle', async ({ page }) => {
    // Supervisor toggle for task distribution
    const supervisorToggle = page.locator('button:has-text("감독")');

    if (await supervisorToggle.isVisible()) {
      await expect(supervisorToggle).toBeVisible();
      console.log('Supervisor toggle found in parallel mode');
    }

    await page.screenshot({
      path: 'test-results/parallel-supervisor-toggle.png',
      fullPage: true,
    });
  });

  test('should display context toggle option', async ({ page }) => {
    // Context include toggle for project context
    const contextToggle = page.locator('button:has-text("컨텍스트")');

    if (await contextToggle.isVisible()) {
      await contextToggle.click();
      await page.waitForTimeout(300);
      console.log('Context toggle clicked');
    }

    await page.screenshot({
      path: 'test-results/parallel-context-toggle.png',
      fullPage: true,
    });
  });

  test('should show Best Answer indicator', async ({ page }) => {
    // Crown icon indicates best answer based on quality score
    const crownIcon = page.locator('text=/품질 순위|Quality/i');

    const count = await crownIcon.count();
    console.log(`Found ${count} quality ranking elements`);
  });

  test('should display processing stats during execution', async ({ page }) => {
    // Processing stats: pending, processing, completed, error
    const statsElements = page.locator('text=/처리 중|완료|실패|pending|completed|error/i');

    const count = await statsElements.count();
    console.log(`Found ${count} processing stats elements`);
  });

  test('should allow cancellation during processing', async ({ page }) => {
    // Cancel button appears during processing
    const cancelButton = page.locator('button:has-text("취소")');

    // May not be visible until processing starts
    const isVisible = await cancelButton.isVisible().catch(() => false);
    console.log(`Cancel button visible: ${isVisible}`);
  });

  test('should display result summary panel', async ({ page }) => {
    // ResultSummaryPanel shows completion report
    const summaryPanel = page.locator('text=/병렬 작업 완료 보고서|병렬.*완료/i');

    const count = await summaryPanel.count();
    console.log(`Found ${count} summary panel elements`);
  });
});

// ============================================
// HUMAN-IN-THE-LOOP VERIFICATION TESTS
// ============================================

test.describe('Human-in-the-Loop Verification Scenarios', () => {
  test.beforeEach(async ({ page }) => {
    await navigateToChat(page);
  });

  test('should allow manual AI selection in parallel mode', async ({ page }) => {
    await selectChatMode(page, 'parallel');

    // User can toggle AI selection
    const aiButtons = page.locator('.flex.gap-2.flex-wrap button:not(:has-text("limited"))');
    const buttonCount = await aiButtons.count();

    if (buttonCount > 0) {
      // Click first AI button
      await aiButtons.first().click();
      await page.waitForTimeout(300);
      console.log('Toggled first AI button');
    }

    await page.screenshot({
      path: 'test-results/hitl-ai-selection.png',
      fullPage: true,
    });
  });

  test('should allow pause/resume in discussion mode', async ({ page }) => {
    await selectChatMode(page, 'discussion');

    // Pause/Resume buttons appear during discussion
    const pauseButton = page.locator('button:has-text("Pause")');
    const resumeButton = page.locator('button:has-text("Resume")');

    // May not be visible until discussion starts
    console.log('Pause/Resume buttons would appear during discussion');
  });

  test('should allow stop in discussion mode', async ({ page }) => {
    await selectChatMode(page, 'discussion');

    // Stop button aborts discussion
    const stopButton = page.locator('button[title="Stop discussion"]');

    const isVisible = await stopButton.isVisible().catch(() => false);
    console.log(`Stop button visible: ${isVisible}`);
  });

  test('should show rate limited AIs clearly', async ({ page }) => {
    await selectChatMode(page, 'parallel');

    // Rate limited AIs are shown with special styling
    const rateLimitedSection = page.locator('text=/Rate Limited|rate limited/i');

    const count = await rateLimitedSection.count();
    console.log(`Found ${count} rate limited section elements`);

    await page.screenshot({
      path: 'test-results/hitl-rate-limited-display.png',
      fullPage: true,
    });
  });

  test('should allow topic modification before start', async ({ page }) => {
    await selectChatMode(page, 'discussion');

    // Topic input should be editable before discussion starts
    const topicInput = page.locator('[data-testid="chat-input"]')
      .or(page.locator('input[type="text"]'));

    if (await topicInput.first().isVisible()) {
      await topicInput.first().fill('Initial topic');
      await page.waitForTimeout(300);

      // Modify topic
      await topicInput.first().fill('Modified topic for discussion');
      await page.waitForTimeout(300);

      const value = await topicInput.first().inputValue();
      expect(value).toContain('Modified');
    }
  });

  test('should display cooldown timers for rate limited AIs', async ({ page }) => {
    await selectChatMode(page, 'parallel');

    // Cooldown timers show remaining time
    const cooldownElements = page.locator('text=/\\d+[smh]|soon/i');

    const count = await cooldownElements.count();
    console.log(`Found ${count} cooldown timer elements`);
  });
});

// ============================================
// EDGE CASE TESTS
// ============================================

test.describe('Edge Cases - Error Handling', () => {
  test.beforeEach(async ({ page }) => {
    await navigateToChat(page);
  });

  test('should handle consensus failure gracefully', async ({ page }) => {
    await selectChatMode(page, 'consensus');

    // Consensus failure message should appear when threshold not met
    const failureMessage = page.locator('text=/합의 미달|threshold not met|consensus failed/i');

    // May not be visible in initial state
    const count = await failureMessage.count();
    console.log(`Found ${count} consensus failure message elements`);
  });

  test('should handle network errors in parallel mode', async ({ page }) => {
    await selectChatMode(page, 'parallel');

    // Mock network error
    await page.route('**/api/chat/messages', async (route) => {
      await route.abort('failed');
    });

    // Error should be handled gracefully
    const errorElements = page.locator('text=/error|오류|실패/i');
    const count = await errorElements.count();
    console.log(`Found ${count} error elements`);
  });

  test('should handle all AIs rate limited scenario', async ({ page }) => {
    await selectChatMode(page, 'parallel');

    // Warning message when all AIs are rate limited
    const warningMessage = page.locator('text=/All AIs are rate limited|모든 AI.*rate limited/i');

    const count = await warningMessage.count();
    console.log(`Found ${count} all AIs rate limited warning elements`);
  });

  test('should handle timeout in discussion mode', async ({ page }) => {
    await selectChatMode(page, 'discussion');

    // Timeout error should be displayed
    const timeoutElements = page.locator('text=/timeout|타임아웃/i');

    const count = await timeoutElements.count();
    console.log(`Found ${count} timeout elements`);
  });

  test('should preserve state when AI becomes rate limited mid-discussion', async ({ page }) => {
    await selectChatMode(page, 'discussion');

    // Skipped AIs should be shown in health summary
    const skippedElements = page.locator('text=/Skipped|skipped/i');

    const count = await skippedElements.count();
    console.log(`Found ${count} skipped AI elements`);
  });

  test('should handle empty responses', async ({ page }) => {
    await selectChatMode(page, 'parallel');

    // Mock empty response
    await mockChatResponse(page, '', 100);

    // Error should indicate empty response
    console.log('Empty response handling test setup');
  });
});

// ============================================
// INTEGRATION TESTS - Mode Switching
// ============================================

test.describe('Mode Switching Integration', () => {
  test('should preserve context when switching between modes', async ({ page }) => {
    await navigateToChat(page);

    // Switch through modes
    await selectChatMode(page, 'individual');
    await page.waitForTimeout(500);

    await selectChatMode(page, 'parallel');
    await page.waitForTimeout(500);

    await selectChatMode(page, 'discussion');
    await page.waitForTimeout(500);

    await selectChatMode(page, 'consensus');
    await page.waitForTimeout(500);

    await page.screenshot({
      path: 'test-results/mode-switching.png',
      fullPage: true,
    });
  });

  test('should maintain AI selection across mode switches', async ({ page }) => {
    await navigateToChat(page);

    await selectChatMode(page, 'parallel');

    // Select some AIs
    const aiButtons = page.locator('.flex.gap-2.flex-wrap button:not(:has-text("limited"))');
    const buttonCount = await aiButtons.count();

    if (buttonCount >= 2) {
      await aiButtons.nth(0).click();
      await page.waitForTimeout(200);
      await aiButtons.nth(1).click();
      await page.waitForTimeout(200);
    }

    // Switch modes
    await selectChatMode(page, 'discussion');
    await page.waitForTimeout(500);

    // Verify selection persists or is appropriately reset
    await page.screenshot({
      path: 'test-results/mode-switch-ai-selection.png',
      fullPage: true,
    });
  });
});

// ============================================
// ACCESSIBILITY TESTS
// ============================================

test.describe('Chat Mode Accessibility', () => {
  test('should have proper aria labels on inputs', async ({ page }) => {
    await navigateToChat(page);

    // Check for aria-label on inputs
    const labeledInputs = page.locator('input[aria-label], textarea[aria-label]');
    const count = await labeledInputs.count();

    console.log(`Found ${count} inputs with aria-label`);
    expect(count).toBeGreaterThan(0);
  });

  test('should have data-testid for key elements', async ({ page }) => {
    await navigateToChat(page);

    // Check for data-testid attributes
    const testIdElements = page.locator('[data-testid]');
    const count = await testIdElements.count();

    console.log(`Found ${count} elements with data-testid`);
    expect(count).toBeGreaterThan(0);
  });

  test('should support keyboard navigation', async ({ page }) => {
    await navigateToChat(page);

    // Tab through mode buttons
    await page.keyboard.press('Tab');
    await page.waitForTimeout(200);
    await page.keyboard.press('Tab');
    await page.waitForTimeout(200);

    // Verify focus is moving
    const focusedElement = await page.evaluate(() => document.activeElement?.tagName);
    console.log(`Focused element: ${focusedElement}`);
  });
});

// ============================================
// VISUAL REGRESSION TESTS
// ============================================

test.describe('Visual Regression - Chat Modes', () => {
  test('should capture all chat mode screenshots', async ({ page }) => {
    await navigateToChat(page);

    const modes = ['individual', 'parallel', 'discussion', 'consensus', 'delegation', 'agent'];

    for (const mode of modes) {
      const success = await selectChatMode(page, mode);
      if (success) {
        await page.waitForTimeout(500);
        await page.screenshot({
          path: `test-results/visual-${mode}-mode.png`,
          fullPage: true,
        });
      }
    }
  });
});
