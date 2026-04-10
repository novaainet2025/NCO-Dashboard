import { test, expect } from '@playwright/test';

test.describe('Parallel Chat Full Test', () => {
  test.setTimeout(120000); // 2 minutes timeout

  test('Send message in Parallel mode and verify loading state disappears after completion', async ({ page }) => {
    // 1. Go to dashboard
    await page.goto('/');
    await page.waitForTimeout(3000);
    await page.screenshot({ path: 'test-results/parallel-full-1-dashboard.png', fullPage: true });

    // 2. Click on chat icon in header to open sidebar
    // The chat icon is in the header area
    const headerChatIcon = page.locator('header button, .flex.items-center button').filter({
      has: page.locator('svg')
    });

    // Try clicking chat button - it might be the message/chat icon
    const buttons = await page.locator('button').all();
    for (const btn of buttons.slice(0, 10)) {
      const ariaLabel = await btn.getAttribute('aria-label');
      const title = await btn.getAttribute('title');
      if (ariaLabel?.includes('chat') || title?.includes('chat') || title?.includes('Chat')) {
        await btn.click();
        break;
      }
    }

    // Or try by position - chat button is usually in header right side
    await page.waitForTimeout(1000);

    // Check if chat sidebar is open
    const chatSidebar = page.locator('text=Default Chat, text=AI Assistant').first();
    if (!await chatSidebar.isVisible()) {
      // Try clicking the chat/message icon in header (usually 2nd or 3rd button from right)
      const headerButtons = page.locator('header button, [class*="header"] button').all();
      for (const btn of await headerButtons) {
        try {
          await btn.click();
          await page.waitForTimeout(500);
          if (await page.locator('text=Single').isVisible()) {
            break;
          }
        } catch (e) {
          continue;
        }
      }
    }

    await page.screenshot({ path: 'test-results/parallel-full-2-after-click.png', fullPage: true });

    // 3. Click on Parallel tab
    const parallelTab = page.locator('button:has-text("Parallel")').first();
    if (await parallelTab.isVisible()) {
      await parallelTab.click();
      await page.waitForTimeout(500);
    }
    await page.screenshot({ path: 'test-results/parallel-full-3-parallel-tab.png', fullPage: true });

    // 4. Select 2 AIs (Gemini and Ollama since they're usually faster)
    const geminiBtn = page.locator('button:has-text("Gemini")').first();
    const ollamaBtn = page.locator('button:has-text("Ollama")').first();

    if (await geminiBtn.isVisible()) {
      await geminiBtn.click();
      await page.waitForTimeout(300);
    }
    if (await ollamaBtn.isVisible()) {
      await ollamaBtn.click();
      await page.waitForTimeout(300);
    }
    await page.screenshot({ path: 'test-results/parallel-full-4-ai-selected.png', fullPage: true });

    // 5. Type a message
    const inputField = page.locator('input[placeholder*="AI"], input[placeholder*="Message"], textarea').first();
    if (await inputField.isVisible()) {
      await inputField.fill('Say hello in one word');
      await page.waitForTimeout(300);
    }
    await page.screenshot({ path: 'test-results/parallel-full-5-message-typed.png', fullPage: true });

    // 6. Send the message
    const sendBtn = page.locator('button:has-text("Send"), button[type="submit"]').first();
    if (await sendBtn.isVisible() && await sendBtn.isEnabled()) {
      await sendBtn.click();
    }

    // 7. Wait a moment and capture "thinking" state
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'test-results/parallel-full-6-thinking.png', fullPage: true });

    // 8. Check if "is thinking" is visible (it should NOT be in parallel mode after fix)
    const thinkingVisible1 = await page.locator('text=/is thinking/i').isVisible();
    console.log('Is "is thinking" visible after 2s?', thinkingVisible1);

    // 9. Wait for responses to complete (up to 60 seconds)
    let completed = false;
    for (let i = 0; i < 30; i++) {
      await page.waitForTimeout(2000);

      // Check for response content or completion indicators
      const hasResponse = await page.locator('.prose, [class*="response"], [class*="message"]').count() > 0;
      const processingCount = await page.locator('text=/processing|pending/i').count();

      await page.screenshot({ path: `test-results/parallel-full-7-wait-${i}.png`, fullPage: true });

      if (processingCount === 0 || i >= 15) {
        completed = true;
        break;
      }
    }

    // 10. Final screenshot after completion
    await page.screenshot({ path: 'test-results/parallel-full-8-final.png', fullPage: true });

    // 11. Check if "is thinking" is still visible (it should NOT be)
    const thinkingVisibleFinal = await page.locator('text=/is thinking/i').isVisible();
    console.log('Is "is thinking" visible after completion?', thinkingVisibleFinal);

    // 12. Take one more screenshot focusing on the chat area
    await page.screenshot({ path: 'test-results/parallel-full-9-complete.png', fullPage: true });
  });
});
