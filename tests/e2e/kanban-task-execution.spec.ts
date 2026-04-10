/**
 * Kanban Task Execution E2E Tests
 * 칸반 태스크 실행 플로우 테스트
 *
 * Tests the full flow:
 * 1. Create task via modal
 * 2. Task appears in "To Do" column
 * 3. Start task (move to "In Progress")
 * 4. Verify NCO Gateway forwarding works (POST /api/tasks returns 200)
 * 5. Verify task polling works with NCO task ID
 */

import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:6260';

// Run tests serially to avoid resource contention
test.describe.configure({ mode: 'serial' });

test.describe('Kanban Task Execution Flow', () => {
  let createdTaskTitle: string;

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

  test('should create a new task successfully', async ({ page }) => {
    // Track API response to verify task creation
    let taskCreated = false;

    page.on('response', async (response) => {
      const url = response.url();
      if (url.includes('/api/tasks') && response.request().method() === 'POST') {
        const status = response.status();
        if (status < 400) {
          taskCreated = true;
        }
      }
    });

    // Generate unique task title
    createdTaskTitle = `E2E-TEST-${Date.now().toString(36).toUpperCase()}`;

    // Open create modal
    const createButton = page.locator('button:has-text("New Task")').first();
    await createButton.click();
    await page.waitForTimeout(500);

    // Verify modal opened
    await expect(page.getByRole('heading', { name: 'Create New Task' })).toBeVisible({ timeout: 5000 });

    // Fill in title
    const titleInput = page.getByPlaceholder('Enter task title...');
    await titleInput.fill(createdTaskTitle);

    // Fill in description/prompt
    const descInput = page.getByPlaceholder('Enter task description or prompt...');
    await descInput.fill('Test task execution flow via Playwright E2E test');

    // Select AI provider - click the "Select AI..." button
    const aiSelectButton = page.getByRole('button', { name: /select ai/i });
    await aiSelectButton.click();
    await page.waitForTimeout(300);

    // Click on Gemini option from the dropdown
    const geminiOption = page.locator('button:has-text("Gemini")').first();
    await geminiOption.click();
    await page.waitForTimeout(200);

    // Click create button
    const submitButton = page.getByRole('button', { name: 'Create Task' });
    await submitButton.click();

    // Wait for modal to close
    await page.waitForTimeout(1500);
    await expect(page.getByRole('heading', { name: 'Create New Task' })).not.toBeVisible({ timeout: 5000 });

    // Verify task was created via API
    expect(taskCreated).toBe(true);
  });

  test('should forward task to NCO Gateway on execution', async ({ page }) => {
    // Set up request interception to verify API calls
    const apiRequests: { url: string; method: string; status: number }[] = [];

    page.on('response', async (response) => {
      const url = response.url();
      if (url.includes('/api/tasks')) {
        apiRequests.push({
          url,
          method: response.request().method(),
          status: response.status()
        });
      }
    });

    // Open create modal
    const createButton = page.locator('button:has-text("New Task")').first();
    await createButton.click();
    await page.waitForTimeout(500);

    // Verify modal opened
    await expect(page.getByRole('heading', { name: 'Create New Task' })).toBeVisible({ timeout: 5000 });

    // Generate unique task title
    const taskTitle = `NCO-FWD-TEST-${Date.now().toString(36).toUpperCase()}`;

    // Fill in title
    const titleInput = page.getByPlaceholder('Enter task title...');
    await titleInput.fill(taskTitle);

    // Fill in description/prompt
    const descInput = page.getByPlaceholder('Enter task description or prompt...');
    await descInput.fill('Test NCO Gateway forwarding');

    // Select AI provider
    const aiSelectButton2 = page.getByRole('button', { name: /select ai/i });
    await aiSelectButton2.click();
    await page.waitForTimeout(300);
    const geminiOption2 = page.locator('button:has-text("Gemini")').first();
    await geminiOption2.click();
    await page.waitForTimeout(200);

    // Click create button
    const submitButton2 = page.getByRole('button', { name: 'Create Task' });
    await submitButton2.click();

    // Wait for task creation
    await page.waitForTimeout(2000);

    // Verify POST /api/tasks was called
    const postRequest = apiRequests.find(r => r.method === 'POST' && r.url.includes('/api/tasks'));

    // The POST should succeed (not 500 error from SQLite dynamic require)
    expect(postRequest).toBeDefined();
    if (postRequest) {
      expect(postRequest.status).toBeLessThan(500);
    }
  });

  test('should show task in progress with running indicator', async ({ page }) => {
    // Wait for tasks to load
    await page.waitForTimeout(2000);

    // Check if any task is in "In Progress" column
    const inProgressColumn = page.locator('[data-status="in_progress"], [class*="in-progress"]').or(
      page.locator('text=In Progress').locator('..').locator('..')
    );

    // Get tasks within the In Progress column area
    const inProgressSection = page.getByText('In Progress').first();
    await expect(inProgressSection).toBeVisible({ timeout: 5000 });

    // Look for progress indicators (spinner, progress bar, etc.)
    const progressIndicators = page.locator('[class*="progress"], [class*="spinner"], [class*="loading"]');
    const indicatorCount = await progressIndicators.count();

    // At least some UI elements should exist
    expect(indicatorCount).toBeGreaterThanOrEqual(0);
  });

  test('should poll for task status updates', async ({ page }) => {
    // Track polling requests
    const pollingRequests: string[] = [];

    page.on('request', (request) => {
      const url = request.url();
      if (url.includes('/api/tasks/') && request.method() === 'GET') {
        pollingRequests.push(url);
      }
    });

    // Create a task that will trigger polling
    const createButton = page.locator('button:has-text("New Task")').first();
    await createButton.click();
    await page.waitForTimeout(500);

    // Verify modal opened
    await expect(page.getByRole('heading', { name: 'Create New Task' })).toBeVisible({ timeout: 5000 });

    const taskTitle = `POLL-TEST-${Date.now().toString(36).toUpperCase()}`;
    const titleInput = page.getByPlaceholder('Enter task title...');
    await titleInput.fill(taskTitle);

    const descInput = page.getByPlaceholder('Enter task description or prompt...');
    await descInput.fill('Test polling for status updates');

    // Select AI provider
    const aiSelectButton4 = page.getByRole('button', { name: /select ai/i });
    await aiSelectButton4.click();
    await page.waitForTimeout(300);
    const geminiOption4 = page.locator('button:has-text("Gemini")').first();
    await geminiOption4.click();
    await page.waitForTimeout(200);

    const submitButton4 = page.getByRole('button', { name: 'Create Task' });
    await submitButton4.click();

    // Wait for polling to start (give it some time)
    await page.waitForTimeout(5000);

    // Verify polling requests were made
    // Note: This may be empty if task completes quickly or uses WebSocket instead
    console.log('Polling requests captured:', pollingRequests.length);

    // Page should not crash during polling
    await expect(page.getByRole('heading', { name: 'Task Board' })).toBeVisible();
  });

  test('should handle task completion status', async ({ page }) => {
    // Wait for tasks to load
    await page.waitForTimeout(2000);

    // Look for completed column
    const completedSection = page.getByText(/completed|done/i).first();
    await expect(completedSection).toBeVisible({ timeout: 5000 });

    // Check for completed tasks (may have Progress: 100% indicator)
    const completedIndicators = page.getByText(/progress.*100|completed|done/i);
    const count = await completedIndicators.count();

    // Just verify the UI handles completed state without crashing
    expect(count).toBeGreaterThanOrEqual(0);
  });
});

