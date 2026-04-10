import { test, expect } from '@playwright/test';

test('Direct Chat Send Test', async ({ page }) => {
  test.setTimeout(60000);

  console.log('1. Navigate to Smart Router...');
  await page.goto('http://localhost:6260/smart-router', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3000);

  // Take initial screenshot
  await page.screenshot({ path: 'test-results/visual-audit/chat-test-01-initial.png', fullPage: true });

  console.log('2. Looking for AI selector...');
  // Find the AI Model dropdown
  const aiModelSelect = page.locator('select, [role="combobox"]').first();
  if (await aiModelSelect.isVisible().catch(() => false)) {
    console.log('   Found AI selector');
    await aiModelSelect.click();
    await page.waitForTimeout(500);
  }

  console.log('3. Find and fill chat input...');
  // 🔥 Use data-testid for stable selectors
  let chatInput = page.getByTestId('chat-input');

  // Fallback to generic selector if data-testid not found
  if (!(await chatInput.isVisible().catch(() => false))) {
    console.log('   data-testid not found, using fallback selector');
    chatInput = page.locator('textarea, input[type="text"]').last();
  }

  await chatInput.click();
  await chatInput.fill('Hello! This is a test message.');
  await page.screenshot({ path: 'test-results/visual-audit/chat-test-02-message-typed.png', fullPage: true });

  console.log('4. Attempting to send message...');
  // 🔥 Use data-testid for stable selectors
  let sendButton = page.getByTestId('chat-send-button');

  // Fallback to generic selector if data-testid not found
  if (!(await sendButton.isVisible().catch(() => false))) {
    console.log('   data-testid not found, using fallback selector');
    const sendArea = page.locator('form, .chat-input, [class*="input"]').last();
    sendButton = sendArea.locator('button').last();
  }

  if (await sendButton.isVisible().catch(() => false)) {
    const isEnabled = await sendButton.isEnabled().catch(() => false);
    console.log(`   Send button visible: true, enabled: ${isEnabled}`);

    if (isEnabled) {
      await sendButton.click();
      console.log('   Clicked send button!');
    } else {
      console.log('   Send button disabled, trying Enter key...');
      await chatInput.press('Enter');
    }
  } else {
    console.log('   No send button found, trying Enter key...');
    await chatInput.press('Enter');
  }

  await page.waitForTimeout(5000);
  await page.screenshot({ path: 'test-results/visual-audit/chat-test-03-after-send.png', fullPage: true });

  // Check if message appeared in chat
  const messages = page.locator('[class*="message"], [class*="bubble"]');
  const messageCount = await messages.count();
  console.log(`5. Messages in chat: ${messageCount}`);

  console.log('Test complete!');
});
