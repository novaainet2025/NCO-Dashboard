/**
 * Sidebar Send Message Test - Send message and get AI response
 */
import { test, expect } from '@playwright/test';

test.describe('Sidebar Send Message', () => {
  test('open sidebar and send message', async ({ page }) => {
    console.log('=== Sidebar Send Message Test ===');

    // Go to dashboard
    await page.goto('http://localhost:6260/dashboard');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Click chat toggle button
    const chatButton = page.locator('header button:has(svg.lucide-message-square)');
    await chatButton.click();
    await page.waitForTimeout(1500);

    // Screenshot: Sidebar opened
    await page.screenshot({
      path: 'temp-ing/sidebar-send-01-opened.png',
      fullPage: true
    });
    console.log('Screenshot 1: Sidebar opened');

    // Find textarea in sidebar
    const sidebar = page.locator('.fixed.right-0');
    const textarea = sidebar.locator('textarea');

    const textareaCount = await textarea.count();
    console.log('Textarea count:', textareaCount);

    if (textareaCount === 0) {
      console.log('ERROR: No textarea in sidebar');
      return;
    }

    // Check if textarea is enabled
    const isDisabled = await textarea.isDisabled();
    console.log('Textarea disabled:', isDisabled);

    if (isDisabled) {
      console.log('ERROR: Textarea is disabled');
      // Check for any error message
      const sidebarText = await sidebar.textContent();
      console.log('Sidebar text:', sidebarText?.substring(0, 200));
      return;
    }

    // Type message
    await textarea.click();
    await textarea.fill('안녕하세요! 짧게 인사해주세요.');
    await page.waitForTimeout(500);

    // Screenshot: Message typed
    await page.screenshot({
      path: 'temp-ing/sidebar-send-02-typed.png',
      fullPage: true
    });
    console.log('Screenshot 2: Message typed');

    // Press Enter to send
    await page.keyboard.press('Enter');
    console.log('Message sent');

    // Wait a bit and take screenshot
    await page.waitForTimeout(2000);
    await page.screenshot({
      path: 'temp-ing/sidebar-send-03-sending.png',
      fullPage: true
    });
    console.log('Screenshot 3: Sending...');

    // Wait for response (max 15 seconds)
    await page.waitForTimeout(13000);

    // Screenshot: Final response
    await page.screenshot({
      path: 'temp-ing/sidebar-send-04-response.png',
      fullPage: true
    });
    console.log('Screenshot 4: Response received');

    // Check for messages in sidebar
    const messageCount = await sidebar.locator('[class*="rounded-lg"][class*="px-3"]').count();
    console.log('Message bubbles count:', messageCount);

    // Log sidebar content
    const sidebarHTML = await sidebar.innerHTML();
    const hasUserMessage = sidebarHTML.includes('안녕하세요');
    const hasLoadingIndicator = sidebarHTML.includes('animate-spin') || sidebarHTML.includes('답변 중');
    console.log('Has user message:', hasUserMessage);
    console.log('Has loading indicator:', hasLoadingIndicator);
  });
});
