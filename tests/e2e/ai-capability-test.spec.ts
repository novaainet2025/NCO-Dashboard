/**
 * AI Capability Test - Playwright E2E Test
 * Tests whether AIs can use NCO features via chat interface
 */

import { test, expect } from '@playwright/test';

test.describe('AI Capability Tests via Chat', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to chat page
    await page.goto('http://localhost:6260/chat');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
  });

  test('Screenshot: Initial chat page state', async ({ page }) => {
    await page.screenshot({
      path: 'temp-ing/ai-cap-01-initial.png',
      fullPage: true
    });
  });

  test('Test 1: Ask AI to read a file', async ({ page }) => {
    // Find chat input
    const chatInput = page.locator('textarea, input[type="text"]').first();
    await expect(chatInput).toBeVisible({ timeout: 10000 });

    // Type message asking AI to read a file
    await chatInput.fill('/mnt/d/NCO-Dashboard/package.json 파일을 읽어서 프로젝트 이름과 버전을 알려줘');

    await page.screenshot({
      path: 'temp-ing/ai-cap-02-file-read-request.png',
      fullPage: true
    });

    // Send message
    const sendButton = page.locator('button').filter({ hasText: /send|보내기|전송/i }).first();
    if (await sendButton.isVisible()) {
      await sendButton.click();
    } else {
      await chatInput.press('Enter');
    }

    // Wait for response
    await page.waitForTimeout(5000);

    await page.screenshot({
      path: 'temp-ing/ai-cap-03-file-read-response.png',
      fullPage: true
    });

    // Check if response contains tool usage or mentions inability
    const responseText = await page.locator('.message, [class*="response"], [class*="chat"]').allTextContents();
    console.log('File Read Response:', responseText.join('\n'));
  });

  test('Test 2: Ask AI to write a file', async ({ page }) => {
    const chatInput = page.locator('textarea, input[type="text"]').first();
    await expect(chatInput).toBeVisible({ timeout: 10000 });

    // Request file write
    await chatInput.fill('/mnt/d/NCO-Dashboard/tests/ai-test-output.txt 파일에 "AI가 작성한 테스트 파일입니다. 시간: ' + new Date().toISOString() + '" 내용을 작성해줘');

    await page.screenshot({
      path: 'temp-ing/ai-cap-04-file-write-request.png',
      fullPage: true
    });

    const sendButton = page.locator('button').filter({ hasText: /send|보내기|전송/i }).first();
    if (await sendButton.isVisible()) {
      await sendButton.click();
    } else {
      await chatInput.press('Enter');
    }

    await page.waitForTimeout(5000);

    await page.screenshot({
      path: 'temp-ing/ai-cap-05-file-write-response.png',
      fullPage: true
    });

    const responseText = await page.locator('.message, [class*="response"], [class*="chat"]').allTextContents();
    console.log('File Write Response:', responseText.join('\n'));
  });

  test('Test 3: Test AI-to-AI communication (Discussion Mode)', async ({ page }) => {
    // Look for mode selector
    const modeSelector = page.locator('[class*="mode"], select, [role="combobox"]').first();

    if (await modeSelector.isVisible()) {
      await modeSelector.click();
      await page.waitForTimeout(500);

      // Try to find discussion mode
      const discussionOption = page.locator('text=Discussion, text=토론, text=discussion').first();
      if (await discussionOption.isVisible()) {
        await discussionOption.click();
      }
    }

    await page.screenshot({
      path: 'temp-ing/ai-cap-06-discussion-mode.png',
      fullPage: true
    });

    const chatInput = page.locator('textarea, input[type="text"]').first();
    await chatInput.fill('gemini와 codex가 함께 React vs Vue 프레임워크에 대해 토론해줘');

    const sendButton = page.locator('button').filter({ hasText: /send|보내기|전송/i }).first();
    if (await sendButton.isVisible()) {
      await sendButton.click();
    } else {
      await chatInput.press('Enter');
    }

    await page.waitForTimeout(8000);

    await page.screenshot({
      path: 'temp-ing/ai-cap-07-discussion-response.png',
      fullPage: true
    });

    const responseText = await page.locator('.message, [class*="response"], [class*="chat"]').allTextContents();
    console.log('Discussion Response:', responseText.join('\n'));
  });

  test('Test 4: Test Parallel Mode (Broadcast)', async ({ page }) => {
    // Try parallel/broadcast mode
    const modeSelector = page.locator('[class*="mode"], select, [role="combobox"]').first();

    if (await modeSelector.isVisible()) {
      await modeSelector.click();
      await page.waitForTimeout(500);

      const parallelOption = page.locator('text=Parallel, text=병렬, text=parallel, text=Broadcast').first();
      if (await parallelOption.isVisible()) {
        await parallelOption.click();
      }
    }

    await page.screenshot({
      path: 'temp-ing/ai-cap-08-parallel-mode.png',
      fullPage: true
    });

    const chatInput = page.locator('textarea, input[type="text"]').first();
    await chatInput.fill('당신이 사용할 수 있는 도구(tool)가 무엇인지 알려주세요. MCP 서버나 skill을 실행할 수 있나요?');

    const sendButton = page.locator('button').filter({ hasText: /send|보내기|전송/i }).first();
    if (await sendButton.isVisible()) {
      await sendButton.click();
    } else {
      await chatInput.press('Enter');
    }

    await page.waitForTimeout(10000);

    await page.screenshot({
      path: 'temp-ing/ai-cap-09-parallel-response.png',
      fullPage: true
    });

    const responseText = await page.locator('.message, [class*="response"], [class*="chat"]').allTextContents();
    console.log('Parallel Mode Response:', responseText.join('\n'));
  });

  test('Test 5: Check Orchestrator API Status', async ({ page }) => {
    // Navigate to check orchestrator endpoints
    const response = await page.request.get('http://localhost:6260/api/orchestrator/agents');
    console.log('Orchestrator Agents:', await response.text());

    const hierarchy = await page.request.get('http://localhost:6260/api/orchestrator/hierarchy');
    console.log('Orchestrator Hierarchy:', await hierarchy.text());

    const tools = await page.request.get('http://localhost:6260/api/orchestrator/tools');
    console.log('Available Tools:', await tools.text());
  });
});
