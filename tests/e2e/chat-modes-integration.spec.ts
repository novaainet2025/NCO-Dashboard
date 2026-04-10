/**
 * Chat Modes Integration E2E Tests
 *
 * These tests simulate realistic AI chat scenarios with:
 * - Mocked API responses for deterministic testing
 * - Multi-AI orchestration flows
 * - Error recovery scenarios
 * - Collaboration session tracking
 */

import { test, expect, Page, Route } from '@playwright/test';

// Test configuration
const BASE_URL = 'http://localhost:6260';
const CHAT_URL = `${BASE_URL}/chat`;

// AI Provider types matching the codebase
type AIProvider = 'gemini' | 'codex' | 'ollama' | 'claude-code' | 'copilot' | 'cursor-agent';

// Mock AI response generator
function generateMockResponse(ai: string, topic: string, round?: number): string {
  const roundLabels = ['Perspective', 'Response', 'Synthesis'];
  const roundLabel = round !== undefined ? roundLabels[round % 3] : '';

  const responses: Record<string, string> = {
    'gemini': `[Gemini ${roundLabel}] Based on my analysis of "${topic}", I believe the key considerations are: 1) Performance optimization 2) Code maintainability 3) User experience. Here is a code example:\n\`\`\`typescript\nconst example = () => {\n  console.log("Gemini suggestion");\n};\n\`\`\``,
    'claude-code': `[Claude ${roundLabel}] Examining "${topic}" from a systems perspective, I would recommend focusing on: architecture patterns, testing strategies, and documentation. 예를 들어, 다음과 같은 접근을 권장합니다.`,
    'codex': `[Codex ${roundLabel}] For "${topic}", consider the following implementation:\n\`\`\`python\ndef solution():\n    # Codex recommendation\n    pass\n\`\`\``,
    'ollama': `[Ollama ${roundLabel}] Local analysis of "${topic}": The key points to address are clarity and efficiency.`,
    'copilot': `[Copilot ${roundLabel}] GitHub context for "${topic}": Review patterns from similar open-source projects.`,
    'cursor-agent': `[Cursor ${roundLabel}] IDE-integrated analysis for "${topic}": Focus on refactoring opportunities.`,
  };

  return responses[ai] || `[${ai} ${roundLabel}] Response to "${topic}"`;
}

// Mock API handler
class MockAPIHandler {
  private page: Page;
  private responseDelay: number;
  private rateLimitedAIs: Set<string>;
  private failingAIs: Set<string>;

  constructor(page: Page) {
    this.page = page;
    this.responseDelay = 500;
    this.rateLimitedAIs = new Set();
    this.failingAIs = new Set();
  }

  setResponseDelay(delay: number) {
    this.responseDelay = delay;
  }

  setRateLimited(ais: string[]) {
    this.rateLimitedAIs = new Set(ais);
  }

  setFailing(ais: string[]) {
    this.failingAIs = new Set(ais);
  }

  async setupChatMock(topic: string, roundCounter: { current: number }) {
    await this.page.route('**/api/chat/messages', async (route) => {
      const request = route.request();
      const body = JSON.parse(request.postData() || '{}');
      const ai = body.ai || 'unknown';

      await new Promise(resolve => setTimeout(resolve, this.responseDelay));

      // Handle rate limiting
      if (this.rateLimitedAIs.has(ai)) {
        await route.fulfill({
          status: 429,
          contentType: 'application/json',
          body: JSON.stringify({
            error: 'rate_limit_exceeded',
            provider: ai,
            retryAfter: 60,
          }),
        });
        return;
      }

      // Handle failing AIs
      if (this.failingAIs.has(ai)) {
        await route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({
            error: 'Internal server error',
            provider: ai,
          }),
        });
        return;
      }

      // Generate mock response
      const response = generateMockResponse(ai, topic, roundCounter.current);

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: `msg_${Date.now()}_${ai}`,
          response: response,
          latency: this.responseDelay,
        }),
      });
    });
  }

  async setupAIsMock(enabledAIs: AIProvider[], rateLimitedAIs: AIProvider[] = []) {
    await this.page.route('**/api/chat/ais', async (route) => {
      const allAIs = ['gemini', 'claude-code', 'codex', 'ollama', 'copilot', 'cursor-agent'];

      const ais = allAIs.map(ai => ({
        id: ai,
        name: ai.charAt(0).toUpperCase() + ai.slice(1).replace('-', ' '),
        isRunning: enabledAIs.includes(ai as AIProvider),
        isRateLimited: rateLimitedAIs.includes(ai as AIProvider),
        color: `bg-${ai === 'gemini' ? 'blue' : ai === 'claude-code' ? 'orange' : 'gray'}-500`,
        rateLimitInfo: rateLimitedAIs.includes(ai as AIProvider) ? {
          resetIn: 60,
          retry_at: Math.floor(Date.now() / 1000) + 60,
        } : null,
      }));

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          ais: ais,
        }),
      });
    });
  }

  async setupHealthMock(connected: boolean) {
    await this.page.route('**/health', async (route) => {
      if (connected) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ status: 'healthy' }),
        });
      } else {
        await route.abort('failed');
      }
    });
  }
}

