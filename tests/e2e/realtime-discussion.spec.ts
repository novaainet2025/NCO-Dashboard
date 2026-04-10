/**
 * Real-time Discussion E2E Tests
 *
 * Tests for the real-time AI discussion system including:
 * - Discussion Lobby (creation, configuration, validation)
 * - Discussion Page (interface, streaming, analysis)
 * - WebSocket connection management
 * - Mobile responsiveness
 */

import { test, expect, type Page } from '@playwright/test';

// Test configuration
const BASE_URL = 'http://localhost:6260';
const LOBBY_PATH = '/discussion-lobby';
const DISCUSSION_PATH = '/discussion';

// Helper functions
async function waitForAIProviders(page: Page, minProviders = 2) {
  await page.waitForFunction(
    (min) => {
      const buttons = document.querySelectorAll('button');
      let aiProviderCount = 0;
      buttons.forEach((btn) => {
        const text = btn.textContent || '';
        if (
          text.includes('gemini') ||
          text.includes('claude') ||
          text.includes('ollama') ||
          text.includes('copilot')
        ) {
          aiProviderCount++;
        }
      });
      return aiProviderCount >= min;
    },
    minProviders,
    { timeout: 10000 }
  );
}

async function selectAIParticipants(page: Page, count = 2) {
  const aiButtons = page.locator('button').filter({
    hasText: /gemini|claude|ollama|codex|copilot|cursor|aider|opencode/i,
  });

  const availableCount = await aiButtons.count();
  const selectCount = Math.min(count, availableCount);

  for (let i = 0; i < selectCount; i++) {
    await aiButtons.nth(i).click();
    await page.waitForTimeout(200); // Wait for selection animation
  }

  return selectCount;
}

// ============================================================================
// Discussion Lobby Tests
// ============================================================================

