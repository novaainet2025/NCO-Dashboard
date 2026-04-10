import { test, expect } from '@playwright/test';

// Note: Uses baseURL from playwright.config.ts (http://localhost:6260)

test('check Terminal page', async ({ page }) => {
  await page.goto('/terminal');
  await page.waitForTimeout(3000);
  await page.screenshot({ path: '/tmp/nco-terminal-page.png', fullPage: true });
  console.log('Terminal page captured');
});

test('check File Tree page', async ({ page }) => {
  await page.goto('/file-tree');
  await page.waitForTimeout(3000);
  await page.screenshot({ path: '/tmp/nco-filetree-page.png', fullPage: true });
  console.log('File Tree page captured');
});

test('check Task Master page', async ({ page }) => {
  await page.goto('/task-master');
  await page.waitForTimeout(3000);
  await page.screenshot({ path: '/tmp/nco-taskmaster-page.png', fullPage: true });
  console.log('Task Master page captured');
});
