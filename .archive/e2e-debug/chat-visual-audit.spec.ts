/**
 * Visual Audit Test for NCO Chat System
 *
 * Takes detailed screenshots of all chat features for visual inspection.
 * Identifies UI/UX issues and improvements.
 */

import { test, expect, Page } from '@playwright/test';

const SCREENSHOT_DIR = 'test-results/visual-audit';

// Helper to open chat sidebar
async function openChatSidebar(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1000);

  // Try keyboard shortcut
  await page.keyboard.press('Meta+l');
  await page.waitForTimeout(1000);

  // Fallback to Ctrl+L
  await page.keyboard.press('Control+l');
  await page.waitForTimeout(1000);
}

// Helper to find and interact with chat input
async function findChatInput(page: Page) {
  const selectors = [
    'textarea[placeholder*="message" i]',
    'textarea',
    'input[placeholder*="message" i]',
  ];

  for (const selector of selectors) {
    const element = page.locator(selector).first();
    if (await element.isVisible().catch(() => false)) {
      return element;
    }
  }
  return page.locator('textarea').first();
}

// =============================================================================
// Visual Audit Tests
// =============================================================================

test.describe('Chat Visual Audit', () => {
  test('1. Dashboard Initial State', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Screenshot dashboard before chat opens
    await page.screenshot({
      path: `${SCREENSHOT_DIR}/01-dashboard-initial.png`,
      fullPage: true,
    });

    console.log('✅ Dashboard initial state captured');
  });

  test('2. Chat Sidebar - Opening Animation', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    // Open chat
    await page.keyboard.press('Meta+l');
    await page.waitForTimeout(500);

    // Screenshot during/after animation
    await page.screenshot({
      path: `${SCREENSHOT_DIR}/02-chat-sidebar-open.png`,
      fullPage: true,
    });

    console.log('✅ Chat sidebar opening captured');
  });

  test('3. Chat Modes - All 6 Modes', async ({ page }) => {
    await page.goto('/');
    await openChatSidebar(page);

    const modes = [
      { name: 'Chat', selector: 'button:has-text("Chat")' },
      { name: 'Parallel', selector: 'button:has-text("Parallel")' },
      { name: 'Discuss', selector: 'button:has-text("Discuss")' },
      { name: 'Consensus', selector: 'button:has-text("Consensus")' },
      { name: 'Delegate', selector: 'button:has-text("Delegate")' },
      { name: 'Agent', selector: 'button:has-text("Agent")' },
    ];

    for (let i = 0; i < modes.length; i++) {
      const mode = modes[i];
      const modeButton = page.locator(mode.selector).first();

      if (await modeButton.isVisible().catch(() => false)) {
        await modeButton.click();
        await page.waitForTimeout(800);

        await page.screenshot({
          path: `${SCREENSHOT_DIR}/03-mode-${i + 1}-${mode.name.toLowerCase()}.png`,
          fullPage: true,
        });

        console.log(`✅ Mode ${mode.name} captured`);
      }
    }
  });

  test('4. AI Provider Selection', async ({ page }) => {
    await page.goto('/');
    await openChatSidebar(page);

    // Screenshot AI selector area
    await page.screenshot({
      path: `${SCREENSHOT_DIR}/04-ai-selector-overview.png`,
      fullPage: true,
    });

    // Try to click on different AI providers
    const providers = ['Gemini', 'Claude', 'Codex', 'Ollama', 'Copilot', 'Cursor'];

    for (let i = 0; i < providers.length; i++) {
      const provider = providers[i];
      const providerButton = page.locator(`button:has-text("${provider}")`).first();

      if (await providerButton.isVisible().catch(() => false)) {
        await providerButton.click();
        await page.waitForTimeout(500);

        await page.screenshot({
          path: `${SCREENSHOT_DIR}/04-ai-${i + 1}-${provider.toLowerCase()}-selected.png`,
          fullPage: true,
        });

        console.log(`✅ AI ${provider} selection captured`);
      }
    }
  });

  test('5. Rate Limit Status Display', async ({ page }) => {
    await page.goto('/');
    await openChatSidebar(page);

    // Look for rate limit indicators and capture
    await page.screenshot({
      path: `${SCREENSHOT_DIR}/05-rate-limit-status.png`,
      fullPage: true,
    });

    // Capture just the AI selector area if possible
    const aiSelectorArea = page.locator('.p-3.border-b, [class*="ai-selector"]').first();
    if (await aiSelectorArea.isVisible().catch(() => false)) {
      await aiSelectorArea.screenshot({
        path: `${SCREENSHOT_DIR}/05-rate-limit-detail.png`,
      });
    }

    console.log('✅ Rate limit status captured');
  });

  test('6. Message Input Area', async ({ page }) => {
    await page.goto('/');
    await openChatSidebar(page);

    const chatInput = await findChatInput(page);

    if (await chatInput.isVisible().catch(() => false)) {
      // Empty input state
      await page.screenshot({
        path: `${SCREENSHOT_DIR}/06-input-empty.png`,
        fullPage: true,
      });

      // Input with text
      await chatInput.fill('Hello, this is a test message for visual inspection');
      await page.waitForTimeout(300);

      await page.screenshot({
        path: `${SCREENSHOT_DIR}/06-input-with-text.png`,
        fullPage: true,
      });

      // Multiline input
      await chatInput.fill('Line 1: First line of text\nLine 2: Second line\nLine 3: Third line');
      await page.waitForTimeout(300);

      await page.screenshot({
        path: `${SCREENSHOT_DIR}/06-input-multiline.png`,
        fullPage: true,
      });

      console.log('✅ Input area states captured');
    }
  });

  test('7. Send Message and Loading State', async ({ page }) => {
    await page.goto('/');
    await openChatSidebar(page);

    const chatInput = await findChatInput(page);

    if (await chatInput.isVisible().catch(() => false)) {
      await chatInput.fill('What is 2 + 2?');
      await page.keyboard.press('Enter');

      // Capture loading state immediately
      await page.waitForTimeout(200);
      await page.screenshot({
        path: `${SCREENSHOT_DIR}/07-message-loading.png`,
        fullPage: true,
      });

      // Wait for response
      await page.waitForTimeout(5000);

      await page.screenshot({
        path: `${SCREENSHOT_DIR}/07-message-response.png`,
        fullPage: true,
      });

      console.log('✅ Message sending and response captured');
    }
  });

  test('8. Message Bubble Styling', async ({ page }) => {
    await page.goto('/');
    await openChatSidebar(page);

    const chatInput = await findChatInput(page);

    if (await chatInput.isVisible().catch(() => false)) {
      // Send a message to see bubbles
      await chatInput.fill('Show me a code example');
      await page.keyboard.press('Enter');

      await page.waitForTimeout(8000);

      // Capture message bubbles
      await page.screenshot({
        path: `${SCREENSHOT_DIR}/08-message-bubbles.png`,
        fullPage: true,
      });

      // Try to capture just the messages area
      const messagesArea = page.locator('.overflow-y-auto, [class*="messages"]').first();
      if (await messagesArea.isVisible().catch(() => false)) {
        await messagesArea.screenshot({
          path: `${SCREENSHOT_DIR}/08-messages-detail.png`,
        });
      }

      console.log('✅ Message bubbles captured');
    }
  });

  test('9. Code Block Display', async ({ page }) => {
    await page.goto('/');
    await openChatSidebar(page);

    const chatInput = await findChatInput(page);

    if (await chatInput.isVisible().catch(() => false)) {
      await chatInput.fill('Write a hello world function in JavaScript with comments');
      await page.keyboard.press('Enter');

      // Wait longer for code response
      await page.waitForTimeout(15000);

      await page.screenshot({
        path: `${SCREENSHOT_DIR}/09-code-block.png`,
        fullPage: true,
      });

      // Capture code block specifically
      const codeBlock = page.locator('pre, code').first();
      if (await codeBlock.isVisible().catch(() => false)) {
        await codeBlock.screenshot({
          path: `${SCREENSHOT_DIR}/09-code-block-detail.png`,
        });
      }

      console.log('✅ Code block display captured');
    }
  });

  test('10. Parallel Mode - Multiple AI Responses', async ({ page }) => {
    await page.goto('/');
    await openChatSidebar(page);

    // Switch to Parallel mode
    const parallelMode = page.locator('button:has-text("Parallel")').first();
    if (await parallelMode.isVisible().catch(() => false)) {
      await parallelMode.click();
      await page.waitForTimeout(500);

      await page.screenshot({
        path: `${SCREENSHOT_DIR}/10-parallel-mode-initial.png`,
        fullPage: true,
      });

      // Select multiple AIs
      const geminiBtn = page.locator('button:has-text("Gemini")').first();
      const claudeBtn = page.locator('button:has-text("Claude")').first();

      if (await geminiBtn.isVisible().catch(() => false)) {
        await geminiBtn.click();
        await page.waitForTimeout(200);
      }
      if (await claudeBtn.isVisible().catch(() => false)) {
        await claudeBtn.click();
        await page.waitForTimeout(200);
      }

      await page.screenshot({
        path: `${SCREENSHOT_DIR}/10-parallel-mode-ai-selected.png`,
        fullPage: true,
      });

      // Send message
      const chatInput = await findChatInput(page);
      if (await chatInput.isVisible().catch(() => false)) {
        await chatInput.fill('What is your favorite programming language?');
        await page.keyboard.press('Enter');

        await page.waitForTimeout(10000);

        await page.screenshot({
          path: `${SCREENSHOT_DIR}/10-parallel-mode-responses.png`,
          fullPage: true,
        });
      }

      console.log('✅ Parallel mode captured');
    }
  });

  test('11. Agent Mode UI', async ({ page }) => {
    await page.goto('/');
    await openChatSidebar(page);

    // Switch to Agent mode
    const agentMode = page.locator('button:has-text("Agent")').first();
    if (await agentMode.isVisible().catch(() => false)) {
      await agentMode.click();
      await page.waitForTimeout(800);

      await page.screenshot({
        path: `${SCREENSHOT_DIR}/11-agent-mode.png`,
        fullPage: true,
      });

      console.log('✅ Agent mode captured');
    }
  });

  test('12. Session/History Panel', async ({ page }) => {
    await page.goto('/');
    await openChatSidebar(page);

    // Look for history/session button
    const historyBtn = page.locator('svg.lucide-history, svg.lucide-bookmark').first();
    if (await historyBtn.isVisible().catch(() => false)) {
      await historyBtn.click();
      await page.waitForTimeout(500);

      await page.screenshot({
        path: `${SCREENSHOT_DIR}/12-session-panel.png`,
        fullPage: true,
      });
    } else {
      // Just capture current state
      await page.screenshot({
        path: `${SCREENSHOT_DIR}/12-session-area.png`,
        fullPage: true,
      });
    }

    console.log('✅ Session panel captured');
  });

  test('13. Mobile/Responsive View', async ({ page }) => {
    await page.goto('/');

    // Set mobile viewport
    await page.setViewportSize({ width: 375, height: 812 });
    await page.waitForTimeout(500);

    await page.screenshot({
      path: `${SCREENSHOT_DIR}/13-mobile-dashboard.png`,
      fullPage: true,
    });

    // Open chat on mobile
    await page.keyboard.press('Meta+l');
    await page.waitForTimeout(1000);

    await page.screenshot({
      path: `${SCREENSHOT_DIR}/13-mobile-chat.png`,
      fullPage: true,
    });

    // Tablet view
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.waitForTimeout(500);

    await page.screenshot({
      path: `${SCREENSHOT_DIR}/13-tablet-chat.png`,
      fullPage: true,
    });

    console.log('✅ Responsive views captured');
  });

  test('14. Error States', async ({ page }) => {
    await page.goto('/');
    await openChatSidebar(page);

    // Try to trigger error state by mocking API failure
    await page.route('**/api/chat/**', (route) => route.abort());

    const chatInput = await findChatInput(page);
    if (await chatInput.isVisible().catch(() => false)) {
      await chatInput.fill('Test error state');
      await page.keyboard.press('Enter');

      await page.waitForTimeout(3000);

      await page.screenshot({
        path: `${SCREENSHOT_DIR}/14-error-state.png`,
        fullPage: true,
      });
    }

    console.log('✅ Error state captured');
  });

  test('15. Dark/Light Theme (if applicable)', async ({ page }) => {
    await page.goto('/');
    await openChatSidebar(page);

    // Look for theme toggle
    const themeToggle = page
      .locator('button[aria-label*="theme" i], svg.lucide-sun, svg.lucide-moon')
      .first();

    // Current theme
    await page.screenshot({
      path: `${SCREENSHOT_DIR}/15-theme-current.png`,
      fullPage: true,
    });

    if (await themeToggle.isVisible().catch(() => false)) {
      await themeToggle.click();
      await page.waitForTimeout(500);

      await page.screenshot({
        path: `${SCREENSHOT_DIR}/15-theme-toggled.png`,
        fullPage: true,
      });
    }

    console.log('✅ Theme states captured');
  });
});