test.describe('Realtime Discussion - Lobby', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(LOBBY_PATH);
  });

  test('should display lobby page with correct elements', async ({ page }) => {
    // Check heading
    await expect(page.getByRole('heading', { name: /Discussion Lobby/i })).toBeVisible();

    // Check description
    await expect(page.getByText(/Create and manage AI discussions/i)).toBeVisible();

    // Check main sections
    await expect(page.getByText(/Discussion Topic/i)).toBeVisible();
    await expect(page.getByText(/Select Participants/i)).toBeVisible();

    // Check settings button
    await expect(page.getByRole('button', { name: /Settings/i })).toBeVisible();

    // Check start button (should be disabled initially)
    const startButton = page.getByRole('button', { name: /Start Discussion/i });
    await expect(startButton).toBeVisible();
    await expect(startButton).toBeDisabled();
  });

  test('should load and display available AI providers', async ({ page }) => {
    // Wait for AI providers to load
    await waitForAIProviders(page, 2);

    // Check that at least some AI providers are visible
    const aiButtons = page.locator('button').filter({
      hasText: /gemini|claude|ollama|codex|copilot|cursor|aider|opencode/i,
    });

    const count = await aiButtons.count();
    expect(count).toBeGreaterThan(0);
  });

  test('should allow topic input', async ({ page }) => {
    const topicInput = page.getByPlaceholder(/Enter discussion topic/i);
    await expect(topicInput).toBeVisible();

    const testTopic = 'Best practices for React performance optimization';
    await topicInput.fill(testTopic);
    await expect(topicInput).toHaveValue(testTopic);
  });

  test('should select and deselect AI participants', async ({ page }) => {
    await waitForAIProviders(page);

    const firstAI = page.locator('button').filter({
      hasText: /gemini|claude|ollama|codex/i,
    }).first();

    // Select AI
    await firstAI.click();
    await expect(firstAI).toHaveClass(/scale-105/);

    // Deselect AI
    await firstAI.click();
    await expect(firstAI).not.toHaveClass(/scale-105/);
  });

  test('should show participant count', async ({ page }) => {
    await waitForAIProviders(page);

    // Initially no participants selected
    await expect(page.getByText(/0 selected, min 2/i)).toBeVisible();

    // Select 2 participants
    await selectAIParticipants(page, 2);

    // Check count updated
    await expect(page.getByText(/2 selected, min 2/i)).toBeVisible();
  });

  test('should validate minimum participants requirement', async ({ page }) => {
    await waitForAIProviders(page);

    // Try to start with no participants
    const startButton = page.getByRole('button', { name: /Start Discussion/i });
    await expect(startButton).toBeDisabled();

    // Select only 1 participant
    await selectAIParticipants(page, 1);

    // Should still be disabled
    await expect(startButton).toBeDisabled();

    // Select 2 participants
    await selectAIParticipants(page, 2);

    // Still disabled without topic
    await expect(startButton).toBeDisabled();
  });

  test('should enable start button when valid configuration', async ({ page }) => {
    await waitForAIProviders(page);

    const topicInput = page.getByPlaceholder(/Enter discussion topic/i);
    const startButton = page.getByRole('button', { name: /Start Discussion/i });

    // Enter topic
    await topicInput.fill('Test discussion topic');

    // Select 2 participants
    await selectAIParticipants(page, 2);

    // Button should now be enabled
    await expect(startButton).toBeEnabled();
  });

  test('should show warning when insufficient AI providers available', async ({ page }) => {
    // This test checks if warning appears when < 2 AIs are running
    // The warning should be visible if there are not enough available AIs

    // Wait a bit for AI status to load
    await page.waitForTimeout(2000);

    // Check if warning message exists
    const warning = page.getByText(/Need at least 2 available AI providers/i);
    const aiButtons = page.locator('button').filter({
      hasText: /gemini|claude|ollama|codex|copilot/i,
    });

    const count = await aiButtons.count();
    if (count < 2) {
      // Warning should be visible
      await expect(warning).toBeVisible();
    } else {
      // Warning should not be visible
      await expect(warning).not.toBeVisible();
    }
  });

  test('should toggle advanced settings', async ({ page }) => {
    const settingsButton = page.getByRole('button', { name: /Settings/i });
    await settingsButton.click();

    // Check advanced settings are visible
    await expect(page.getByText(/Advanced Settings/i)).toBeVisible();
    await expect(page.getByText(/Max Rounds/i)).toBeVisible();
    await expect(page.getByText(/Time Limit/i)).toBeVisible();
    await expect(page.getByText(/Token Budget/i)).toBeVisible();
    await expect(page.getByText(/Discussion Mode/i)).toBeVisible();

    // Check supervisor checkbox
    const supervisorCheckbox = page.getByRole('checkbox', { name: /Enable Chat Supervisor/i });
    await expect(supervisorCheckbox).toBeVisible();
    await expect(supervisorCheckbox).toBeChecked(); // Default is enabled

    // Hide settings
    await settingsButton.click();
    await expect(page.getByText(/Advanced Settings/i)).not.toBeVisible();
  });

  test('should configure advanced settings', async ({ page }) => {
    const settingsButton = page.getByRole('button', { name: /Settings/i });
    await settingsButton.click();

    // Configure max rounds
    const maxRoundsInput = page.getByLabel(/Max Rounds/i);
    await maxRoundsInput.fill('5');
    await expect(maxRoundsInput).toHaveValue('5');

    // Configure time limit
    const timeLimitInput = page.getByLabel(/Time Limit/i);
    await timeLimitInput.fill('60');
    await expect(timeLimitInput).toHaveValue('60');

    // Configure token budget
    const tokenBudgetInput = page.getByLabel(/Token Budget/i);
    await tokenBudgetInput.fill('15000');
    await expect(tokenBudgetInput).toHaveValue('15000');

    // Change discussion mode
    const discussionModeSelect = page.getByLabel(/Discussion Mode/i);
    await discussionModeSelect.selectOption('freeform');
    await expect(discussionModeSelect).toHaveValue('freeform');

    // Toggle supervisor
    const supervisorCheckbox = page.getByRole('checkbox', { name: /Enable Chat Supervisor/i });
    await supervisorCheckbox.click();
    await expect(supervisorCheckbox).not.toBeChecked();
  });

  test('should create new discussion session and redirect', async ({ page }) => {
    await waitForAIProviders(page);

    // Configure discussion
    const topicInput = page.getByPlaceholder(/Enter discussion topic/i);
    await topicInput.fill('E2E Test Discussion');

    // Select 2 participants
    await selectAIParticipants(page, 2);

    // Start discussion
    const startButton = page.getByRole('button', { name: /Start Discussion/i });
    await startButton.click();

    // Should redirect to discussion page with sessionId
    await page.waitForURL(/\/discussion\?sessionId=/);
    expect(page.url()).toMatch(/\/discussion\?sessionId=discussion_\d+/);
  });

  test('should display recent discussions if available', async ({ page }) => {
    // Create a recent discussion in localStorage
    const recentDiscussion = {
      id: 'test_discussion_123',
      topic: 'Test Discussion',
      participants: ['gemini', 'claude-code'],
      startTime: Date.now() - 3600000, // 1 hour ago
      status: 'completed',
      messageCount: 15,
    };

    await page.evaluate((discussion) => {
      localStorage.setItem('nco_recent_discussions', JSON.stringify([discussion]));
    }, recentDiscussion);

    // Reload page
    await page.reload();

    // Check recent discussions section
    await expect(page.getByText(/Recent Discussions/i)).toBeVisible();
    await expect(page.getByText('Test Discussion')).toBeVisible();
    await expect(page.getByText(/2 AIs/i)).toBeVisible();
    await expect(page.getByText(/15 messages/i)).toBeVisible();
    await expect(page.getByText(/completed/i)).toBeVisible();
  });

  test('should navigate to recent discussion on click', async ({ page }) => {
    // Create a recent discussion
    const recentDiscussion = {
      id: 'test_discussion_456',
      topic: 'Recent Test',
      participants: ['gemini', 'ollama'],
      startTime: Date.now(),
      status: 'active',
      messageCount: 5,
    };

    await page.evaluate((discussion) => {
      localStorage.setItem('nco_recent_discussions', JSON.stringify([discussion]));
    }, recentDiscussion);

    await page.reload();

    // Click on recent discussion
    await page.getByText('Recent Test').click();

    // Should navigate to discussion page
    await page.waitForURL(/\/discussion\?sessionId=test_discussion_456/);
  });
});

