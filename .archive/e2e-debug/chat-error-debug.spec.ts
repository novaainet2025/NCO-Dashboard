/**
 * Chat Error Debug Test
 * Capture console errors when opening chat sidebar
 */

import { test, expect } from '@playwright/test';

test.describe('Chat Sidebar Debug', () => {
  test('Open chat sidebar and capture errors', async ({ page }) => {
    // Collect all errors
    const errors: string[] = [];
    const logs: string[] = [];

    page.on('console', (msg) => {
      logs.push(`[${msg.type()}] ${msg.text()}`);
      if (msg.type() === 'error') {
        errors.push(msg.text());
      }
    });

    page.on('pageerror', (err) => {
      errors.push(`Page Error: ${err.message}`);
    });

    // Go to dashboard
    await page.goto('http://localhost:6260/dashboard');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    console.log('=== Before clicking chat ===');
    console.log(`Errors: ${errors.length}`);

    // Screenshot before
    await page.screenshot({
      path: 'test-results/debug-before-chat.png',
      fullPage: true,
    });

    // Find and click the chat button (it's the message/comment icon in header)
    // Looking at the header structure: settings, refresh, terminal, chat, theme
    const headerRight = page.locator('header .flex, nav .flex').last();
    const buttons = headerRight.locator('button');
    const buttonCount = await buttons.count();
    console.log(`Found ${buttonCount} buttons in header right section`);

    // The chat button should be one with message-square or similar icon
    // Try clicking the button that opens chat (usually has a message icon)
    const chatBtn = page.locator('header button, [class*="header"] button').filter({
      has: page.locator('[data-lucide="message-square"], svg'),
    });

    const allButtons = await page.locator('header button').all();
    console.log(`Total header buttons: ${allButtons.length}`);

    // Let's try clicking by index - usually chat is around 4th-6th button
    if (allButtons.length >= 5) {
      // Click what appears to be the chat button (index 4 or 5 in 0-based)
      await allButtons[allButtons.length - 2].click(); // Second to last is often chat
      await page.waitForTimeout(2000);
    }

    // Take screenshot after attempt
    await page.screenshot({
      path: 'test-results/debug-after-chat-click.png',
      fullPage: true,
    });

    console.log('=== After clicking chat ===');
    console.log(`Errors: ${errors.length}`);
    errors.forEach((e) => console.log(`  ERROR: ${e}`));

    // Check if error modal appeared
    const errorModal = page.locator('text=Something went wrong');
    if (await errorModal.isVisible()) {
      console.log('ERROR MODAL IS VISIBLE');

      // Look for any stack trace or error details
      const errorDetails = await page.locator('body').textContent();
      console.log('Page contains:', errorDetails?.substring(0, 500));
    }

    // Print recent console logs
    console.log('=== Recent console logs ===');
    logs.slice(-20).forEach((l) => console.log(l));
  });

  test('Direct chat page test', async ({ page }) => {
    const errors: string[] = [];

    page.on('pageerror', (err) => {
      errors.push(err.message);
      console.log('PAGE ERROR:', err.message);
    });

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        console.log('CONSOLE ERROR:', msg.text());
      }
    });

    // Try the /chat route directly
    await page.goto('http://localhost:6260/chat');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000);

    await page.screenshot({
      path: 'test-results/debug-chat-page.png',
      fullPage: true,
    });

    console.log(`Total errors: ${errors.length}`);
    errors.forEach((e) => console.log(`ERROR: ${e}`));
  });
});
