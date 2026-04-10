/**
 * Exact Sidebar Test - Find and click the correct chat toggle button
 */
import { test, expect } from '@playwright/test';

test.describe('Exact Sidebar Test', () => {
  test('find chat toggle button and open sidebar', async ({ page }) => {
    console.log('=== Finding exact chat toggle button ===');

    // Go to dashboard
    await page.goto('http://localhost:6260/dashboard');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Screenshot initial dashboard
    await page.screenshot({
      path: 'temp-ing/exact-sidebar-01-dashboard.png',
      fullPage: true
    });

    // List all buttons in header with their attributes
    const headerButtons = await page.locator('header button').all();
    console.log(`Total header buttons: ${headerButtons.length}`);

    for (let i = 0; i < headerButtons.length; i++) {
      const btn = headerButtons[i];
      const title = await btn.getAttribute('title');
      const ariaLabel = await btn.getAttribute('aria-label');
      const className = await btn.getAttribute('class');
      const innerHTML = await btn.innerHTML();
      const hasMessageSquare = innerHTML.includes('lucide-message-square') || innerHTML.includes('MessageSquare');

      console.log(`Button ${i}:`);
      console.log(`  - title: ${title}`);
      console.log(`  - aria-label: ${ariaLabel}`);
      console.log(`  - hasMessageSquare: ${hasMessageSquare}`);
    }

    // Try multiple selectors for the chat button
    const selectors = [
      'header button:has(svg.lucide-message-square)',
      'button[title="AI Chat"]',
      'button[title*="Chat"]',
      'button[aria-label="AI Chat"]',
      'button[aria-label*="Chat"]',
    ];

    let chatButtonFound = false;

    for (const selector of selectors) {
      const btn = page.locator(selector);
      const count = await btn.count();
      console.log(`Selector "${selector}": ${count} found`);

      if (count > 0 && !chatButtonFound) {
        console.log(`Clicking button with selector: ${selector}`);
        await btn.first().click();
        chatButtonFound = true;
        await page.waitForTimeout(1500);
        break;
      }
    }

    // Screenshot after click
    await page.screenshot({
      path: 'temp-ing/exact-sidebar-02-after-click.png',
      fullPage: true
    });

    // Check current URL - should still be dashboard, not /chat
    const currentUrl = page.url();
    console.log(`Current URL after click: ${currentUrl}`);

    const isStillDashboard = currentUrl.includes('/dashboard');
    console.log(`Still on dashboard: ${isStillDashboard}`);

    // Look for sidebar
    const sidebarSelectors = [
      '.fixed.right-0.h-full',
      '[class*="fixed"][class*="right-0"]',
      '[class*="sidebar"]',
      '[class*="UnifiedChat"]',
    ];

    for (const selector of sidebarSelectors) {
      const el = page.locator(selector);
      const count = await el.count();
      const visible = count > 0 ? await el.first().isVisible().catch(() => false) : false;
      console.log(`Sidebar selector "${selector}": count=${count}, visible=${visible}`);
    }

    // Try direct evaluation to find sidebar
    const hasSidebar = await page.evaluate(() => {
      const fixedElements = document.querySelectorAll('.fixed');
      for (const el of fixedElements) {
        const rect = el.getBoundingClientRect();
        // Check if element is on the right side of screen
        if (rect.right >= window.innerWidth - 10 && rect.width > 200) {
          return {
            found: true,
            width: rect.width,
            className: el.className,
          };
        }
      }
      return { found: false };
    });

    console.log('Direct sidebar check:', JSON.stringify(hasSidebar));

    // Final screenshot
    await page.screenshot({
      path: 'temp-ing/exact-sidebar-03-final.png',
      fullPage: true
    });
  });

  test('verify chat toggle button exists in header', async ({ page }) => {
    await page.goto('http://localhost:6260/dashboard');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Check for MessageSquare icon button specifically
    const chatToggle = await page.evaluate(() => {
      const buttons = document.querySelectorAll('header button');
      for (const btn of buttons) {
        const svg = btn.querySelector('svg');
        if (svg) {
          // Check if it's a MessageSquare icon by looking at path data
          const path = svg.querySelector('path');
          if (path) {
            const d = path.getAttribute('d');
            // MessageSquare icon has specific path
            if (d?.includes('M21 15a2 2 0') || btn.innerHTML.includes('message')) {
              return {
                found: true,
                title: btn.getAttribute('title'),
                ariaLabel: btn.getAttribute('aria-label'),
                className: btn.className,
              };
            }
          }
        }
      }
      return { found: false };
    });

    console.log('Chat toggle button:', JSON.stringify(chatToggle, null, 2));

    if (chatToggle.found) {
      // Click the button using evaluate
      await page.evaluate(() => {
        const buttons = document.querySelectorAll('header button');
        for (const btn of buttons) {
          if (btn.innerHTML.includes('message') || btn.getAttribute('title')?.toLowerCase().includes('chat')) {
            (btn as HTMLButtonElement).click();
            return true;
          }
        }
        return false;
      });

      await page.waitForTimeout(2000);

      await page.screenshot({
        path: 'temp-ing/exact-sidebar-04-clicked.png',
        fullPage: true
      });

      // Check if sidebar appeared
      const sidebarAppeared = await page.evaluate(() => {
        const fixedElements = document.querySelectorAll('.fixed.right-0, [class*="fixed"][style*="right"]');
        return fixedElements.length > 0;
      });

      console.log('Sidebar appeared:', sidebarAppeared);
    }
  });
});
