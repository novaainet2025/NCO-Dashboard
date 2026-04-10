/**
 * Chat Debug Test - Visual inspection of chat functionality
 */
import { test, expect } from '@playwright/test';

test.describe('Chat Debug', () => {
  test('inspect chat page and sidebar', async ({ page }) => {
    // 1. Go to chat page
    await page.goto('http://localhost:6260/chat');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Take screenshot of chat page
    await page.screenshot({
      path: 'temp-ing/chat-debug-01-chat-page.png',
      fullPage: true,
    });
    console.log('Screenshot 1: Chat page taken');

    // 2. Check if AI selector is visible
    const aiSelector = page.locator('select, [data-testid="ai-selector"], .ai-selector');
    const aiCount = await aiSelector.count();
    console.log(`AI selectors found: ${aiCount}`);

    // 3. Check available AIs text
    const availableText = await page
      .locator('text=/\\d+.*AI|AI.*\\d+|사용 가능/i')
      .first()
      .textContent()
      .catch(() => 'Not found');
    console.log(`Available AIs text: ${availableText}`);

    // 4. Go to dashboard and open sidebar
    await page.goto('http://localhost:6260/dashboard');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    // Try to open chat sidebar with keyboard
    await page.keyboard.press('Control+l');
    await page.waitForTimeout(1000);

    await page.screenshot({
      path: 'temp-ing/chat-debug-02-sidebar-attempt.png',
      fullPage: true,
    });
    console.log('Screenshot 2: Sidebar attempt taken');

    // 5. Try clicking chat button in header if exists
    const chatButton = page
      .locator('button:has(svg), [aria-label*="chat"], [title*="chat"], [title*="Chat"]')
      .first();
    if ((await chatButton.count()) > 0) {
      await chatButton.click();
      await page.waitForTimeout(1000);
    }

    await page.screenshot({
      path: 'temp-ing/chat-debug-03-after-click.png',
      fullPage: true,
    });
    console.log('Screenshot 3: After chat button click taken');

    // 6. Check for chat sidebar
    const sidebar = page.locator(
      '[class*="sidebar"], [class*="chat"], [class*="fixed"][class*="right"]'
    );
    const sidebarCount = await sidebar.count();
    console.log(`Sidebar elements found: ${sidebarCount}`);

    // 7. Check console errors
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(msg.text());
      }
    });

    // 8. Make API calls to check status
    const apiResponse = await page.evaluate(async () => {
      try {
        const res = await fetch('/api/chat/ais');
        const data = await res.json();
        return {
          success: data.success,
          aiCount: data.ais?.length || 0,
          firstAI: data.ais?.[0] || null,
        };
      } catch (e) {
        return { error: String(e) };
      }
    });
    console.log('API Response:', JSON.stringify(apiResponse, null, 2));

    // Final summary
    console.log('\n=== Debug Summary ===');
    console.log(`Errors: ${errors.length > 0 ? errors.join(', ') : 'None'}`);
  });
});