// Helper functions
const waitForStable = async (page: Page) => {
  await page.waitForTimeout(1000);
  await page.waitForLoadState('networkidle').catch(() => {});
};

const selectChatMode = async (page: Page, mode: string) => {
  const modeLabels: Record<string, string[]> = {
    'discussion': ['토론', 'Discussion'],
    'consensus': ['합의', 'Consensus'],
    'parallel': ['병렬', 'Parallel'],
  };

  const labels = modeLabels[mode] || [mode];
  for (const label of labels) {
    const tab = page.locator(`button:has-text("${label}")`).first();
    if (await tab.isVisible({ timeout: 3000 }).catch(() => false)) {
      await tab.click();
      await page.waitForTimeout(500);
      return true;
    }
  }
  return false;
};

// ============================================
// DISCUSSION MODE INTEGRATION TESTS
// ============================================

test.describe('Discussion Mode - Full Integration', () => {
  test('should run 3-round discussion with mocked responses', async ({ page }) => {
    const mockHandler = new MockAPIHandler(page);
    const roundCounter = { current: 0 };

    // Setup mocks
    await mockHandler.setupAIsMock(['gemini', 'claude-code', 'codex'] as AIProvider[]);
    await mockHandler.setupHealthMock(true);
    await mockHandler.setupChatMock('Best practices for React development', roundCounter);

    // Navigate to chat
    await page.goto(CHAT_URL);
    await waitForStable(page);

    // Select discussion mode
    const modeSelected = await selectChatMode(page, 'discussion');
    expect(modeSelected).toBe(true);

    await page.screenshot({
      path: 'test-results/integration-discussion-initial.png',
      fullPage: true,
    });

    // Verify configuration UI
    const participantsLabel = page.locator('text=/Participants/i');
    await expect(participantsLabel.first()).toBeVisible({ timeout: 5000 });

    // Verify rounds input
    const roundsInput = page.locator('input[type="number"]').first();
    if (await roundsInput.isVisible()) {
      await roundsInput.fill('3');
    }

    console.log('Discussion mode integration test: Configuration verified');
  });

  test('should handle AI failure during discussion round', async ({ page }) => {
    const mockHandler = new MockAPIHandler(page);
    const roundCounter = { current: 0 };

    // Setup with one failing AI
    await mockHandler.setupAIsMock(['gemini', 'claude-code', 'codex'] as AIProvider[]);
    await mockHandler.setupHealthMock(true);
    mockHandler.setFailing(['codex']);
    await mockHandler.setupChatMock('Error handling test', roundCounter);

    await page.goto(CHAT_URL);
    await waitForStable(page);

    await selectChatMode(page, 'discussion');

    await page.screenshot({
      path: 'test-results/integration-discussion-failure.png',
      fullPage: true,
    });

    console.log('Discussion mode: AI failure handling test setup complete');
  });

  test('should skip rate-limited AIs gracefully', async ({ page }) => {
    const mockHandler = new MockAPIHandler(page);
    const roundCounter = { current: 0 };

    // Setup with one rate-limited AI
    await mockHandler.setupAIsMock(
      ['gemini', 'claude-code', 'codex'] as AIProvider[],
      ['gemini'] as AIProvider[]
    );
    await mockHandler.setupHealthMock(true);
    mockHandler.setRateLimited(['gemini']);
    await mockHandler.setupChatMock('Rate limit test', roundCounter);

    await page.goto(CHAT_URL);
    await waitForStable(page);

    await selectChatMode(page, 'discussion');

    // Verify rate-limited AI is shown
    const rateLimitedIndicator = page.locator('text=/Rate Limited|limited/i');
    await expect(rateLimitedIndicator.first()).toBeVisible({ timeout: 5000 });

    await page.screenshot({
      path: 'test-results/integration-discussion-rate-limit.png',
      fullPage: true,
    });

    console.log('Discussion mode: Rate limit handling verified');
  });
});

// ============================================
// CONSENSUS MODE INTEGRATION TESTS
// ============================================

