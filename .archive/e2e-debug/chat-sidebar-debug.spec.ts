/**
 * Chat Sidebar Debug - Find and click chat button
 */
import { test, expect } from '@playwright/test';

test.describe('Chat Sidebar Debug', () => {
  test('find chat toggle button and open sidebar', async ({ page }) => {
    await page.goto('http://localhost:6260/dashboard');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    // Log all buttons in header
    const headerButtons = await page.locator('header button, nav button').all();
    console.log(`Found ${headerButtons.length} header buttons`);

    // Screenshot header area
    await page.screenshot({
      path: 'temp-ing/chat-sidebar-01-header.png',
      clip: { x: 0, y: 0, width: 1280, height: 60 },
    });

    // Try to find chat icon button (MessageSquare icon or similar)
    const chatButtons = [
      page.locator('button[title*="chat" i]'),
      page.locator('button[title*="Chat" i]'),
      page.locator('button[aria-label*="chat" i]'),
      page.locator('button:has(svg.lucide-message-square)'),
      page.locator('button:has(svg[class*="message"])'),
      page.locator('[data-testid="chat-toggle"]'),
    ];

    for (let i = 0; i < chatButtons.length; i++) {
      const count = await chatButtons[i].count();
      if (count > 0) {
        console.log(`Chat button found at index ${i}`);
        await chatButtons[i].first().click();
        await page.waitForTimeout(1500);
        break;
      }
    }

    await page.screenshot({
      path: 'temp-ing/chat-sidebar-02-after-click.png',
      fullPage: true,
    });

    // Check if sidebar opened
    const fixedRight = await page
      .locator('.fixed.right-0, [class*="fixed"][class*="right"]')
      .count();
    console.log(`Fixed right elements: ${fixedRight}`);

    // Try keyboard shortcut
    await page.keyboard.press('Control+l');
    await page.waitForTimeout(1000);

    await page.screenshot({
      path: 'temp-ing/chat-sidebar-03-after-ctrl-l.png',
      fullPage: true,
    });

    // Check header icons
    const svgIcons = await page.locator('header svg').all();
    console.log(`Header SVG icons: ${svgIcons.length}`);

    // Find the comment/chat icon in header
    const commentIcon = page.locator('header button').filter({ has: page.locator('svg') });
    const commentCount = await commentIcon.count();
    console.log(`Header buttons with SVG: ${commentCount}`);

    // Click each header button to find chat
    for (let i = 0; i < Math.min(commentCount, 10); i++) {
      const btn = commentIcon.nth(i);
      const title =
        (await btn.getAttribute('title')) || (await btn.getAttribute('aria-label')) || 'no title';
      console.log(`Button ${i}: ${title}`);
    }
  });

  test('directly test UnifiedChatSidebar rendering', async ({ page }) => {
    // Go to dashboard
    await page.goto('http://localhost:6260/dashboard');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    // Check if there's a state to open chat
    const result = await page.evaluate(() => {
      // Try to find React state or trigger
      const buttons = document.querySelectorAll('button');
      const chatBtn = Array.from(buttons).find(
        (b) =>
          b.title?.toLowerCase().includes('chat') ||
          b.getAttribute('aria-label')?.toLowerCase().includes('chat') ||
          b.innerHTML.includes('MessageSquare') ||
          b.innerHTML.includes('message-square')
      );

      if (chatBtn) {
        chatBtn.click();
        return { found: true, title: chatBtn.title || chatBtn.getAttribute('aria-label') };
      }

      // Check SVGs for chat icon
      const svgs = document.querySelectorAll('header svg');
      return {
        found: false,
        svgCount: svgs.length,
        buttonCount: buttons.length,
      };
    });

    console.log('Chat button search result:', JSON.stringify(result));
    await page.waitForTimeout(1000);

    await page.screenshot({
      path: 'temp-ing/chat-sidebar-04-direct-click.png',
      fullPage: true,
    });

    // Check for chat sidebar
    const sidebar = await page
      .locator('[class*="UnifiedChat"], [class*="chat-sidebar"], .fixed.right-0.z-50')
      .count();
    console.log(`Chat sidebar found: ${sidebar}`);
  });
});
