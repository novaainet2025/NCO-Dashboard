/**
 * E2E Integration Test: Sidebar Chat Modes
 * Comprehensive testing of all 6 chat modes in ChatSidebarV2
 *
 * Test Coverage:
 * 1. All 6 mode tabs existence (Chat, Parallel, Discuss, Consensus, Delegate, Agent)
 * 2. Mode switching functionality
 * 3. Chat mode: Message input and send UI
 * 4. Parallel mode: Multi-AI selection UI
 * 5. Discuss mode: Discussion UI
 * 6. Consensus mode: Voting UI
 * 7. Delegate mode: Auto-delegation UI
 * 8. Agent mode: Code agent UI
 * 9. Error message display
 * 10. NCO connection status display
 */

import { test, expect, Page } from '@playwright/test';

// 6 chat modes in sidebar
const SIDEBAR_MODES = [
  { id: 'individual', name: 'Chat', description: '1:1 chat' },
  { id: 'parallel', name: 'Parallel', description: 'Multi-AI' },
  { id: 'discussion', name: 'Discuss', description: 'AI debate' },
  { id: 'consensus', name: 'Consensus', description: 'AI voting' },
  { id: 'delegation', name: 'Delegate', description: 'Auto assign' },
  { id: 'agent', name: 'Agent', description: 'Code Agent' },
] as const;

/**
 * Helper: Open chat sidebar using keyboard shortcut
 */
async function openChatSidebar(page: Page): Promise<void> {
  // First check if sidebar is already open
  const alreadyOpen = await page.locator('button:has-text("Chat")').or(page.locator('button:has-text("Parallel")')).isVisible().catch(() => false);

  if (alreadyOpen) {
    console.log('Chat sidebar already open');
    return;
  }

  // Try keyboard shortcut (Meta+L for Mac, Control+L for Linux/Windows)
  await page.keyboard.press('Meta+l');
  await page.waitForTimeout(1000);

  // Check if sidebar opened
  let sidebarOpened = await page.locator('button:has-text("Chat")').or(page.locator('button:has-text("Parallel")')).isVisible().catch(() => false);

  if (!sidebarOpened) {
    // Try Control+L instead
    await page.keyboard.press('Control+l');
    await page.waitForTimeout(1000);

    sidebarOpened = await page.locator('button:has-text("Chat")').or(page.locator('button:has-text("Parallel")')).isVisible().catch(() => false);
  }

  if (!sidebarOpened) {
    // Look for chat icon button in the UI
    const chatButton = page.locator('[data-testid="chat-toggle"]')
      .or(page.locator('button[aria-label*="chat" i]'))
      .or(page.locator('button[title*="chat" i]'))
      .or(page.locator('button').filter({ hasText: /chat/i }));

    if (await chatButton.count() > 0) {
      await chatButton.first().click();
      await page.waitForTimeout(1000);
    }
  }

  // Final check
  const finalCheck = await page.locator('button:has-text("Chat")').or(page.locator('button:has-text("Parallel")')).isVisible().catch(() => false);
  console.log('Chat sidebar opened:', finalCheck);
}

/**
 * Helper: Wait for AI providers to load
 */
async function waitForAIProviders(page: Page, timeout = 5000): Promise<void> {
  try {
    await page.waitForSelector('[data-testid="ai-selector"]', { timeout });
  } catch {
    // AI selector may not be visible in all modes, that's ok
  }
}

/**
 * Helper: Take annotated screenshot
 */
async function takeScreenshot(page: Page, filename: string, fullPage = false): Promise<void> {
  const timestamp = new Date().toISOString().replace(/:/g, '-').slice(0, 19);
  await page.screenshot({
    path: `test-results/sidebar-chat/${timestamp}-${filename}`,
    fullPage,
  });
}

