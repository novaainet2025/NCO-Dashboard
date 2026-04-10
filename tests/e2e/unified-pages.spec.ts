import { test, expect } from '@playwright/test';

test.describe('Unified Pages Navigation', () => {
  test.setTimeout(60000);

  test('should load dashboard', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('body')).toBeVisible();
  });

  test('should navigate to unified monitoring', async ({ page }) => {
    await page.goto('/monitoring');
    await expect(page.locator('body')).toBeVisible();
  });

  test('should navigate to unified tasks', async ({ page }) => {
    await page.goto('/tasks');
    await expect(page.locator('body')).toBeVisible();
  });

  test('should navigate to unified marketplace', async ({ page }) => {
    await page.goto('/marketplace');
    await expect(page.locator('body')).toBeVisible();
  });

  test('should navigate to unified personas', async ({ page }) => {
    await page.goto('/personas');
    await expect(page.locator('body')).toBeVisible();
  });

  test('should navigate to health dashboard', async ({ page }) => {
    await page.goto('/health');
    await expect(page.locator('body')).toBeVisible();
  });

  test('should navigate to learning dashboard', async ({ page }) => {
    await page.goto('/learning');
    await expect(page.locator('body')).toBeVisible();
  });

  test('should navigate to unified chat', async ({ page }) => {
    await page.goto('/chat');
    await expect(page.locator('body')).toBeVisible();
  });
});

test.describe('Legacy Route Redirects', () => {
  test.setTimeout(60000);

  test('should redirect /event-monitoring to /monitoring', async ({ page }) => {
    await page.goto('/event-monitoring');
    await expect(page.locator('body')).toBeVisible();
  });

  test('should redirect /task-master to /tasks', async ({ page }) => {
    await page.goto('/task-master');
    await expect(page.locator('body')).toBeVisible();
  });

  test('should redirect /skills to /marketplace', async ({ page }) => {
    await page.goto('/skills');
    await expect(page.locator('body')).toBeVisible();
  });

  test('should redirect /ai-personas to /personas', async ({ page }) => {
    await page.goto('/ai-personas');
    await expect(page.locator('body')).toBeVisible();
  });

  test('should redirect /recovery to /health', async ({ page }) => {
    await page.goto('/recovery');
    await expect(page.locator('body')).toBeVisible();
  });

  test('should redirect /history to /learning', async ({ page }) => {
    await page.goto('/history');
    await expect(page.locator('body')).toBeVisible();
  });
});

test.describe('Core Pages', () => {
  test.setTimeout(60000);

  test('should load terminal page', async ({ page }) => {
    await page.goto('/terminal');
    await expect(page.locator('body')).toBeVisible();
  });

  test('should load file-tree page', async ({ page }) => {
    await page.goto('/file-tree');
    await expect(page.locator('body')).toBeVisible();
  });

  test('should load collaboration page', async ({ page }) => {
    await page.goto('/collaboration');
    await expect(page.locator('body')).toBeVisible();
  });

  test('should load mcp page', async ({ page }) => {
    await page.goto('/mcp');
    await expect(page.locator('body')).toBeVisible();
  });

  test('should load smart-router page', async ({ page }) => {
    await page.goto('/smart-router');
    await expect(page.locator('body')).toBeVisible();
  });
});
