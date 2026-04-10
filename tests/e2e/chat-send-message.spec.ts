/**
 * Chat Send Message Test - Test actual AI response
 */
import { test, expect } from '@playwright/test';

test.describe('Chat Send Message', () => {
  test('send message and get AI response', async ({ page }) => {
    // Go to chat page directly
    await page.goto('http://localhost:6260/chat');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Screenshot initial state
    await page.screenshot({
      path: 'temp-ing/chat-send-01-initial.png',
      fullPage: true
    });

    // Check if AI is available
    const aiStatus = await page.locator('text=/\\d+.*AI.*사용|사용.*가능/').first().textContent().catch(() => 'Not found');
    console.log('AI Status:', aiStatus);

    // Find input field
    const input = page.locator('textarea, input[type="text"]').first();
    const inputCount = await input.count();
    console.log('Input found:', inputCount > 0);

    if (inputCount === 0) {
      console.log('No input field found!');
      return;
    }

    // Type a test message
    await input.fill('안녕하세요, 테스트 메시지입니다. 간단히 인사해주세요.');
    await page.waitForTimeout(500);

    await page.screenshot({
      path: 'temp-ing/chat-send-02-typed.png',
      fullPage: true
    });

    // Find and click send button
    const sendButton = page.locator('button:has(svg)').filter({ hasText: '' }).last();
    const sendButtonAlt = page.locator('button[type="submit"], button:has(.lucide-send), button:has(svg[class*="send"])');

    // Try to send
    await page.keyboard.press('Enter');
    await page.waitForTimeout(500);

    // Or click send button
    const buttons = await page.locator('button').all();
    for (const btn of buttons.slice(-5)) {
      const html = await btn.innerHTML();
      if (html.includes('send') || html.includes('Send') || html.includes('arrow')) {
        await btn.click().catch(() => {});
        break;
      }
    }

    await page.screenshot({
      path: 'temp-ing/chat-send-03-after-send.png',
      fullPage: true
    });

    // Wait for response (up to 30 seconds)
    console.log('Waiting for AI response...');

    // Check for loading indicator
    const loadingIndicator = page.locator('text=/답변|thinking|처리|로딩/i, .animate-spin');
    const hasLoading = await loadingIndicator.count();
    console.log('Loading indicator:', hasLoading > 0);

    // Wait for response
    await page.waitForTimeout(5000);

    await page.screenshot({
      path: 'temp-ing/chat-send-04-waiting.png',
      fullPage: true
    });

    // Check for AI response message
    const messages = await page.locator('[class*="message"], [class*="bubble"], [class*="chat"]').all();
    console.log('Message elements found:', messages.length);

    // Wait more if needed
    await page.waitForTimeout(10000);

    await page.screenshot({
      path: 'temp-ing/chat-send-05-final.png',
      fullPage: true
    });

    // Check console for errors
    const logs: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error' || msg.type() === 'warn') {
        logs.push(`${msg.type()}: ${msg.text()}`);
      }
    });

    console.log('Console logs:', logs.length > 0 ? logs.join('\n') : 'None');
  });

  test('test sidebar chat message', async ({ page }) => {
    // Go to dashboard
    await page.goto('http://localhost:6260/dashboard');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    // Open chat sidebar
    const chatButton = page.locator('button[title="AI Chat"]');
    if (await chatButton.count() > 0) {
      await chatButton.click();
      await page.waitForTimeout(1000);
    }

    await page.screenshot({
      path: 'temp-ing/chat-sidebar-send-01-opened.png',
      fullPage: true
    });

    // Find textarea in sidebar
    const textarea = page.locator('.fixed.right-0 textarea, [class*="sidebar"] textarea').first();
    if (await textarea.count() > 0) {
      await textarea.fill('안녕! 짧게 대답해줘.');
      await page.keyboard.press('Enter');

      await page.waitForTimeout(5000);

      await page.screenshot({
        path: 'temp-ing/chat-sidebar-send-02-response.png',
        fullPage: true
      });
    } else {
      console.log('Sidebar textarea not found');
    }
  });
});
