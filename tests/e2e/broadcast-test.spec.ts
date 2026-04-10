/**
 * Broadcast Test - Test "모든 AI와 인사해봐" command
 */
import { test, expect } from '@playwright/test';

test.describe('Broadcast Test', () => {
  test('sidebar chat broadcast message', async ({ page }) => {
    console.log('=== Broadcast Test ===');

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
      path: 'temp-ing/broadcast-01-sidebar.png',
      fullPage: true
    });

    // Find textarea
    const sidebar = page.locator('.fixed.right-0');
    const textarea = sidebar.locator('textarea');

    // Type broadcast message
    await textarea.click();
    await textarea.fill('모든 AI와 인사해봐');
    await page.waitForTimeout(300);

    await page.screenshot({
      path: 'temp-ing/broadcast-02-typed.png',
      fullPage: true
    });

    // Send message
    await page.keyboard.press('Enter');
    console.log('Broadcast message sent');

    // Wait for all AI responses (longer wait for broadcast)
    await page.waitForTimeout(60000);

    // Screenshot: Final response
    await page.screenshot({
      path: 'temp-ing/broadcast-03-response.png',
      fullPage: true
    });

    // Check for broadcast indicator
    const sidebarText = await sidebar.textContent();
    const hasBroadcastResult = sidebarText?.includes('브로드캐스트') || sidebarText?.includes('broadcast');
    const hasMultipleAI = sidebarText?.includes('ollama') || sidebarText?.includes('codex');

    console.log('Has broadcast result:', hasBroadcastResult);
    console.log('Has multiple AI responses:', hasMultipleAI);

    expect(hasMultipleAI || hasBroadcastResult).toBe(true);
  });
});
