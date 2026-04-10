/**
 * Fallback Test - Verify auto-fallback when AI is rate limited
 */
import { test, expect } from '@playwright/test';

test.describe('AI Fallback Test', () => {
  test('sidebar chat with auto-fallback', async ({ page }) => {
    console.log('=== AI Fallback Test ===');

    // Go to dashboard
    await page.goto('http://localhost:6260/dashboard');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Open chat sidebar
    const chatButton = page.locator('header button:has(svg.lucide-message-square)');
    await chatButton.click();
    await page.waitForTimeout(1500);

    // Screenshot: Sidebar opened
    await page.screenshot({
      path: 'temp-ing/fallback-01-sidebar-opened.png',
      fullPage: true
    });

    // Find textarea
    const sidebar = page.locator('.fixed.right-0');
    const textarea = sidebar.locator('textarea');

    // Type and send message
    await textarea.click();
    await textarea.fill('안녕하세요! 짧게 인사해주세요.');
    await page.waitForTimeout(300);

    await page.screenshot({
      path: 'temp-ing/fallback-02-message-typed.png',
      fullPage: true
    });

    // Send message
    await page.keyboard.press('Enter');
    console.log('Message sent');

    // Wait for response
    await page.waitForTimeout(15000);

    // Screenshot: Response
    await page.screenshot({
      path: 'temp-ing/fallback-03-response.png',
      fullPage: true
    });

    // Check for response content
    const sidebarText = await sidebar.textContent();
    console.log('Sidebar text includes greeting:', sidebarText?.includes('안녕') || sidebarText?.includes('Hello'));

    // Check for AI response (should NOT be empty or error)
    const hasEmptyResponse = sidebarText?.includes('Empty response');
    const hasAllFailed = sidebarText?.includes('모든 AI');
    console.log('Has empty response error:', hasEmptyResponse);
    console.log('Has all failed error:', hasAllFailed);

    // Verify response is valid
    const hasValidResponse = !hasEmptyResponse && !hasAllFailed;
    console.log('Has valid response:', hasValidResponse);

    expect(hasValidResponse).toBe(true);
  });

  test('chat page with auto-fallback', async ({ page }) => {
    console.log('=== Chat Page Fallback Test ===');

    // Go to chat page
    await page.goto('http://localhost:6260/chat');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Screenshot: Initial
    await page.screenshot({
      path: 'temp-ing/fallback-chat-01-initial.png',
      fullPage: true
    });

    // Find textarea
    const textarea = page.locator('textarea').first();

    // Type and send message
    await textarea.click();
    await textarea.fill('Hello! Please respond with a short greeting.');
    await page.waitForTimeout(300);

    // Send message
    await page.keyboard.press('Enter');
    console.log('Message sent');

    // Wait for response
    await page.waitForTimeout(15000);

    // Screenshot: Response
    await page.screenshot({
      path: 'temp-ing/fallback-chat-02-response.png',
      fullPage: true
    });

    // Check page content
    const pageText = await page.textContent('body');
    const hasEmptyResponse = pageText?.includes('Empty response');
    const hasAllFailed = pageText?.includes('모든 AI');
    console.log('Has empty response error:', hasEmptyResponse);
    console.log('Has all failed error:', hasAllFailed);

    // Verify response is valid
    const hasValidResponse = !hasEmptyResponse && !hasAllFailed;
    console.log('Has valid response:', hasValidResponse);

    expect(hasValidResponse).toBe(true);
  });
});