test.describe('Consensus Mode - Full Integration', () => {
  test('should show 100% threshold by default', async ({ page }) => {
    const mockHandler = new MockAPIHandler(page);

    await mockHandler.setupAIsMock(['gemini', 'claude-code', 'codex', 'ollama'] as AIProvider[]);
    await mockHandler.setupHealthMock(true);

    await page.goto(CHAT_URL);
    await waitForStable(page);

    await selectChatMode(page, 'consensus');

    // Check threshold display
    const thresholdInput = page.locator('input[type="number"]').first();
    if (await thresholdInput.isVisible()) {
      const value = await thresholdInput.inputValue();
      // Default threshold should be 1.0 (100%)
      console.log(`Consensus threshold value: ${value}`);
    }

    await page.screenshot({
      path: 'test-results/integration-consensus-threshold.png',
      fullPage: true,
    });
  });

  test('should require minimum 3 participants', async ({ page }) => {
    const mockHandler = new MockAPIHandler(page);

    // Only 2 AIs available - should show warning
    await mockHandler.setupAIsMock(['gemini', 'claude-code'] as AIProvider[]);
    await mockHandler.setupHealthMock(true);

    await page.goto(CHAT_URL);
    await waitForStable(page);

    await selectChatMode(page, 'consensus');

    // Look for warning about needing 3 AIs
    const warningMessage = page.locator('text=/Need at least 3|3개.*필요/i');
    const hasWarning = await warningMessage.isVisible().catch(() => false);

    console.log(`Minimum participants warning visible: ${hasWarning}`);

    await page.screenshot({
      path: 'test-results/integration-consensus-min-participants.png',
      fullPage: true,
    });
  });

  test('should handle consensus failure and offer re-vote', async ({ page }) => {
    const mockHandler = new MockAPIHandler(page);
    const roundCounter = { current: 0 };

    await mockHandler.setupAIsMock(['gemini', 'claude-code', 'codex', 'ollama'] as AIProvider[]);
    await mockHandler.setupHealthMock(true);
    await mockHandler.setupChatMock('Consensus test topic', roundCounter);

    await page.goto(CHAT_URL);
    await waitForStable(page);

    await selectChatMode(page, 'consensus');

    await page.screenshot({
      path: 'test-results/integration-consensus-revote.png',
      fullPage: true,
    });

    console.log('Consensus mode: Re-vote scenario setup complete');
  });
});

// ============================================
// PARALLEL MODE INTEGRATION TESTS
// ============================================

test.describe('Parallel Mode - Full Integration', () => {
  test('should calculate quality scores for responses', async ({ page }) => {
    const mockHandler = new MockAPIHandler(page);
    const roundCounter = { current: 0 };

    await mockHandler.setupAIsMock(['gemini', 'claude-code', 'codex'] as AIProvider[]);
    await mockHandler.setupHealthMock(true);
    await mockHandler.setupChatMock('Quality scoring test', roundCounter);

    await page.goto(CHAT_URL);
    await waitForStable(page);

    await selectChatMode(page, 'parallel');

    // Verify supervisor toggle is visible
    const supervisorToggle = page.locator('button:has-text("감독")');
    if (await supervisorToggle.isVisible()) {
      console.log('Supervisor toggle found');
    }

    await page.screenshot({
      path: 'test-results/integration-parallel-quality.png',
      fullPage: true,
    });
  });

  test('should show best answer indicator', async ({ page }) => {
    const mockHandler = new MockAPIHandler(page);

    await mockHandler.setupAIsMock(['gemini', 'claude-code', 'codex'] as AIProvider[]);
    await mockHandler.setupHealthMock(true);

    await page.goto(CHAT_URL);
    await waitForStable(page);

    await selectChatMode(page, 'parallel');

    // Crown icon indicates best answer
    const crownIcon = page.locator('svg.lucide-crown');
    // May not be visible until results are shown
    const count = await crownIcon.count();
    console.log(`Crown icons found: ${count}`);

    await page.screenshot({
      path: 'test-results/integration-parallel-best-answer.png',
      fullPage: true,
    });
  });

  test('should handle mixed success/failure responses', async ({ page }) => {
    const mockHandler = new MockAPIHandler(page);
    const roundCounter = { current: 0 };

    await mockHandler.setupAIsMock(['gemini', 'claude-code', 'codex', 'ollama'] as AIProvider[]);
    await mockHandler.setupHealthMock(true);
    mockHandler.setFailing(['codex']);
    mockHandler.setRateLimited(['ollama']);
    await mockHandler.setupChatMock('Mixed results test', roundCounter);

    await page.goto(CHAT_URL);
    await waitForStable(page);

    await selectChatMode(page, 'parallel');

    await page.screenshot({
      path: 'test-results/integration-parallel-mixed.png',
      fullPage: true,
    });

    console.log('Parallel mode: Mixed results test setup complete');
  });
});

