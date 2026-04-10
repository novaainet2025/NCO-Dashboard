/**
 * Visual Broadcast Test - Wait for full response
 */
import { test, expect } from '@playwright/test';

test.describe('Visual Broadcast Verification', () => {
  test('sidebar shows broadcast results with AI responses', async ({ page }) => {
    console.log('=== Visual Broadcast Test ===');

    // Go to dashboard
    await page.goto('http://localhost:6260/dashboard');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Open sidebar
    const chatButton = page.locator('header button:has(svg.lucide-message-square)');
    await chatButton.click();
    await page.waitForTimeout(1500);

    // Screenshot: Sidebar opened
    await page.screenshot({ path: 'temp-ing/visual-01-sidebar-open.png', fullPage: true });

    // Get sidebar and textarea
    const sidebar = page.locator('.fixed.right-0');
    const textarea = sidebar.locator('textarea');

    // Send broadcast message
    await textarea.click();
    await textarea.fill('모든 AI에게 간단히 인사해');
    await page.waitForTimeout(300);

    // Screenshot: Message typed
    await page.screenshot({ path: 'temp-ing/visual-02-typed.png', fullPage: true });

    await page.keyboard.press('Enter');
    console.log('Message sent, waiting for response...');

    // Wait for response to appear (not loading state)
    // Look for the loading indicator to disappear
    await page.waitForFunction(
      () => {
        const sidebar = document.querySelector('.fixed.right-0');
        if (!sidebar) return false;
        const text = sidebar.textContent || '';
        // Response is ready when we see AI markers like [ollama] or [codex]
        // or error markers, but NOT "답변 중"
        const hasResponse =
          text.includes('[ollama]') ||
          text.includes('[codex]') ||
          text.includes('[gemini]') ||
          text.includes('브로드캐스트');
        const isLoading = text.includes('답변 중');
        return hasResponse && !isLoading;
      },
      { timeout: 120000 }
    );

    // Extra wait for full render
    await page.waitForTimeout(2000);

    // Screenshot: Final response
    await page.screenshot({ path: 'temp-ing/visual-03-response.png', fullPage: true });

    // Verify content
    const sidebarText = await sidebar.textContent();
    console.log('=== Sidebar Content ===');
    console.log(sidebarText?.substring(0, 800));

    // Check for broadcast indicators
    const hasBroadcast =
      sidebarText?.includes('브로드캐스트') ||
      sidebarText?.includes('[ollama]') ||
      sidebarText?.includes('[codex]');

    console.log('Has broadcast result:', hasBroadcast);
    expect(hasBroadcast).toBe(true);
  });
});