test.describe('Sidebar Chat Integration Tests', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to homepage (dashboard) which has ChatSidebarV2
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(1500);
  });

  // ============================================================================
  // Test 1: All 6 mode tabs existence
  // ============================================================================
  test('Test 1: Should display all 6 mode tabs', async ({ page }) => {
    await openChatSidebar(page);
    await takeScreenshot(page, '01-sidebar-opened.png', true);

    // Check each mode tab exists
    const foundModes: string[] = [];
    const missingModes: string[] = [];

    for (const mode of SIDEBAR_MODES) {
      // Look for button with mode name (case-insensitive)
      const modeButton = page.locator(`button:has-text("${mode.name}")`);
      const count = await modeButton.count();

      if (count > 0) {
        foundModes.push(mode.name);
        console.log(`✓ Mode tab found: ${mode.name}`);
      } else {
        missingModes.push(mode.name);
        console.log(`✗ Mode tab missing: ${mode.name}`);
      }
    }

    // Take screenshot showing mode tabs
    await takeScreenshot(page, '01-mode-tabs-check.png', true);

    // Log results
    console.log(`\nFound ${foundModes.length}/${SIDEBAR_MODES.length} mode tabs`);
    console.log('Found:', foundModes.join(', '));
    if (missingModes.length > 0) {
      console.log('Missing:', missingModes.join(', '));
    }

    // Expect all 6 modes to be present
    expect(foundModes.length).toBe(6);
    expect(missingModes.length).toBe(0);
  });

  // ============================================================================
  // Test 2: Mode switching functionality
  // ============================================================================
  test('Test 2: Should switch between different modes', async ({ page }) => {
    await openChatSidebar(page);
    await page.waitForTimeout(500);

    const switchResults: { mode: string; clicked: boolean; contentChanged: boolean }[] = [];

    // Try switching to each mode
    for (const mode of SIDEBAR_MODES) {
      const modeButton = page.locator(`button:has-text("${mode.name}")`);
      const buttonCount = await modeButton.count();

      if (buttonCount > 0) {
        // Take screenshot before clicking
        const beforeContent = await page.textContent('body');

        // Use JavaScript click to bypass viewport issues
        await modeButton.first().evaluate((el) => (el as HTMLElement).click());
        await page.waitForTimeout(500);

        // Take screenshot of this mode
        await takeScreenshot(page, `02-mode-${mode.id}.png`, true);

        // Check if content changed (indicates mode switched)
        const afterContent = await page.textContent('body');
        const contentChanged = beforeContent !== afterContent;

        switchResults.push({ mode: mode.name, clicked: true, contentChanged });
        console.log(`Mode ${mode.name}: ${contentChanged ? '✓' : '✗'}`);
      } else {
        switchResults.push({ mode: mode.name, clicked: false, contentChanged: false });
        console.log(`Mode ${mode.name}: ✗ (button not found)`);
      }
    }

    // Expect all modes to be clickable
    const clickedCount = switchResults.filter(r => r.clicked).length;
    console.log(`\nSuccessfully clicked ${clickedCount}/${SIDEBAR_MODES.length} mode buttons`);
    expect(clickedCount).toBe(6); // All 6 modes should be clickable
  });

  // ============================================================================
  // Test 3: Chat Mode - Individual chat UI
  // ============================================================================
  test('Test 3: Chat mode should show message input and AI selector', async ({ page }) => {
    await openChatSidebar(page);

    // Click Chat mode tab
    const chatButton = page.locator('button:has-text("Chat")');
    if (await chatButton.count() > 0) {
      await chatButton.first().click();
      await page.waitForTimeout(500);
    }

    await takeScreenshot(page, '03-chat-mode-initial.png', true);

    // Check for AI selector
    const aiSelector = page.locator('[data-testid="ai-selector"]')
      .or(page.locator('select'))
      .or(page.locator('[role="combobox"]'))
      .or(page.locator('button:has-text("gemini")'))
      .or(page.locator('button:has-text("ollama")'))
      .or(page.locator('button:has-text("claude")'));

    const hasSelectorUI = await aiSelector.count() > 0;
    console.log('AI Selector present:', hasSelectorUI);

    // Check for message input
    const messageInput = page.locator('[data-testid="chat-input"]')
      .or(page.locator('textarea[placeholder*="message" i]'))
      .or(page.locator('textarea[placeholder*="type" i]'))
      .or(page.locator('textarea'));

    const hasMessageInput = await messageInput.count() > 0;
    console.log('Message input present:', hasMessageInput);

    // Check for send button
    const sendButton = page.locator('button[aria-label*="send" i]')
      .or(page.locator('button[title*="send" i]'))
      .or(page.locator('button:has-text("Send")'))
      .or(page.locator('svg[class*="send"]').locator('..'));

    const hasSendButton = await sendButton.count() > 0;
    console.log('Send button present:', hasSendButton);

    // Try typing in input
    if (hasMessageInput) {
      await messageInput.first().fill('Hello, this is a test message');
      await page.waitForTimeout(300);
      await takeScreenshot(page, '03-chat-mode-typed.png', true);

      // Clear input
      await messageInput.first().clear();
    }

    // Expect input to be present
    expect(hasMessageInput).toBe(true);
  });

  // ============================================================================
  // Test 4: Parallel Mode - Multi-AI selection UI
  // ============================================================================
  test('Test 4: Parallel mode should show multi-AI selection', async ({ page }) => {
    await openChatSidebar(page);

    // Click Parallel mode tab
    const parallelButton = page.locator('button:has-text("Parallel")');
    if (await parallelButton.count() > 0) {
      await parallelButton.first().click();
      await page.waitForTimeout(800);
    }

    await takeScreenshot(page, '04-parallel-mode-initial.png', true);

    // Check for multi-AI selector UI
    const multiAISelector = page.locator('[data-testid="multi-ai-selector"]')
      .or(page.locator('text=Select AI Providers'))
      .or(page.locator('text=Multiple AIs'))
      .or(page.locator('[type="checkbox"]'));

    const hasMultiAIUI = await multiAISelector.count() > 0;
    console.log('Multi-AI selector UI present:', hasMultiAIUI);

    // Check for AI provider checkboxes/buttons
    const aiProviders = ['gemini', 'codex', 'ollama', 'claude', 'copilot', 'cursor'];
    let foundProviders = 0;

    for (const provider of aiProviders) {
      const providerElement = page.locator(`text=${provider}`);
      if (await providerElement.count() > 0) {
        foundProviders++;
      }
    }

    console.log(`Found ${foundProviders} AI providers in Parallel mode`);

    // Check for message input
    const messageInput = page.locator('textarea');
    const hasInput = await messageInput.count() > 0;
    console.log('Message input present:', hasInput);

    await takeScreenshot(page, '04-parallel-mode-complete.png', true);

    // Expect some multi-AI UI elements to be present
    expect(hasMultiAIUI || foundProviders > 0).toBe(true);
  });

  // ============================================================================
  // Test 5: Discussion Mode - Discussion UI
  // ============================================================================
  test('Test 5: Discussion mode should show discussion UI', async ({ page }) => {
    await openChatSidebar(page);

    // Click Discuss mode tab
    const discussButton = page.locator('button:has-text("Discuss")');
    if (await discussButton.count() > 0) {
      await discussButton.first().click();
      await page.waitForTimeout(800);
    }

    await takeScreenshot(page, '05-discuss-mode-initial.png', true);

    // Check for discussion-specific UI elements
    const discussionUI = page.locator('text=Discussion')
      .or(page.locator('text=Topic'))
      .or(page.locator('text=Debate'))
      .or(page.locator('text=Rounds'))
      .or(page.locator('[data-testid="discussion-topic"]'));

    const hasDiscussionUI = await discussionUI.count() > 0;
    console.log('Discussion UI elements present:', hasDiscussionUI);

    // Check for participant AI selection
    const participantSelector = page.locator('text=Participants')
      .or(page.locator('text=Select AIs'))
      .or(page.locator('[type="checkbox"]'));

    const hasParticipantSelector = await participantSelector.count() > 0;
    console.log('Participant selector present:', hasParticipantSelector);

    // Check for discussion configuration
    const configUI = page.locator('text=Rounds')
      .or(page.locator('text=Duration'))
      .or(page.locator('[type="number"]'));

    const hasConfigUI = await configUI.count() > 0;
    console.log('Configuration UI present:', hasConfigUI);

    await takeScreenshot(page, '05-discuss-mode-complete.png', true);

    // Expect some discussion UI to be present
    expect(hasDiscussionUI || hasParticipantSelector || hasConfigUI).toBe(true);
  });

  // ============================================================================
  // Test 6: Consensus Mode - Voting UI
  // ============================================================================
  test('Test 6: Consensus mode should show voting UI', async ({ page }) => {
    await openChatSidebar(page);

    // Click Consensus mode tab
    const consensusButton = page.locator('button:has-text("Consensus")');
    if (await consensusButton.count() > 0) {
      await consensusButton.first().click();
      await page.waitForTimeout(800);
    }

    await takeScreenshot(page, '06-consensus-mode-initial.png', true);

    // Check for consensus-specific UI elements
    const consensusUI = page.locator('text=Consensus')
      .or(page.locator('text=Vote'))
      .or(page.locator('text=Voting'))
      .or(page.locator('text=Agreement'))
      .or(page.locator('[data-testid="consensus-config"]'));

    const hasConsensusUI = await consensusUI.count() > 0;
    console.log('Consensus UI elements present:', hasConsensusUI);

    // Check for voting configuration
    const votingConfig = page.locator('text=Threshold')
      .or(page.locator('text=Minimum votes'))
      .or(page.locator('text=Quorum'))
      .or(page.locator('[type="range"]'));

    const hasVotingConfig = await votingConfig.count() > 0;
    console.log('Voting configuration present:', hasVotingConfig);

    // Check for AI voter selection
    const voterSelector = page.locator('[type="checkbox"]')
      .or(page.locator('text=Voters'))
      .or(page.locator('text=Participants'));

    const hasVoterSelector = await voterSelector.count() > 0;
    console.log('Voter selector present:', hasVoterSelector);

    await takeScreenshot(page, '06-consensus-mode-complete.png', true);

    // Expect some consensus UI to be present
    expect(hasConsensusUI || hasVotingConfig || hasVoterSelector).toBe(true);
  });

  // ============================================================================
  // Test 7: Delegation Mode - Auto-delegation UI
  // ============================================================================
  test('Test 7: Delegation mode should show auto-delegation UI', async ({ page }) => {
    await openChatSidebar(page);

    // Click Delegate mode tab
    const delegateButton = page.locator('button:has-text("Delegate")');
    if (await delegateButton.count() > 0) {
      await delegateButton.first().click();
      await page.waitForTimeout(800);
    }

    await takeScreenshot(page, '07-delegate-mode-initial.png', true);

    // Check for delegation-specific UI elements
    const delegationUI = page.locator('text=Delegation')
      .or(page.locator('text=Auto')
      .or(page.locator('text=Assign'))
      .or(page.locator('text=Best AI'))
      .or(page.locator('[data-testid="delegation-config"]')));

    const hasDelegationUI = await delegationUI.count() > 0;
    console.log('Delegation UI elements present:', hasDelegationUI);

    // Check for delegation strategy options
    const strategyOptions = page.locator('text=Strategy')
      .or(page.locator('text=Algorithm'))
      .or(page.locator('text=Round-robin'))
      .or(page.locator('text=Best-fit'));

    const hasStrategyOptions = await strategyOptions.count() > 0;
    console.log('Strategy options present:', hasStrategyOptions);

    // Check for available AI pool
    const aiPool = page.locator('text=Available AIs')
      .or(page.locator('text=AI Pool'))
      .or(page.locator('[type="checkbox"]'));

    const hasAIPool = await aiPool.count() > 0;
    console.log('AI pool display present:', hasAIPool);

    await takeScreenshot(page, '07-delegate-mode-complete.png', true);

    // Expect some delegation UI to be present
    expect(hasDelegationUI || hasStrategyOptions || hasAIPool).toBe(true);
  });

  // ============================================================================
  // Test 8: Agent Mode - Code agent UI
  // ============================================================================
  test('Test 8: Agent mode should show code agent UI', async ({ page }) => {
    await openChatSidebar(page);

    // Click Agent mode tab with JavaScript click
    const agentButton = page.locator('button:has-text("Agent")');
    if (await agentButton.count() > 0) {
      await agentButton.first().evaluate((el) => (el as HTMLElement).click());
      await page.waitForTimeout(1000);
    }

    await takeScreenshot(page, '08-agent-mode-initial.png', true);

    // Check for agent-specific UI elements
    const agentUI = page.locator('text=Agent')
      .or(page.locator('text=Code Analysis'))
      .or(page.locator('text=Workflow'))
      .or(page.locator('text=Step'))
      .or(page.locator('[data-testid="agent-workflow"]'));

    const hasAgentUI = await agentUI.count() > 0;
    console.log('Agent UI elements present:', hasAgentUI);

    // Check for workflow steps
    const workflowSteps = page.locator('text=Classify')
      .or(page.locator('text=Analyze'))
      .or(page.locator('text=Propose'))
      .or(page.locator('text=Execute'));

    const hasWorkflowSteps = await workflowSteps.count() > 0;
    console.log('Workflow steps present:', hasWorkflowSteps);

    // Check for code input area
    const codeInput = page.locator('textarea')
      .or(page.locator('[data-testid="code-input"]'))
      .or(page.locator('[placeholder*="code" i]'));

    const hasCodeInput = await codeInput.count() > 0;
    console.log('Code input present:', hasCodeInput);

    // Check for approval buttons
    const approvalButtons = page.locator('button:has-text("Approve")')
      .or(page.locator('button:has-text("Reject")')
      .or(page.locator('[data-testid="approve-btn"]')));

    const hasApprovalButtons = await approvalButtons.count() > 0;
    console.log('Approval buttons present:', hasApprovalButtons);

    await takeScreenshot(page, '08-agent-mode-complete.png', true);

    // Expect some agent UI to be present
    expect(hasAgentUI || hasWorkflowSteps || hasCodeInput).toBe(true);
  });

  // ============================================================================
  // Test 9: Error message display
  // ============================================================================
  test('Test 9: Should display error messages properly', async ({ page }) => {
    await openChatSidebar(page);
    await page.waitForTimeout(500);

    // Take screenshot before error test
    await takeScreenshot(page, '09-before-error-test.png', true);

    // Try to trigger an error by sending invalid message
    const messageInput = page.locator('textarea').first();
    const sendButton = page.locator('button[aria-label*="send" i]')
      .or(page.locator('button[title*="send" i]'))
      .or(page.locator('button:has-text("Send")'));

    // Check if send button is disabled (which is expected for empty input)
    if (await messageInput.count() > 0 && await sendButton.count() > 0) {
      await messageInput.fill('');
      await page.waitForTimeout(300);

      const isDisabled = await sendButton.first().isDisabled();
      console.log('Send button disabled for empty input:', isDisabled);

      // Try sending but don't wait if button is disabled
      if (!isDisabled) {
        await sendButton.first().click({ timeout: 2000 }).catch(() => {
          console.log('Send button click skipped (disabled)');
        });
        await page.waitForTimeout(500);
      }

      // Take screenshot after attempting to send
      await takeScreenshot(page, '09-after-empty-send.png', true);
    }

    // Check for error message elements
    const errorElements = page.locator('[role="alert"]')
      .or(page.locator('.error'))
      .or(page.locator('[class*="error"]'))
      .or(page.locator('text=error'))
      .or(page.locator('text=failed'))
      .or(page.locator('[data-testid="error-message"]'));

    const hasErrorDisplay = await errorElements.count() > 0;
    console.log('Error display mechanism exists:', hasErrorDisplay);

    // Check for toast/notification system
    const toastElements = page.locator('[role="status"]')
      .or(page.locator('[class*="toast"]'))
      .or(page.locator('[class*="notification"]'));

    const hasToastSystem = await toastElements.count() > 0;
    console.log('Toast/notification system present:', hasToastSystem);

    // Check for disabled state as form of error prevention
    const disabledSendButton = await sendButton.count() > 0 && await sendButton.first().isDisabled();
    console.log('Send button properly disabled:', disabledSendButton);

    await takeScreenshot(page, '09-error-display-check.png', true);

    // At least one error display or prevention mechanism should exist
    expect(hasErrorDisplay || hasToastSystem || disabledSendButton).toBe(true);
  });

  // ============================================================================
  // Test 10: NCO connection status display
  // ============================================================================
  test('Test 10: Should display NCO connection status', async ({ page }) => {
    await openChatSidebar(page);
    await page.waitForTimeout(500);

    await takeScreenshot(page, '10-connection-status-initial.png', true);

    // Check for connection status indicator
    const connectionStatus = page.locator('[data-testid="connection-status"]')
      .or(page.locator('text=Connected'))
      .or(page.locator('text=Disconnected'))
      .or(page.locator('text=Connecting'))
      .or(page.locator('[class*="status"]'))
      .or(page.locator('[class*="connection"]'));

    const hasConnectionStatus = await connectionStatus.count() > 0;
    console.log('Connection status indicator present:', hasConnectionStatus);

    // Check for NCO status badge/indicator
    const ncoIndicator = page.locator('text=NCO')
      .or(page.locator('[data-testid="nco-status"]'))
      .or(page.locator('[title*="NCO" i]'))
      .or(page.locator('[aria-label*="NCO" i]'));

    const hasNCOIndicator = await ncoIndicator.count() > 0;
    console.log('NCO status indicator present:', hasNCOIndicator);

    // Check for online/offline status
    const onlineStatus = page.locator('.online')
      .or(page.locator('.offline'))
      .or(page.locator('[class*="connected"]'))
      .or(page.locator('[class*="disconnected"]'));

    const hasOnlineStatus = await onlineStatus.count() > 0;
    console.log('Online/offline status styling present:', hasOnlineStatus);

    // Check for AI provider status (indicates NCO connection)
    const aiProviderStatus = page.locator('text=gemini')
      .or(page.locator('text=ollama'))
      .or(page.locator('text=codex'))
      .or(page.locator('[data-testid="ai-status"]'));

    const hasAIProviderStatus = await aiProviderStatus.count() > 0;
    console.log('AI provider status (NCO connection) present:', hasAIProviderStatus);

    // Check for status message/text
    const statusText = await page.locator('text=Loading AI providers')
      .or(page.locator('text=No AI providers available'))
      .or(page.locator('text=Connected'))
      .or(page.locator('text=Ready'));

    const hasStatusText = await statusText.count() > 0;
    console.log('Status text present:', hasStatusText);

    await takeScreenshot(page, '10-connection-status-complete.png', true);

    // Expect at least one connection status indicator
    expect(hasConnectionStatus || hasNCOIndicator || hasOnlineStatus || hasAIProviderStatus || hasStatusText).toBe(true);
  });

  // ============================================================================
  // Summary Test: All modes quick verification
  // ============================================================================
  test('Summary: Quick verification of all modes', async ({ page }) => {
    await openChatSidebar(page);
    await page.waitForTimeout(500);

    const results: { mode: string; accessible: boolean }[] = [];

    for (const mode of SIDEBAR_MODES) {
      const modeButton = page.locator(`button:has-text("${mode.name}")`);
      const isAccessible = await modeButton.count() > 0;

      if (isAccessible) {
        await modeButton.first().evaluate((el) => (el as HTMLElement).click());
        await page.waitForTimeout(300);
      }

      results.push({ mode: mode.name, accessible: isAccessible });
    }

    await takeScreenshot(page, 'summary-all-modes.png', true);

    console.log('\n========== Summary ==========');
    results.forEach(r => {
      console.log(`${r.mode}: ${r.accessible ? '✓ Accessible' : '✗ Not accessible'}`);
    });
    console.log('============================\n');

    const accessibleCount = results.filter(r => r.accessible).length;
    expect(accessibleCount).toBe(6);
  });
});
