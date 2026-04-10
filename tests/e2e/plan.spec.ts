import { test, expect } from '@playwright/test';

test('Plan page basic flow', async ({ page }) => {
  await page.goto('http://localhost:6260/plan', { waitUntil: 'networkidle' });

  await expect(page.getByRole('heading', { name: 'Plan' })).toBeVisible();

  await page.getByRole('button', { name: 'New Plan' }).click();
  await expect(page.getByRole('heading', { name: 'New Plan' })).toBeVisible();

  await page.getByLabel('Title').fill('Plan E2E - Workspace');
  await page.getByLabel('Workspace').fill('e2e-workspace');
  await page.getByLabel('Session ID').fill('session-e2e');
  await page.getByLabel('Session Name').fill('Plan Validation');
  await page.getByLabel('Spec').fill('Verify plan creation and task sync.');

  const kanbanSource = page.getByRole('button', { name: 'kanban' });
  if (await kanbanSource.isVisible()) {
    await kanbanSource.click();
  }

  const taskCheckbox = page.locator('input[type="checkbox"]').first();
  if (await taskCheckbox.isVisible()) {
    await taskCheckbox.check();
  }

  await page.getByRole('button', { name: 'Save' }).click();

  await expect(page.getByText('Plan E2E - Workspace')).toBeVisible();

  const syncButton = page.getByRole('button', { name: 'Sync' });
  await syncButton.click();

  await page.getByRole('combobox', { name: 'Sort tasks' }).selectOption('title');
  await page.getByRole('combobox', { name: 'Sort tasks' }).selectOption('recent');

  await page.getByRole('combobox', { name: 'Workspace filter' }).selectOption('e2e-workspace');
});
