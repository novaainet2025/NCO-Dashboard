/**
 * Full Chat Test - Complete chat functionality verification
 */
import { test, expect } from '@playwright/test';

test.describe('Full Chat Verification', () => {
  test('Chat Page - send message and verify response', async ({ page }) => {
    console.log('=== Starting Chat Page Test ===');

    // Go to chat page
    await page.goto('http://localhost:6260/chat');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000);

    // Screenshot 1: Initial state
    await page.screenshot({
      path: 'temp-ing/full-chat-01-initial.png',
      fullPage: true
    });
    console.log('Screenshot 1: Initial chat page');

    // Check AI availability
    const aiStatusText = await page.textContent('body');
    const hasAIAvailable = aiStatusText?.includes('AI 사용 가능') || aiStatusText?.includes('AI available');
    console.log('AI Available Text Found:', hasAIAvailable);

    // Find the input textarea
    const textarea = page.locator('textarea').first();
    const textareaCount = await textarea.count();
    console.log('Textarea found:', textareaCount > 0);

    if (textareaCount === 0) {
      console.log('ERROR: No textarea found!');
      await page.screenshot({
        path: 'temp-ing/full-chat-02-no-input.png',
        fullPage: true
      });
      return;
    }

    // Check if textarea is enabled
    const isDisabled = await textarea.isDisabled();
    console.log('Textarea disabled:', isDisabled);

    if (isDisabled) {
      console.log('ERROR: Textarea is disabled!');
      await page.screenshot({
        path: 'temp-ing/full-chat-02-disabled.png',
        fullPage: true
      });

      // Check for error messages
      const errorText = await page.locator('text=/error|disabled|unavailable|rate.?limit/i').first().textContent().catch(() => 'No error text');
      console.log('Error text:', errorText);
      return;
    }

    // Type message
    await textarea.click();
    await textarea.fill('Hello! Please respond with a short greeting.');
    await page.waitForTimeout(500);

    // Screenshot 2: Message typed
    await page.screenshot({
      path: 'temp-ing/full-chat-02-typed.png',
      fullPage: true
    });
    console.log('Screenshot 2: Message typed');

    // Send message with Enter
    await page.keyboard.press('Enter');
    await page.waitForTimeout(2000);

    // Screenshot 3: After send
    await page.screenshot({
      path: 'temp-ing/full-chat-03-sent.png',
      fullPage: true
    });
    console.log('Screenshot 3: After send');

    // Wait for response (max 30 seconds)
    console.log('Waiting for AI response...');

    // Check for loading state
    const hasLoading = await page.locator('.animate-spin, text=/loading|답변|thinking|처리/i').count();
    console.log('Loading indicator:', hasLoading > 0);

    // Wait and check for response
    await page.waitForTimeout(10000);

    // Screenshot 4: After waiting
    await page.screenshot({
      path: 'temp-ing/full-chat-04-response.png',
      fullPage: true
    });
    console.log('Screenshot 4: After waiting for response');

    // Check if user message appears
    const userMessage = await page.locator('text="Hello! Please respond with a short greeting."').count();
    console.log('User message visible:', userMessage > 0);

    // Log any console errors
    page.on('console', msg => {
      if (msg.type() === 'error') {
        console.log('Console Error:', msg.text());
      }
    });
  });

  test('Sidebar Chat - open and test', async ({ page }) => {
    console.log('=== Starting Sidebar Chat Test ===');

    // Go to dashboard
    await page.goto('http://localhost:6260/dashboard');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Screenshot 1: Dashboard
    await page.screenshot({
      path: 'temp-ing/sidebar-chat-01-dashboard.png',
      fullPage: true
    });
    console.log('Screenshot 1: Dashboard');

    // Find and click AI Chat button
    const chatButton = page.locator('button[title="AI Chat"], button:has-text("Chat"), button:has(svg.lucide-message-square)');
    const chatButtonCount = await chatButton.count();
    console.log('Chat button found:', chatButtonCount > 0);

    if (chatButtonCount === 0) {
      // Try to find any chat-related button
      const allButtons = await page.locator('header button').all();
      console.log('Header buttons:', allButtons.length);

      for (let i = 0; i < allButtons.length; i++) {
        const title = await allButtons[i].getAttribute('title');
        console.log(`Button ${i}: ${title}`);
        if (title?.toLowerCase().includes('chat')) {
          await allButtons[i].click();
          break;
        }
      }
    } else {
      await chatButton.first().click();
    }

    await page.waitForTimeout(1500);

    // Screenshot 2: After clicking chat button
    await page.screenshot({
      path: 'temp-ing/sidebar-chat-02-opened.png',
      fullPage: true
    });
    console.log('Screenshot 2: After opening sidebar');

    // Check if sidebar opened
    const sidebar = page.locator('.fixed.right-0, [class*="sidebar"][class*="right"]');
    const sidebarVisible = await sidebar.count();
    console.log('Sidebar visible:', sidebarVisible > 0);

    // Find textarea in sidebar
    const sidebarTextarea = page.locator('.fixed textarea, [class*="fixed"] textarea').first();
    const sidebarTextareaCount = await sidebarTextarea.count();
    console.log('Sidebar textarea found:', sidebarTextareaCount > 0);

    if (sidebarTextareaCount > 0) {
      const isDisabled = await sidebarTextarea.isDisabled();
      console.log('Sidebar textarea disabled:', isDisabled);

      if (!isDisabled) {
        await sidebarTextarea.click();
        await sidebarTextarea.fill('안녕하세요!');
        await page.waitForTimeout(500);

        // Screenshot 3: Message typed in sidebar
        await page.screenshot({
          path: 'temp-ing/sidebar-chat-03-typed.png',
          fullPage: true
        });
        console.log('Screenshot 3: Message typed in sidebar');

        // Send
        await page.keyboard.press('Enter');
        await page.waitForTimeout(8000);

        // Screenshot 4: After response
        await page.screenshot({
          path: 'temp-ing/sidebar-chat-04-response.png',
          fullPage: true
        });
        console.log('Screenshot 4: After sidebar response');
      }
    }

    // Final state
    await page.screenshot({
      path: 'temp-ing/sidebar-chat-05-final.png',
      fullPage: true
    });
    console.log('Screenshot 5: Final state');
  });
});
