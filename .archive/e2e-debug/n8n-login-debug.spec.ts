import { test, expect } from '@playwright/test';

test.describe('n8n Login Button Debug', () => {
  test('Debug login button click behavior', async ({ page }) => {
    // Enable console logging
    page.on('console', (msg) => console.log('BROWSER:', msg.text()));
    page.on('pageerror', (err) => console.log('PAGE ERROR:', err.message));

    // Track all network requests
    page.on('request', (req) => {
      if (req.url().includes('n8n') || req.url().includes('login') || req.url().includes('rest')) {
        console.log('REQUEST:', req.method(), req.url());
      }
    });
    page.on('response', (res) => {
      if (res.url().includes('n8n') || res.url().includes('login') || res.url().includes('rest')) {
        console.log('RESPONSE:', res.status(), res.url());
      }
    });

    await page.goto('/n8n');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    console.log('=== Step 1: Initial page loaded ===');
    await page.screenshot({ path: 'temp-ing/debug-login-1-initial.png', fullPage: true });

    // Find and click n8n login button
    const loginBtn = page.locator('button:has-text("n8n 로그인")');
    const loginBtnCount = await loginBtn.count();
    console.log('Login button count:', loginBtnCount);

    if (loginBtnCount > 0) {
      await loginBtn.click();
      await page.waitForTimeout(1000);

      console.log('=== Step 2: Login dialog should be open ===');
      await page.screenshot({ path: 'temp-ing/debug-login-2-dialog.png', fullPage: true });

      // Check dialog is visible
      const dialog = page.locator('[role="dialog"]');
      const dialogVisible = await dialog.isVisible();
      console.log('Dialog visible:', dialogVisible);

      // Check input fields
      const emailInput = page.locator('input#email');
      const passwordInput = page.locator('input#password');

      const emailVisible = await emailInput.isVisible();
      const passwordVisible = await passwordInput.isVisible();
      console.log('Email input visible:', emailVisible);
      console.log('Password input visible:', passwordVisible);

      if (emailVisible && passwordVisible) {
        // Fill credentials
        await emailInput.fill('admin@example.com');
        await passwordInput.fill('password123');
        await page.waitForTimeout(500);

        console.log('=== Step 3: Credentials filled ===');
        await page.screenshot({ path: 'temp-ing/debug-login-3-filled.png', fullPage: true });

        // Find submit button
        const submitBtn = page.locator('button[type="submit"]:has-text("로그인")');
        const submitBtnCount = await submitBtn.count();
        console.log('Submit button count:', submitBtnCount);

        if (submitBtnCount > 0) {
          const isDisabled = await submitBtn.isDisabled();
          console.log('Submit button disabled:', isDisabled);

          // Click and wait for response
          console.log('=== Step 4: Clicking login button ===');

          // Use Promise.race to handle both success and timeout
          const clickPromise = submitBtn.click();
          const responsePromise = page
            .waitForResponse(
              (resp) => resp.url().includes('/n8n-api/rest/login') || resp.url().includes('5678'),
              { timeout: 10000 }
            )
            .catch(() => null);

          await clickPromise;
          const response = await responsePromise;

          if (response) {
            console.log('=== Got API Response ===');
            console.log('Status:', response.status());
            console.log('URL:', response.url());
            const body = await response.text().catch(() => 'Could not read body');
            console.log('Body:', body.substring(0, 200));
          } else {
            console.log('=== No API Response received (timeout) ===');
          }

          await page.waitForTimeout(2000);
          console.log('=== Step 5: After button click ===');
          await page.screenshot({ path: 'temp-ing/debug-login-4-after-click.png', fullPage: true });

          // Check for error message
          const errorMsg = page.locator('text=로그인 실패');
          const hasError = (await errorMsg.count()) > 0;
          console.log('Error message shown:', hasError);
        } else {
          console.log('ERROR: Submit button not found');
        }
      } else {
        console.log('ERROR: Input fields not visible');
      }
    } else {
      console.log('Login button not visible - might be already logged in');
    }
  });
});
