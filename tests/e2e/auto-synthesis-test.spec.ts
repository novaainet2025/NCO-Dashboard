/**
 * Auto-Synthesis Test - Test natural language broadcast with auto-synthesis
 */
import { test, expect } from '@playwright/test';

test.describe('Auto-Synthesis Test', () => {
  test('sidebar chat with broadcast and synthesis', async ({ page }) => {
    console.log('=== Auto-Synthesis Test ===');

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
      path: 'temp-ing/synthesis-01-sidebar.png',
      fullPage: true
    });

    // Find textarea
    const sidebar = page.locator('.fixed.right-0');
    const textarea = sidebar.locator('textarea');

    // Type broadcast message (natural language)
    await textarea.click();
    await textarea.fill('모든 AI에게 NCO 대시보드의 장점을 물어봐');
    await page.waitForTimeout(300);

    await page.screenshot({
      path: 'temp-ing/synthesis-02-typed.png',
      fullPage: true
    });

    // Send message
    await page.keyboard.press('Enter');
    console.log('Broadcast message with synthesis request sent');

    // Wait for responses (longer wait for broadcast + synthesis)
    await page.waitForTimeout(90000);

    // Screenshot: Final response with synthesis
    await page.screenshot({
      path: 'temp-ing/synthesis-03-response.png',
      fullPage: true
    });

    // Check for synthesis indicator
    const sidebarText = await sidebar.textContent();
    const hasSynthesis = sidebarText?.includes('종합') || sidebarText?.includes('요약') || sidebarText?.includes('Supervisor');
    const hasBroadcast = sidebarText?.includes('브로드캐스트') || sidebarText?.includes('broadcast');
    const hasMultipleAI = sidebarText?.includes('ollama') || sidebarText?.includes('codex');

    console.log('Has synthesis:', hasSynthesis);
    console.log('Has broadcast result:', hasBroadcast);
    console.log('Has multiple AI responses:', hasMultipleAI);

    // At least one of these should be true
    expect(hasMultipleAI || hasBroadcast || hasSynthesis).toBe(true);
  });
});