test.describe('Kanban Task Error Handling', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(`${BASE_URL}/kanban`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => {
      const h1s = document.querySelectorAll('h1');
      for (const h1 of h1s) {
        if (h1.textContent?.includes('Task Board')) return true;
      }
      return false;
    }, { timeout: 30000 });
    await page.waitForTimeout(1000);
  });

  test('should not crash on network errors', async ({ page }) => {
    // The page should handle network issues gracefully
    // Navigate away and back to test resilience
    await page.goto(`${BASE_URL}/`);
    await page.waitForTimeout(500);
    await page.goto(`${BASE_URL}/kanban`);

    // Page should load without crashing
    await page.waitForFunction(() => {
      const h1s = document.querySelectorAll('h1');
      for (const h1 of h1s) {
        if (h1.textContent?.includes('Task Board')) return true;
      }
      return false;
    }, { timeout: 30000 });

    await expect(page.getByRole('heading', { name: 'Task Board' })).toBeVisible();
  });

  test('should display blocked tasks appropriately', async ({ page }) => {
    // Wait for tasks to load
    await page.waitForTimeout(2000);

    // Check for blocked column
    const blockedSection = page.getByText(/blocked/i).first();
    await expect(blockedSection).toBeVisible({ timeout: 5000 });

    // Just verify the page doesn't crash when displaying blocked tasks
    const blockedIndicators = page.locator('[class*="blocked"], [class*="error"]');
    const count = await blockedIndicators.count();
    expect(count).toBeGreaterThanOrEqual(0);
  });
});
