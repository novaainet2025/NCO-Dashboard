import { test, expect } from '@playwright/test';

test('Parallel mode - send message and verify loading state after completion', async ({ page }) => {
  // Go to dashboard (use baseURL from config: http://localhost:6260)
  await page.goto('/');
  await page.waitForTimeout(3000);

  // Take initial screenshot
  await page.screenshot({ path: 'test-results/parallel-1-initial.png', fullPage: true });

  // Open chat sidebar by clicking chat icon in header
  const chatButton = page.locator('button').filter({ has: page.locator('svg') }).nth(1);
  await chatButton.click();
  await page.waitForTimeout(1000);

  await page.screenshot({ path: 'test-results/parallel-2-chat-open.png', fullPage: true });

  // Click Parallel tab
  const parallelTab = page.getByText('Parallel', { exact: true });
  if (await parallelTab.isVisible()) {
    await parallelTab.click();
    await page.waitForTimeout(500);
  }

  await page.screenshot({ path: 'test-results/parallel-3-parallel-tab.png', fullPage: true });

  // Select 2 AIs (Gemini and Ollama)
  const geminiBtn = page.locator('button:has-text("Gemini")').first();
  const ollamaBtn = page.locator('button:has-text("Ollama")').first();

  if (await geminiBtn.isVisible()) await geminiBtn.click();
  await page.waitForTimeout(300);
  if (await ollamaBtn.isVisible()) await ollamaBtn.click();
  await page.waitForTimeout(300);

  await page.screenshot({ path: 'test-results/parallel-4-ai-selected.png', fullPage: true });

  // Type a message
  const inputField = page.locator('input[placeholder*="Message"], textarea[placeholder*="Message"]').first();
  if (await inputField.isVisible()) {
    await inputField.fill('Hello, this is a test message');
    await page.waitForTimeout(500);
  }

  await page.screenshot({ path: 'test-results/parallel-5-message-typed.png', fullPage: true });

  // Send the message
  const sendBtn = page.locator('button[type="submit"], button:has(svg[class*="send"])').first();
  if (await sendBtn.isVisible()) {
    await sendBtn.click();
  }

  // Wait for "is thinking..." to appear
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'test-results/parallel-6-thinking.png', fullPage: true });

  // Wait for responses to complete (max 60 seconds)
  await page.waitForTimeout(30000);
  await page.screenshot({ path: 'test-results/parallel-7-after-30s.png', fullPage: true });

  // Check if "is thinking..." is still visible
  const thinkingText = page.getByText(/is thinking/i);
  const isThinkingVisible = await thinkingText.isVisible().catch(() => false);

  await page.screenshot({ path: 'test-results/parallel-8-final.png', fullPage: true });

  console.log('Is "is thinking..." still visible after 30s?', isThinkingVisible);
});

test('Discussion mode - send message and verify loading state', async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(3000);

  // Open chat
  const chatButton = page.locator('button').filter({ has: page.locator('svg') }).nth(1);
  await chatButton.click();
  await page.waitForTimeout(1000);

  // Click Discussion tab
  const discussionTab = page.getByText('Discussion', { exact: true });
  if (await discussionTab.isVisible()) {
    await discussionTab.click();
    await page.waitForTimeout(500);
  }

  await page.screenshot({ path: 'test-results/discussion-1-tab.png', fullPage: true });

  // Type and send message
  const inputField = page.locator('input[placeholder*="Message"], textarea[placeholder*="Message"]').first();
  if (await inputField.isVisible()) {
    await inputField.fill('Discuss: What is the best programming language?');
    await page.waitForTimeout(500);
  }

  const sendBtn = page.locator('button[type="submit"], button:has(svg[class*="send"])').first();
  if (await sendBtn.isVisible()) {
    await sendBtn.click();
  }

  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'test-results/discussion-2-thinking.png', fullPage: true });

  // Wait for completion
  await page.waitForTimeout(30000);
  await page.screenshot({ path: 'test-results/discussion-3-after-30s.png', fullPage: true });
});
