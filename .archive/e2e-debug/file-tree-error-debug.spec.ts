/**
 * Debug file tree page error
 */

import { test } from '@playwright/test';

test('capture file tree page errors', async ({ page }) => {
  const errors: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(msg.text());
    }
  });

  page.on('pageerror', (error) => {
    errors.push(error.message);
  });

  await page.goto('/file-tree');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(3000);

  console.log('Errors:', errors);
});