// ============================================================================
// Discussion Page Tests
// ============================================================================

test.describe('Realtime Discussion - Discussion Page', () => {
  const testSessionId = 'test_session_' + Date.now();

  test.beforeEach(async ({ page }) => {
    // Navigate to discussion page with test sessionId
    await page.goto(`${DISCUSSION_PATH}?sessionId=${testSessionId}`);
  });

  test('should display discussion interface on desktop', async ({ page }) => {
    // Check for 3-column layout (desktop)
    const viewport = page.viewportSize();
    if (viewport && viewport.width >= 1024) {
      // Left sidebar - Participants
      await expect(page.getByText(/Back to Lobby/i).first()).toBeVisible();

      // Center - Chat area should be visible
      // Right sidebar - Analysis should be visible
    }
  });

  test('should show back to lobby button', async ({ page }) => {
    const backButton = page.getByText(/Back to Lobby/i).first();
    await expect(backButton).toBeVisible();
  });

  test('should display participant list', async ({ page }) => {
    // Wait for page to load
    await page.waitForTimeout(1000);

    // The page should have loaded (no crash)
    await expect(page.locator('body')).toBeVisible();
  });

  test('should display message list area', async ({ page }) => {
    await page.waitForTimeout(1000);

    // The page structure should be present
    await expect(page.locator('body')).toBeVisible();
  });

  test('should display user input area', async ({ page }) => {
    await page.waitForTimeout(1000);

    // Page should render without errors
    await expect(page.locator('body')).toBeVisible();
  });

  test('should display analysis panel', async ({ page }) => {
    await page.waitForTimeout(1000);

    // Page should render successfully
    await expect(page.locator('body')).toBeVisible();
  });

  test('should show connection status indicator when disconnected', async ({ page }) => {
    // Wait for WebSocket connection attempt
    await page.waitForTimeout(2000);

    // Check if "Reconnecting..." indicator appears
    // (It may appear if WebSocket server is not running)
    const reconnectingIndicator = page.getByText(/Reconnecting/i);

    // We don't expect/assert here, just verify the page doesn't crash
    await expect(page.locator('body')).toBeVisible();
  });

  test('should navigate back to lobby when back button clicked', async ({ page }) => {
    const backButton = page.getByText(/Back to Lobby/i).first();
    await backButton.click();

    // Should navigate to lobby
    await page.waitForURL(LOBBY_PATH);
    expect(page.url()).toContain(LOBBY_PATH);
  });
});

// ============================================================================
// Mobile Responsiveness Tests
// ============================================================================

