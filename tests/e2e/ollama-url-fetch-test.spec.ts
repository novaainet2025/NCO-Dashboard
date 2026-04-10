import { test, expect } from '@playwright/test';

test.describe('Ollama URL Fetch Test', () => {
  test('should test Ollama URL fetching in sidebar chat', async ({ page }) => {
    // Navigate to Dashboard
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(3000);

    // Screenshot: Initial dashboard
    await page.screenshot({
      path: 'test-results/ollama-url-01-dashboard.png',
      fullPage: true
    });

    // Click chat button in header (message icon)
    const chatButtons = await page.locator('button').all();
    for (const btn of chatButtons) {
      const hasMessageIcon = await btn.locator('svg').count() > 0;
      if (hasMessageIcon) {
        const btnText = await btn.textContent();
        // Skip buttons with text
        if (!btnText || btnText.trim() === '') {
          await btn.click();
          await page.waitForTimeout(500);
          break;
        }
      }
    }

    // Wait for chat panel
    await page.waitForTimeout(1000);

    // Screenshot: Chat panel open
    await page.screenshot({
      path: 'test-results/ollama-url-02-chat-open.png',
      fullPage: true
    });

    // Select Ollama
    const ollamaBtn = page.locator('button:has-text("Ollama"), button:has-text("ollama")').first();
    if (await ollamaBtn.isVisible()) {
      await ollamaBtn.click();
      await page.waitForTimeout(500);
    }

    // Screenshot: Ollama selected
    await page.screenshot({
      path: 'test-results/ollama-url-03-ollama-selected.png',
      fullPage: true
    });

    // Type URL fetch request
    const chatInput = page.locator('input[placeholder*="Message" i], input[type="text"]').last();
    if (await chatInput.isVisible()) {
      await chatInput.fill('http://localhost:6260/api/health 에서 데이터를 가져와서 대시보드 상태를 분석해줘');

      // Screenshot: Input filled
      await page.screenshot({
        path: 'test-results/ollama-url-04-input.png',
        fullPage: true
      });

      // Press Enter to send
      await chatInput.press('Enter');

      // Wait for response (up to 60 seconds)
      await page.waitForTimeout(30000);

      // Screenshot: Response
      await page.screenshot({
        path: 'test-results/ollama-url-05-response.png',
        fullPage: true
      });

      // Check if response contains health-related keywords
      const pageContent = await page.content();
      const hasHealthInfo = pageContent.toLowerCase().includes('health') ||
                           pageContent.toLowerCase().includes('status') ||
                           pageContent.toLowerCase().includes('healthy') ||
                           pageContent.toLowerCase().includes('api');

      console.log('Response contains health info:', hasHealthInfo);
      console.log('Contains "healthy":', pageContent.toLowerCase().includes('healthy'));
      console.log('Contains "status":', pageContent.toLowerCase().includes('status'));
    }

    // Final screenshot
    await page.screenshot({
      path: 'test-results/ollama-url-06-final.png',
      fullPage: true
    });
  });

  test('should verify file read still works', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(3000);

    // Open chat
    const chatButtons = await page.locator('button').all();
    for (const btn of chatButtons) {
      const hasIcon = await btn.locator('svg').count() > 0;
      const btnText = await btn.textContent();
      if (hasIcon && (!btnText || btnText.trim() === '')) {
        await btn.click();
        await page.waitForTimeout(500);
        break;
      }
    }

    await page.waitForTimeout(1000);

    // Select Ollama
    const ollamaBtn = page.locator('button:has-text("Ollama"), button:has-text("ollama")').first();
    if (await ollamaBtn.isVisible()) {
      await ollamaBtn.click();
      await page.waitForTimeout(500);
    }

    // Type file read request
    const chatInput = page.locator('input[placeholder*="Message" i], input[type="text"]').last();
    if (await chatInput.isVisible()) {
      await chatInput.fill('/mnt/d/NCO-Dashboard/package.json 파일을 읽고 프로젝트 이름과 버전을 알려줘');
      await chatInput.press('Enter');

      // Wait for response
      await page.waitForTimeout(25000);

      // Screenshot
      await page.screenshot({
        path: 'test-results/ollama-url-07-file-read.png',
        fullPage: true
      });

      // Check response
      const pageContent = await page.content();
      console.log('Contains "nco-dashboard":', pageContent.toLowerCase().includes('nco-dashboard'));
      console.log('Contains "2.0.0":', pageContent.includes('2.0.0'));
    }
  });
});
