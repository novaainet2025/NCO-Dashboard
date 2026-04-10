import { test, expect } from '@playwright/test';

test.describe('Dashboard Verification', () => {
  test('Dashboard Input Verification', async ({ page }) => {
    await page.goto('http://localhost:6260/dashboard');
    
    await expect(page.getByText('Loading panel...')).toBeHidden();

    const chatInput = page.getByTestId('chat-input');
    await expect(chatInput).toBeVisible({ timeout: 10000 });

    await chatInput.fill('Hello World');
    await expect(chatInput).toHaveValue('Hello World');

    const copyButton = page.getByRole('button', { name: 'Copy All' });
    
    const sendButton = page.getByTestId('chat-send-button').or(page.getByRole('button').filter({ hasText: 'Send' }));
    await expect(sendButton).toBeEnabled();
    await sendButton.click();

    await expect(page.getByText('Hello World')).toBeVisible();

    await expect(copyButton).toBeVisible();
  });
});

test.describe('WebDownloader Verification', () => {
  test('WebDownloader Iframe and SecurityError Verification', async ({ page }) => {
    await page.goto('http://localhost:6260/web-downloader');

    const consoleErrors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    await page.waitForTimeout(2000);

    const iframe = page.getByTestId('verification-iframe');
    await expect(iframe).toBeVisible();

    const securityErrors = consoleErrors.filter(err => err.includes('SecurityError'));
    expect(securityErrors, `Found SecurityErrors: ${securityErrors.join('\n')}`).toHaveLength(0);
  });
});