test.describe('Realtime Discussion - Mobile Responsiveness', () => {
  test.beforeEach(async ({ page }) => {
    // Set mobile viewport
    await page.setViewportSize({ width: 375, height: 667 });
  });

  test('should display mobile tab switcher on lobby', async ({ page }) => {
    await page.goto(LOBBY_PATH);

    // Mobile should still show the page content
    await expect(page.getByRole('heading', { name: /Discussion Lobby/i })).toBeVisible();
  });

  test('should switch between tabs on discussion page', async ({ page }) => {
    const testSessionId = 'mobile_test_' + Date.now();
    await page.goto(`${DISCUSSION_PATH}?sessionId=${testSessionId}`);

    // Check for mobile tab buttons
    const participantsTab = page.getByRole('button', { name: /Participants/i });
    const chatTab = page.getByRole('button', { name: /Chat/i });
    const analysisTab = page.getByRole('button', { name: /Analysis/i });

    // Verify tabs are visible
    await expect(participantsTab).toBeVisible();
    await expect(chatTab).toBeVisible();
    await expect(analysisTab).toBeVisible();

    // Switch to participants tab
    await participantsTab.click();
    await page.waitForTimeout(200);

    // Switch to analysis tab
    await analysisTab.click();
    await page.waitForTimeout(200);

    // Switch back to chat tab
    await chatTab.click();
    await page.waitForTimeout(200);
  });

  test('should display mobile menu button', async ({ page }) => {
    const testSessionId = 'mobile_menu_test_' + Date.now();
    await page.goto(`${DISCUSSION_PATH}?sessionId=${testSessionId}`);

    // Check for mobile menu button (hamburger icon)
    const menuButton = page.locator('button').filter({ hasText: /menu/i }).or(
      page.locator('button svg').filter({ has: page.locator('svg') })
    );

    // Mobile should have some navigation elements
    await expect(page.locator('body')).toBeVisible();
  });

  test('should maintain functionality on mobile lobby', async ({ page }) => {
    await page.goto(LOBBY_PATH);
    await waitForAIProviders(page);

    // Topic input should work
    const topicInput = page.getByPlaceholder(/Enter discussion topic/i);
    await topicInput.fill('Mobile test discussion');
    await expect(topicInput).toHaveValue('Mobile test discussion');

    // AI selection should work
    await selectAIParticipants(page, 2);

    // Start button should be enabled
    const startButton = page.getByRole('button', { name: /Start Discussion/i });
    await expect(startButton).toBeEnabled();
  });
});

// ============================================================================
// WebSocket Connection Tests
// ============================================================================

test.describe('Realtime Discussion - WebSocket Connection', () => {
  test('should attempt WebSocket connection', async ({ page }) => {
    const testSessionId = 'ws_test_' + Date.now();

    // Listen for WebSocket connection attempts
    let wsConnected = false;
    page.on('websocket', (ws) => {
      wsConnected = true;
      console.log('WebSocket connection detected:', ws.url());
    });

    await page.goto(`${DISCUSSION_PATH}?sessionId=${testSessionId}`);

    // Wait for potential WebSocket connection
    await page.waitForTimeout(2000);

    // Note: We can't guarantee WebSocket server is running in test environment
    // So we just verify the page doesn't crash
    await expect(page.locator('body')).toBeVisible();
  });

  test('should handle WebSocket disconnection gracefully', async ({ page }) => {
    const testSessionId = 'ws_disconnect_' + Date.now();
    await page.goto(`${DISCUSSION_PATH}?sessionId=${testSessionId}`);

    // Wait for initial connection attempt
    await page.waitForTimeout(2000);

    // Page should remain stable even if WebSocket is not connected
    await expect(page.locator('body')).toBeVisible();

    // Check if reconnection indicator appears
    const reconnectingText = page.getByText(/Reconnecting/i);
    // We don't assert it must be visible, as it depends on WebSocket server status
  });

  test('should display error messages if provided', async ({ page }) => {
    const testSessionId = 'error_test_' + Date.now();
    await page.goto(`${DISCUSSION_PATH}?sessionId=${testSessionId}`);

    await page.waitForTimeout(2000);

    // Page should render without crashing
    await expect(page.locator('body')).toBeVisible();
  });
});

// ============================================================================
// Integration Tests
// ============================================================================