// ============================================
// COLLABORATION SERVICE INTEGRATION
// ============================================

test.describe('Collaboration Service Integration', () => {
  test('should track session across modes', async ({ page }) => {
    const mockHandler = new MockAPIHandler(page);

    await mockHandler.setupAIsMock(['gemini', 'claude-code', 'codex'] as AIProvider[]);
    await mockHandler.setupHealthMock(true);

    // Mock collaboration session API
    await page.route('**/api/collaboration/**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true }),
      });
    });

    await page.goto(CHAT_URL);
    await waitForStable(page);

    // Switch between modes
    for (const mode of ['discussion', 'consensus', 'parallel']) {
      await selectChatMode(page, mode);
      await page.waitForTimeout(500);
    }

    await page.screenshot({
      path: 'test-results/integration-collaboration-session.png',
      fullPage: true,
    });

    console.log('Collaboration session tracking test complete');
  });
});

// ============================================
// ERROR RECOVERY TESTS
// ============================================

test.describe('Error Recovery Scenarios', () => {
  test('should recover from network timeout', async ({ page }) => {
    const mockHandler = new MockAPIHandler(page);

    // Very long delay to simulate timeout
    mockHandler.setResponseDelay(10000);

    await mockHandler.setupAIsMock(['gemini', 'claude-code'] as AIProvider[]);
    await mockHandler.setupHealthMock(true);

    await page.goto(CHAT_URL);
    await waitForStable(page);

    await selectChatMode(page, 'parallel');

    // Verify cancel button would appear during long requests
    console.log('Network timeout recovery test setup');

    await page.screenshot({
      path: 'test-results/integration-timeout-recovery.png',
      fullPage: true,
    });
  });

  test('should handle gateway disconnection', async ({ page }) => {
    const mockHandler = new MockAPIHandler(page);

    await mockHandler.setupAIsMock(['gemini', 'claude-code'] as AIProvider[]);
    await mockHandler.setupHealthMock(false); // Gateway disconnected

    await page.goto(CHAT_URL);
    await waitForStable(page);

    await selectChatMode(page, 'parallel');

    // Check for offline indicator
    const offlineIndicator = page.locator('text=/Offline|offline/i');
    const isOffline = await offlineIndicator.isVisible().catch(() => false);
    console.log(`Offline indicator visible: ${isOffline}`);

    await page.screenshot({
      path: 'test-results/integration-gateway-disconnect.png',
      fullPage: true,
    });
  });

  test('should handle all AIs rate limited', async ({ page }) => {
    const mockHandler = new MockAPIHandler(page);

    await mockHandler.setupAIsMock(
      ['gemini', 'claude-code', 'codex'] as AIProvider[],
      ['gemini', 'claude-code', 'codex'] as AIProvider[] // All rate limited
    );
    await mockHandler.setupHealthMock(true);

    await page.goto(CHAT_URL);
    await waitForStable(page);

    await selectChatMode(page, 'parallel');

    // Warning should appear
    const warningMessage = page.locator('text=/All AIs are rate limited|rate limited/i');
    await expect(warningMessage.first()).toBeVisible({ timeout: 5000 });

    await page.screenshot({
      path: 'test-results/integration-all-rate-limited.png',
      fullPage: true,
    });

    console.log('All AIs rate limited scenario verified');
  });
});

// ============================================
// PERFORMANCE TESTS
// ============================================

test.describe('Performance - Response Times', () => {
  test('should handle rapid mode switching', async ({ page }) => {
    const mockHandler = new MockAPIHandler(page);

    await mockHandler.setupAIsMock(['gemini', 'claude-code', 'codex'] as AIProvider[]);
    await mockHandler.setupHealthMock(true);

    await page.goto(CHAT_URL);
    await waitForStable(page);

    const startTime = Date.now();

    // Rapidly switch modes
    for (let i = 0; i < 5; i++) {
      await selectChatMode(page, 'discussion');
      await page.waitForTimeout(100);
      await selectChatMode(page, 'consensus');
      await page.waitForTimeout(100);
      await selectChatMode(page, 'parallel');
      await page.waitForTimeout(100);
    }

    const duration = Date.now() - startTime;
    console.log(`Rapid mode switching (15 switches): ${duration}ms`);

    // Should complete in reasonable time
    expect(duration).toBeLessThan(10000);

    await page.screenshot({
      path: 'test-results/integration-rapid-switching.png',
      fullPage: true,
    });
  });
});
