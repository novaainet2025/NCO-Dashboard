/**
 * Ollama File Access Visual Test
 *
 * Captures screenshots of Ollama file access working in dashboard
 */

import { test, expect } from '@playwright/test';

test.describe('Ollama File Access Visual Check', () => {
  test.setTimeout(120000);

  test('send Ollama file read task and capture results', async ({ page }) => {
    // Navigate to chat interface
    await page.goto('http://localhost:6260/');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Take initial screenshot
    await page.screenshot({
      path: 'test-results/ollama-01-dashboard-home.png',
      fullPage: true,
    });

    // Navigate to AI Chat or Tasks page
    const chatLink = page
      .locator('a[href*="chat"], button:has-text("Chat"), [data-testid="chat"]')
      .first();
    if (await chatLink.isVisible()) {
      await chatLink.click();
      await page.waitForTimeout(1000);
    }

    await page.screenshot({
      path: 'test-results/ollama-02-chat-page.png',
      fullPage: true,
    });

    // Try to find and interact with AI selector or chat input
    const aiSelector = page.locator('select, [role="combobox"]').first();
    if (await aiSelector.isVisible()) {
      // Select Ollama if available
      const options = await aiSelector.locator('option').allTextContents();
      console.log('Available AI options:', options);

      if (options.some((o) => o.toLowerCase().includes('ollama'))) {
        await aiSelector.selectOption({
          label: options.find((o) => o.toLowerCase().includes('ollama')) || 'ollama',
        });
      }
    }

    await page.screenshot({
      path: 'test-results/ollama-03-ai-selected.png',
      fullPage: true,
    });

    // Find chat input and send file read request
    const chatInput = page.locator('textarea, input[type="text"]').first();
    if (await chatInput.isVisible()) {
      await chatInput.fill(
        'Read the file /mnt/d/NCO-Dashboard/package.json and tell me the name and version'
      );

      await page.screenshot({
        path: 'test-results/ollama-04-prompt-entered.png',
        fullPage: true,
      });

      // Find and click send button
      const sendButton = page
        .locator('button[type="submit"], button:has-text("Send"), button:has([class*="send"])')
        .first();
      if (await sendButton.isVisible()) {
        await sendButton.click();
      } else {
        await chatInput.press('Enter');
      }

      // Wait for response
      await page.waitForTimeout(15000);

      await page.screenshot({
        path: 'test-results/ollama-05-response-received.png',
        fullPage: true,
      });
    }

    // Navigate to Tasks page to see task history
    await page.goto('http://localhost:6260/tasks');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    await page.screenshot({
      path: 'test-results/ollama-06-tasks-page.png',
      fullPage: true,
    });

    // Navigate to Monitoring page
    await page.goto('http://localhost:6260/monitoring');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    await page.screenshot({
      path: 'test-results/ollama-07-monitoring-page.png',
      fullPage: true,
    });

    // Check Tool Usage Analytics
    await page.goto('http://localhost:6260/tasks?tab=analytics');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    await page.screenshot({
      path: 'test-results/ollama-08-analytics-page.png',
      fullPage: true,
    });

    console.log('Visual test completed. Check test-results/ for screenshots.');
  });

  test('verify Ollama in provider status', async ({ page }) => {
    // Check NCO status page
    await page.goto('http://localhost:6260/');
    await page.waitForLoadState('networkidle');

    // Look for provider status indicators
    const ollamaStatus = page.locator('text=ollama, [data-provider="ollama"]');

    await page.screenshot({
      path: 'test-results/ollama-09-provider-status.png',
      fullPage: true,
    });

    // Check queue status via API
    const response = await page.request.get('http://localhost:6200/api/queues');
    const queues = await response.json();
    console.log('Queue status:', JSON.stringify(queues, null, 2));

    expect(queues.ollama).toBeDefined();
  });
});