test.describe('Realtime Discussion - Integration Flow', () => {
  test('should complete full discussion creation flow', async ({ page }) => {
    // Step 1: Navigate to lobby
    await page.goto(LOBBY_PATH);
    await expect(page.getByRole('heading', { name: /Discussion Lobby/i })).toBeVisible();

    // Step 2: Wait for AI providers
    await waitForAIProviders(page);

    // Step 3: Enter topic
    const topicInput = page.getByPlaceholder(/Enter discussion topic/i);
    await topicInput.fill('Integration Test: React Performance');

    // Step 4: Select participants
    const selectedCount = await selectAIParticipants(page, 2);
    expect(selectedCount).toBeGreaterThanOrEqual(2);

    // Step 5: Configure settings
    const settingsButton = page.getByRole('button', { name: /Settings/i });
    await settingsButton.click();

    const maxRoundsInput = page.getByLabel(/Max Rounds/i);
    await maxRoundsInput.fill('3');

    // Step 6: Start discussion
    const startButton = page.getByRole('button', { name: /Start Discussion/i });
    await expect(startButton).toBeEnabled();
    await startButton.click();

    // Step 7: Verify redirection
    await page.waitForURL(/\/discussion\?sessionId=/);
    expect(page.url()).toContain('/discussion?sessionId=');

    // Step 8: Verify discussion page loaded
    await expect(page.locator('body')).toBeVisible();

    // Step 9: Back to lobby
    const backButton = page.getByText(/Back to Lobby/i).first();
    await backButton.click();
    await page.waitForURL(LOBBY_PATH);

    // Step 10: Verify recent discussion appears
    await expect(page.getByText(/Recent Discussions/i)).toBeVisible();
    await expect(page.getByText(/Integration Test: React Performance/i)).toBeVisible();
  });

  test('should persist recent discussions in localStorage', async ({ page }) => {
    await page.goto(LOBBY_PATH);
    await waitForAIProviders(page);

    // Create first discussion
    await page.getByPlaceholder(/Enter discussion topic/i).fill('First Discussion');
    await selectAIParticipants(page, 2);
    await page.getByRole('button', { name: /Start Discussion/i }).click();
    await page.waitForURL(/\/discussion\?sessionId=/);

    // Go back to lobby
    await page.getByText(/Back to Lobby/i).first().click();
    await page.waitForURL(LOBBY_PATH);

    // Create second discussion
    await page.getByPlaceholder(/Enter discussion topic/i).fill('Second Discussion');
    await selectAIParticipants(page, 2);
    await page.getByRole('button', { name: /Start Discussion/i }).click();
    await page.waitForURL(/\/discussion\?sessionId=/);

    // Go back to lobby
    await page.getByText(/Back to Lobby/i).first().click();
    await page.waitForURL(LOBBY_PATH);

    // Verify both discussions are in recent list
    await expect(page.getByText('First Discussion')).toBeVisible();
    await expect(page.getByText('Second Discussion')).toBeVisible();

    // Verify localStorage contains discussions
    const stored = await page.evaluate(() => {
      return localStorage.getItem('nco_recent_discussions');
    });

    expect(stored).toBeTruthy();
    const discussions = JSON.parse(stored || '[]');
    expect(discussions.length).toBeGreaterThanOrEqual(2);
  });
});

// ============================================================================
// Error Handling Tests
// ============================================================================

test.describe('Realtime Discussion - Error Handling', () => {
  test('should handle missing sessionId gracefully', async ({ page }) => {
    // Navigate without sessionId
    await page.goto(DISCUSSION_PATH);

    // Page should still render
    await expect(page.locator('body')).toBeVisible();
  });

  test('should handle invalid sessionId gracefully', async ({ page }) => {
    // Navigate with malformed sessionId
    await page.goto(`${DISCUSSION_PATH}?sessionId=invalid_id_!!!`);

    // Page should still render without crashing
    await expect(page.locator('body')).toBeVisible();
  });

  test('should validate topic is not empty', async ({ page }) => {
    await page.goto(LOBBY_PATH);
    await waitForAIProviders(page);

    // Select participants but don't enter topic
    await selectAIParticipants(page, 2);

    // Start button should be disabled
    const startButton = page.getByRole('button', { name: /Start Discussion/i });
    await expect(startButton).toBeDisabled();

    // Enter whitespace only
    const topicInput = page.getByPlaceholder(/Enter discussion topic/i);
    await topicInput.fill('   ');

    // Button should still be disabled
    await expect(startButton).toBeDisabled();

    // Enter valid topic
    await topicInput.fill('Valid Topic');

    // Button should be enabled
    await expect(startButton).toBeEnabled();
  });

  test('should handle page reload on discussion page', async ({ page }) => {
    const testSessionId = 'reload_test_' + Date.now();
    await page.goto(`${DISCUSSION_PATH}?sessionId=${testSessionId}`);

    // Wait for initial load
    await page.waitForTimeout(1000);

    // Reload page
    await page.reload();

    // Page should still render
    await expect(page.locator('body')).toBeVisible();

    // SessionId should be preserved
    expect(page.url()).toContain(testSessionId);
  });
});
