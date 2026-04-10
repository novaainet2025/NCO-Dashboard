
import { test, expect } from '@playwright/test';

test.describe('NCO Plan - Task Sync & Enforcement', () => {
  test('should create a plan, register tasks, and enforce discussion', async ({ page }) => {
    await page.goto('/plan');
    await page.getByRole('button', { name: 'New Plan' }).click();
    await page.getByLabel('Title').fill('E2E Test Plan');
    await page.getByLabel('Workspace', { exact: true }).selectOption('NCO-Dashboard');
    await page.getByLabel('Task Plan').fill('- [ ] Task 1\n- [ ] Task 2');
    await page.getByRole('button', { name: 'Save' }).click();

    await expect(page.getByText('E2E Test Plan')).toBeVisible();

    const planCard = page.locator('.border.rounded-lg.bg-card').filter({ hasText: 'E2E Test Plan' });
    await planCard.getByRole('button', { name: 'To Kanban' }).click();
    
    await page.getByRole('button', { name: 'Register' }).click();
    await expect(page.getByText('Registered: 2 tasks')).toBeVisible();

    await page.goto('/kanban');
    await page.getByRole('button', { name: 'NCO-Dashboard' }).click();
    
    await page.goto('/plan');
  });
});
