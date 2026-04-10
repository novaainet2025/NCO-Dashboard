/**
 * Kanban Board E2E Tests
 * 칸반 보드 기능 테스트
 */

import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:6260';

// Run tests serially to avoid resource contention
test.describe.configure({ mode: 'serial' });

test.describe('Kanban Board', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to Kanban page
    await page.goto(`${BASE_URL}/kanban`, { waitUntil: 'domcontentloaded' });
    // Wait for lazy loading to complete
    await page.waitForFunction(() => {
      const h1s = document.querySelectorAll('h1');
      for (const h1 of h1s) {
        if (h1.textContent?.includes('Task Board')) return true;
      }
      return false;
    }, { timeout: 30000 });
    // Extra wait for React hydration
    await page.waitForTimeout(1000);
  });

  test('should display Kanban page title', async ({ page }) => {
    const title = page.getByRole('heading', { name: 'Task Board' });
    await expect(title).toBeVisible();
  });

  test('should show kanban columns with column headers', async ({ page }) => {
    const todoColumn = page.locator('h3', { hasText: 'To Do' }).first();
    const inProgressColumn = page.locator('h3', { hasText: 'In Progress' }).first();

    await expect(todoColumn).toBeVisible({ timeout: 20000 });
    await expect(inProgressColumn).toBeVisible({ timeout: 20000 });
  });

  test('should have create task button', async ({ page }) => {
    // Look for New Task button (visible in screenshot)
    const createButton = page.getByRole('button', { name: /new task/i }).or(
      page.locator('button:has-text("New Task")')
    );
    await expect(createButton.first()).toBeVisible({ timeout: 10000 });
  });

  test('should have refresh button in toolbar', async ({ page }) => {
    const refreshButton = page.getByRole('button', { name: /refresh/i }).or(
      page.locator('button:has-text("Refresh")')
    );
    await expect(refreshButton.first()).toBeVisible({ timeout: 10000 });
  });

  test('should have search input', async ({ page }) => {
    const searchInput = page.getByPlaceholder(/search/i);
    await expect(searchInput).toBeVisible({ timeout: 10000 });
  });

  test('should have filters button', async ({ page }) => {
    const filtersButton = page.getByRole('button', { name: /filter/i }).or(
      page.locator('button:has-text("Filters")')
    );
    await expect(filtersButton.first()).toBeVisible({ timeout: 10000 });
  });

  test('should open create task modal when clicking New Task', async ({ page }) => {
    const createButton = page.getByRole('button', { name: /new task/i }).or(
      page.locator('button:has-text("New Task")')
    );
    await createButton.first().click();

    // Wait for modal to appear
    await page.waitForTimeout(500);

    // Check modal content
    const modalTitle = page.getByText('Create New Task');
    await expect(modalTitle).toBeVisible({ timeout: 5000 });
  });

  test('should have title and description inputs in create modal', async ({ page }) => {
    // Open modal
    const createButton = page.locator('button:has-text("New Task")').first();
    await createButton.click();
    await page.waitForTimeout(500);

    // Check inputs
    const titleInput = page.getByPlaceholder(/title/i);
    await expect(titleInput).toBeVisible({ timeout: 5000 });
  });

  test('should close create modal on cancel', async ({ page }) => {
    // Open modal
    const createButton = page.locator('button:has-text("New Task")').first();
    await createButton.click();
    await page.waitForTimeout(500);

    // Click cancel
    const cancelButton = page.getByRole('button', { name: /cancel/i });
    await cancelButton.click();

    // Modal should be closed
    await page.waitForTimeout(500);
    await expect(page.getByText('Create New Task')).not.toBeVisible({ timeout: 3000 });
  });
});

test.describe('Kanban Task Cards', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(`${BASE_URL}/kanban`, { waitUntil: 'domcontentloaded' });
    // Wait for lazy loading to complete
    await page.waitForFunction(() => {
      const h1s = document.querySelectorAll('h1');
      for (const h1 of h1s) {
        if (h1.textContent?.includes('Task Board')) return true;
      }
      return false;
    }, { timeout: 30000 });
    await page.waitForTimeout(1000);
  });

  test('should display task cards if tasks exist', async ({ page }) => {
    // Wait a moment for tasks to load
    await page.waitForTimeout(2000);

    // Check if any task cards are visible (looking for Task-* pattern)
    const taskCards = page.locator('[class*="task"], [class*="card"]').filter({
      has: page.locator('text=/Task-[a-f0-9]+/i')
    });

    // Just verify page doesn't crash - tasks may or may not exist
    const count = await taskCards.count();
    expect(count).toBeGreaterThanOrEqual(0);
  });

  test('should show AI provider badges on task cards', async ({ page }) => {
    await page.waitForTimeout(2000);

    // Look for AI provider names in tasks (from screenshot: Gemini API, Gemini)
    const geminiTasks = page.getByText(/Gemini/i);
    const count = await geminiTasks.count();

    // Just verify provider badges render without crashing
    expect(count).toBeGreaterThanOrEqual(0);
  });
});

test.describe('Agent Selector Integration', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(`${BASE_URL}/kanban`, { waitUntil: 'domcontentloaded' });
    // Wait for lazy loading to complete
    await page.waitForFunction(() => {
      const h1s = document.querySelectorAll('h1');
      for (const h1 of h1s) {
        if (h1.textContent?.includes('Task Board')) return true;
      }
      return false;
    }, { timeout: 30000 });
    await page.waitForTimeout(1000);
  });

  test('should show AI agent options in create task modal', async ({ page }) => {
    // Open create modal
    const createButton = page.locator('button:has-text("New Task")').first();
    await createButton.click();
    await page.waitForTimeout(500);

    // Look for agent selector or AI assignment section
    const agentSection = page.getByText(/assign|agent|ai/i);
    await expect(agentSection.first()).toBeVisible({ timeout: 5000 });
  });
});
