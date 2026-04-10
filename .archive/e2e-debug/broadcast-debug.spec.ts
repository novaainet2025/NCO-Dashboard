/**
 * Broadcast Debug Test - Check what the API actually returns
 */
import { test, expect } from '@playwright/test';

test.describe('Broadcast Debug', () => {
  test('check API response directly', async ({ page }) => {
    // Go to dashboard to ensure Vite is routing properly
    await page.goto('http://localhost:6260/dashboard');
    await page.waitForLoadState('networkidle');

    // Make API call directly from browser context
    const response = await page.evaluate(async () => {
      const res = await fetch('/api/chat/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: '모든 AI에게 안녕하라고 해',
          workspace: 'debug-test',
          ai: 'gemini',
        }),
      });
      const data = await res.json();
      return {
        mode: data.mode,
        successCount: data.successCount,
        hasSynthesis: data.synthesis?.length > 0,
        responseStart: data.response?.substring(0, 300),
        fullResponseLength: data.response?.length,
      };
    });

    console.log('API Response:', JSON.stringify(response, null, 2));

    // Verify broadcast mode
    expect(response.mode).toBe('broadcast');
    expect(response.responseStart).toContain('브로드캐스트');
  });

  test('sidebar chat displays broadcast response', async ({ page }) => {
    await page.goto('http://localhost:6260/dashboard');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Open sidebar
    const chatButton = page.locator('header button:has(svg.lucide-message-square)');
    await chatButton.click();
    await page.waitForTimeout(1500);

    // Get sidebar
    const sidebar = page.locator('.fixed.right-0');
    const textarea = sidebar.locator('textarea');

    // Type and send
    await textarea.click();
    await textarea.fill('모든 AI에게 안녕해');
    await page.waitForTimeout(300);
    await page.keyboard.press('Enter');

    // Wait for response (with shorter timeout for debugging)
    await page.waitForTimeout(30000);

    // Get all text in sidebar
    const sidebarText = await sidebar.textContent();
    console.log('Sidebar text (first 500 chars):', sidebarText?.substring(0, 500));

    // Screenshot
    await page.screenshot({ path: 'temp-ing/broadcast-debug.png', fullPage: true });

    // Check for broadcast indicators
    const hasBroadcast =
      sidebarText?.includes('브로드캐스트') || sidebarText?.includes('broadcast');
    const hasSynthesis = sidebarText?.includes('종합') || sidebarText?.includes('요약');

    console.log('Has broadcast:', hasBroadcast);
    console.log('Has synthesis:', hasSynthesis);
  });
});
