/**
 * Direct Chat UI Test - Find and capture actual chat interface
 */

import { test, expect } from '@playwright/test';

const SCREENSHOT_DIR = 'test-results/visual-audit';

test('Find and capture chat UI', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);

  // Screenshot initial state
  await page.screenshot({ path: `${SCREENSHOT_DIR}/direct-01-initial.png`, fullPage: true });

  // Method 1: Look for chat icon in header and click it
  const chatIcon = page.locator('svg.lucide-message-square, [aria-label*="chat" i]').first();
  if (await chatIcon.isVisible().catch(() => false)) {
    console.log('Found chat icon, clicking...');
    await chatIcon.click();
    await page.waitForTimeout(1000);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/direct-02-after-icon-click.png`, fullPage: true });
  }

  // Method 2: Look for chat button with text
  const chatButton = page.locator('button:has-text("Chat"), a:has-text("Chat")').first();
  if (await chatButton.isVisible().catch(() => false)) {
    console.log('Found chat button, clicking...');
    await chatButton.click();
    await page.waitForTimeout(1000);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/direct-03-after-button-click.png`, fullPage: true });
  }

  // Method 3: Click on terminal button (might be next to chat)
  const terminalButton = page.locator('svg.lucide-terminal, button[aria-label*="terminal" i]').first();
  if (await terminalButton.isVisible().catch(() => false)) {
    console.log('Found terminal button');
  }

  // Method 4: Try the comment/message button in header
  const headerButtons = page.locator('header button, .fixed button').all();
  console.log('Looking for buttons in header...');

  const buttons = await page.locator('header button').all();
  console.log(`Found ${buttons.length} buttons in header`);

  for (let i = 0; i < Math.min(buttons.length, 10); i++) {
    const btn = buttons[i];
    const ariaLabel = await btn.getAttribute('aria-label').catch(() => '');
    const text = await btn.textContent().catch(() => '');
    console.log(`Button ${i}: aria-label="${ariaLabel}", text="${text}"`);
  }

  // Method 5: Look for the comment bubble icon (common chat icon)
  const commentIcon = page.locator('svg.lucide-message-circle, svg.lucide-messages-square').first();
  if (await commentIcon.isVisible().catch(() => false)) {
    console.log('Found comment icon, clicking...');
    const parent = commentIcon.locator('xpath=..');
    await parent.click();
    await page.waitForTimeout(1000);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/direct-04-after-comment-click.png`, fullPage: true });
  }

  // Method 6: Try keyboard shortcuts
  console.log('Trying Ctrl+L...');
  await page.keyboard.press('Control+l');
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `${SCREENSHOT_DIR}/direct-05-after-ctrl-l.png`, fullPage: true });

  // Check what changed
  const chatSidebar = page.locator('textarea, [placeholder*="message" i]').first();
  if (await chatSidebar.isVisible().catch(() => false)) {
    console.log('✅ Found chat input!');
    await page.screenshot({ path: `${SCREENSHOT_DIR}/direct-06-chat-found.png`, fullPage: true });
  } else {
    console.log('❌ Chat input not visible');
  }

  // Method 7: Check right side of screen for any panel
  await page.screenshot({ path: `${SCREENSHOT_DIR}/direct-07-final-state.png`, fullPage: true });

  // List all visible buttons
  const allButtons = await page.locator('button').all();
  console.log(`\nTotal visible buttons: ${allButtons.length}`);
});

test('Check NCO Status Bar for chat toggle', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1000);

  // Look at the top-right header area
  const headerRight = page.locator('.flex.items-center.gap-2, header .ml-auto').first();

  // Find all clickable elements in header
  const headerClickables = await page.locator('header button, header a, header svg').all();
  console.log(`Found ${headerClickables.length} clickable elements in header`);

  // Try clicking on the monitor/display icon (might toggle panels)
  const monitorIcon = page.locator('svg.lucide-monitor, svg.lucide-layout-dashboard').first();
  if (await monitorIcon.isVisible().catch(() => false)) {
    console.log('Found monitor icon');
  }

  // Try clicking the last few buttons in header (usually where chat toggle is)
  const headerBtns = await page.locator('header button').all();
  if (headerBtns.length > 3) {
    // Click on what might be chat (usually 2nd or 3rd from right)
    const chatToggleBtn = headerBtns[headerBtns.length - 3];
    console.log('Clicking potential chat toggle...');
    await chatToggleBtn.click();
    await page.waitForTimeout(1000);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/direct-08-header-btn-click.png`, fullPage: true });
  }

  // Check if any sidebar appeared
  const sidebarPanel = page.locator('.w-96, .w-\\[384px\\], [class*="sidebar"]').first();
  if (await sidebarPanel.isVisible().catch(() => false)) {
    console.log('✅ Sidebar panel visible!');
  }
});

test('Navigate to chat page directly', async ({ page }) => {
  // Try direct navigation to chat route
  await page.goto('/chat');
  await page.waitForTimeout(2000);
  await page.screenshot({ path: `${SCREENSHOT_DIR}/direct-09-chat-route.png`, fullPage: true });

  // Check if we're on a chat page or redirected
  const url = page.url();
  console.log(`Current URL: ${url}`);

  // Look for chat elements
  const chatElements = await page.locator('textarea, [class*="chat"], [class*="message"]').all();
  console.log(`Found ${chatElements.length} chat-related elements`);
});
