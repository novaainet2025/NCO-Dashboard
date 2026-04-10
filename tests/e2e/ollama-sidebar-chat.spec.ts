import { test, expect } from '@playwright/test';

test.describe('Ollama Sidebar Chat File Access Test', () => {
  test('should test Ollama file access in sidebar chat', async ({ page }) => {
    // Navigate to Dashboard
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(3000);

    // Take initial screenshot
    await page.screenshot({
      path: 'test-results/ollama-sidebar-01-dashboard.png',
      fullPage: true
    });

    // Click on chat icon in the header to open sidebar
    const chatButton = page.locator('[aria-label*="chat" i], button:has(svg[class*="message" i])').first();
    if (await chatButton.isVisible()) {
      await chatButton.click();
      await page.waitForTimeout(1000);
    } else {
      // Try finding chat button by icon type
      const chatIcon = page.locator('button').filter({ has: page.locator('svg') }).nth(1);
      if (await chatIcon.isVisible()) {
        await chatIcon.click();
        await page.waitForTimeout(1000);
      }
    }

    // Take screenshot with chat panel open
    await page.screenshot({
      path: 'test-results/ollama-sidebar-02-chat-open.png',
      fullPage: true
    });

    // Look for Individual chat mode or AI selector
    const ollamaButton = page.locator('button:has-text("Ollama"), button:has-text("ollama")').first();
    if (await ollamaButton.isVisible()) {
      await ollamaButton.click();
      await page.waitForTimeout(500);
      console.log('Selected Ollama AI');
    } else {
      console.log('Ollama button not found - checking current AI');
    }

    // Take screenshot after selecting Ollama
    await page.screenshot({
      path: 'test-results/ollama-sidebar-03-ollama-selected.png',
      fullPage: true
    });

    // Find chat input field
    const chatInput = page.locator('input[placeholder*="Message" i], input[type="text"], textarea').first();

    if (await chatInput.isVisible()) {
      // Type a file read request
      await chatInput.fill('Read the file /mnt/d/NCO-Dashboard/package.json and tell me the project name and version');

      await page.screenshot({
        path: 'test-results/ollama-sidebar-04-input-filled.png',
        fullPage: true
      });

      // Submit the message
      const sendButton = page.locator('button:has(svg), button[type="submit"]').filter({ hasText: /send/i }).first();
      if (await sendButton.isVisible()) {
        await sendButton.click();
      } else {
        await chatInput.press('Enter');
      }

      // Wait for response
      await page.waitForTimeout(20000); // 20 seconds for Ollama response

      // Take screenshot of response
      await page.screenshot({
        path: 'test-results/ollama-sidebar-05-response.png',
        fullPage: true
      });

      // Check if response contains expected values
      const pageContent = await page.content();
      console.log('Response contains nco-dashboard:', pageContent.includes('nco-dashboard'));
      console.log('Response contains 2.0.0:', pageContent.includes('2.0.0'));
      console.log('Response contains version:', pageContent.toLowerCase().includes('version'));

      // Verify response quality
      const responseArea = page.locator('.prose, [class*="message"], [class*="bubble"]').last();
      if (await responseArea.isVisible()) {
        const responseText = await responseArea.textContent();
        console.log('Response text preview:', responseText?.substring(0, 200));
      }
    } else {
      console.log('Chat input not found');
    }

    // Final screenshot
    await page.screenshot({
      path: 'test-results/ollama-sidebar-06-final.png',
      fullPage: true
    });
  });

  test('should test URL recognition in sidebar chat', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(3000);

    // Navigate to File Tree page and get a file path
    await page.goto('/file-tree');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(3000);

    await page.screenshot({
      path: 'test-results/ollama-sidebar-07-file-tree.png',
      fullPage: true
    });

    // Open chat
    const chatButton = page.locator('button').filter({ has: page.locator('svg') }).nth(1);
    if (await chatButton.isVisible()) {
      await chatButton.click();
      await page.waitForTimeout(1000);
    }

    // Test URL mention
    const chatInput = page.locator('input[placeholder*="Message" i], input[type="text"], textarea').first();
    if (await chatInput.isVisible()) {
      await chatInput.fill('What is at http://localhost:6260/file-tree page?');
      await chatInput.press('Enter');
      await page.waitForTimeout(15000);
    }

    await page.screenshot({
      path: 'test-results/ollama-sidebar-08-url-response.png',
      fullPage: true
    });
  });
});
