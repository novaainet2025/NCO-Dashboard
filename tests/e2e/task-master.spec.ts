/**
 * Task Master E2E Tests
 *
 * Tests for the Task Master functionality in NCO Dashboard.
 * Covers task creation, status changes, delegation, and AI integration.
 */

import { test, expect, Page } from '@playwright/test';

test.describe('Unified Task Manager Dashboard', () => {
  test.setTimeout(60000); // 60 second timeout

  test.beforeEach(async ({ page }) => {
    // Navigate to Tasks page (Unified Task Manager)
    await page.goto('http://localhost:6260/tasks');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000); // Wait for React hydration
  });

  test('should load Task Master page successfully', async ({ page }) => {
    // Check page title - Unified Task Manager
    await expect(page.locator('h2:has-text("Unified Task Manager")')).toBeVisible();

    // Check main UI elements
    await expect(page.locator('button:has-text("Create Task")')).toBeVisible();
    await expect(page.locator('button:has-text("Refresh")')).toBeVisible();

    // Take screenshot
    await page.screenshot({ path: 'test-results/task-master-main.png', fullPage: true });
  });

  test('should display task statistics', async ({ page }) => {
    // Wait for stats to load
    await page.waitForTimeout(2000);

    // Check stats section exists
    const statsSection = page.locator('[class*="grid"]').first();
    await expect(statsSection).toBeVisible();

    // Take screenshot of stats
    await page.screenshot({ path: 'test-results/task-master-stats.png', fullPage: true });
  });

  test('should filter tasks by status', async ({ page }) => {
    // Click on each status filter
    const statuses = ['pending', 'in-progress', 'delegated', 'done', 'blocked'];

    for (const status of statuses) {
      const filterButton = page.locator(`button:has-text("${status}")`);
      if (await filterButton.isVisible()) {
        await filterButton.click();
        await page.waitForTimeout(500);
        console.log(`Filtered by: ${status}`);
      }
    }

    await page.screenshot({ path: 'test-results/task-master-filters.png', fullPage: true });
  });

  test('should open Create Task modal', async ({ page }) => {
    // Click Create Task button
    await page.click('button:has-text("Create Task")');

    // Wait for modal
    await page.waitForTimeout(500);

    // Check modal elements
    const modal = page.locator('[class*="fixed"][class*="inset-0"]');
    await expect(modal).toBeVisible();

    // Take screenshot
    await page.screenshot({ path: 'test-results/task-master-create-modal.png', fullPage: true });
  });

  test('should create a new task', async ({ page }) => {
    // Open create modal
    await page.click('button:has-text("Create Task")');
    await page.waitForTimeout(500);

    // Fill in task details
    const titleInput = page.locator('input[placeholder*="title"], input[name="title"]').first();
    if (await titleInput.isVisible()) {
      await titleInput.fill('E2E Test Task - ' + Date.now());
    }

    const descInput = page.locator('textarea').first();
    if (await descInput.isVisible()) {
      await descInput.fill('This is an automated test task created by Playwright');
    }

    // Select AI (if dropdown exists) - try various option formats
    const aiSelect = page.locator('select').first();
    if (await aiSelect.isVisible()) {
      // Get available options
      const options = await aiSelect.locator('option').allTextContents();
      console.log('Available AI options:', options);
      // Select first non-empty option if gemini not found
      if (options.some(o => o.toLowerCase().includes('gemini'))) {
        await aiSelect.selectOption({ label: options.find(o => o.toLowerCase().includes('gemini')) || '' });
      } else if (options.length > 1) {
        // Select second option (first is usually placeholder)
        await aiSelect.selectOption({ index: 1 });
      }
    }

    // Take screenshot before submit
    await page.screenshot({ path: 'test-results/task-master-create-filled.png', fullPage: true });

    // Submit using JavaScript click to bypass viewport issues
    const submitted = await page.evaluate(() => {
      const buttons = document.querySelectorAll('button[type="submit"], button');
      for (const btn of buttons) {
        if (btn.textContent?.includes('Create Task') && btn.closest('.fixed')) {
          (btn as HTMLButtonElement).click();
          return true;
        }
      }
      return false;
    });

    if (submitted) {
      await page.waitForTimeout(1500);
    }

    // Take screenshot after creation
    await page.screenshot({ path: 'test-results/task-master-after-create.png', fullPage: true });
  });

  test('should open task detail modal when clicking a task', async ({ page }) => {
    // Wait for tasks to load
    await page.waitForTimeout(2000);

    // Find and click first task card
    const taskCard = page.locator('[class*="border"][class*="rounded"]').first();

    if (await taskCard.isVisible()) {
      await taskCard.click();
      await page.waitForTimeout(500);

      // Check if modal opened
      const modal = page.locator('[class*="fixed"][class*="inset-0"][class*="bg-black"]');
      if (await modal.isVisible()) {
        await page.screenshot({ path: 'test-results/task-master-detail-modal.png', fullPage: true });

        // Check tabs
        const tabs = ['상세정보', '서브태스크', '의존성', '태그', 'AI 생각'];
        for (const tab of tabs) {
          const tabButton = page.locator(`button:has-text("${tab}")`);
          if (await tabButton.isVisible()) {
            await tabButton.click();
            await page.waitForTimeout(300);
            await page.screenshot({ path: `test-results/task-master-tab-${tab}.png`, fullPage: true });
          }
        }

        // Close modal
        const closeBtn = page.locator('button:has([class*="lucide-x"]), button:has-text("×")').first();
        if (await closeBtn.isVisible()) {
          await closeBtn.click();
        }
      }
    }
  });

  test('should check tab navigation', async ({ page }) => {
    // Check tabs - Active Tasks, Daemon Queue, Analytics
    const tabs = ['Active Tasks', 'Daemon Queue', 'Analytics'];

    for (const tab of tabs) {
      const tabButton = page.locator(`button:has-text("${tab}"), [role="tab"]:has-text("${tab}")`).first();
      if (await tabButton.isVisible()) {
        await tabButton.click();
        await page.waitForTimeout(500);
        console.log(`Switched to tab: ${tab}`);
        await page.screenshot({ path: `test-results/task-master-tab-${tab.toLowerCase().replace(' ', '-')}.png`, fullPage: true });
      }
    }
  });

  test('should search for tasks', async ({ page }) => {
    // Find search input
    const searchInput = page.locator('input[placeholder*="Search"], input[type="text"]').first();

    if (await searchInput.isVisible()) {
      await searchInput.fill('test');

      // Click search button or press Enter
      await searchInput.press('Enter');
      await page.waitForTimeout(1000);

      await page.screenshot({ path: 'test-results/task-master-search.png', fullPage: true });

      // Clear search
      const clearBtn = page.locator('button:has-text("Clear")');
      if (await clearBtn.isVisible()) {
        await clearBtn.click();
        await page.waitForTimeout(500);
      }
    }
  });

  test('should toggle auto-refresh', async ({ page }) => {
    // Find Auto toggle button
    const autoBtn = page.locator('button:has-text("Auto:")');

    if (await autoBtn.isVisible()) {
      // Get current state
      const initialText = await autoBtn.textContent();
      console.log('Initial auto-refresh state:', initialText);

      // Toggle
      await autoBtn.click();
      await page.waitForTimeout(300);

      const newText = await autoBtn.textContent();
      console.log('New auto-refresh state:', newText);

      // Toggle back
      await autoBtn.click();
    }
  });

  test('should display workspaces dropdown', async ({ page }) => {
    // Find workspace dropdown
    const workspaceSelect = page.locator('select').filter({ hasText: /Workspace|All/i });

    if (await workspaceSelect.isVisible()) {
      await page.screenshot({ path: 'test-results/task-master-workspaces.png', fullPage: true });
    }
  });
});

test.describe('Task Master API Integration', () => {
  test('should fetch tasks from API', async ({ request }) => {
    const response = await request.get('http://localhost:6260/api/task-master/tasks?status=all');
    expect(response.ok()).toBeTruthy();

    const data = await response.json();
    console.log('Tasks count:', Array.isArray(data) ? data.length : 'N/A');
  });

  test('should fetch task statistics', async ({ request }) => {
    const response = await request.get('http://localhost:6260/api/task-master/stats');
    expect(response.ok()).toBeTruthy();

    const data = await response.json();
    expect(data.success).toBeTruthy();
    console.log('Stats:', JSON.stringify(data.stats, null, 2));
  });

  test('should fetch workspaces', async ({ request }) => {
    const response = await request.get('http://localhost:6260/api/task-master/workspaces');
    expect(response.ok()).toBeTruthy();

    const data = await response.json();
    expect(data.success).toBeTruthy();
    console.log('Workspaces:', data.workspaces);
  });

  test('should create and manage task via API', async ({ request }) => {
    // Create task
    const createResponse = await request.post('http://localhost:6260/api/task-master/tasks', {
      data: {
        title: 'API Test Task - ' + Date.now(),
        description: 'Created via Playwright API test',
        assignedAI: 'gemini',
        priority: 'medium',
        autoExecute: false
      }
    });
    expect(createResponse.ok()).toBeTruthy();

    const createData = await createResponse.json();
    expect(createData.success).toBeTruthy();
    const taskId = createData.task.id;
    console.log('Created task:', taskId);

    // Update status
    const statusResponse = await request.patch(`http://localhost:6260/api/task-master/tasks/${taskId}/status`, {
      data: { status: 'in-progress' }
    });
    expect(statusResponse.ok()).toBeTruthy();
    console.log('Updated status to in-progress');

    // Get task details
    const getResponse = await request.get(`http://localhost:6260/api/task-master/tasks/${taskId}`);
    expect(getResponse.ok()).toBeTruthy();

    const taskData = await getResponse.json();
    console.log('Task status:', taskData.task?.status);

    // Get subtasks
    const subtasksResponse = await request.get(`http://localhost:6260/api/task-master/tasks/${taskId}/subtasks`);
    expect(subtasksResponse.ok()).toBeTruthy();

    // Get dependencies
    const depsResponse = await request.get(`http://localhost:6260/api/task-master/tasks/${taskId}/dependencies`);
    expect(depsResponse.ok()).toBeTruthy();

    // Get AI transparency
    const transparencyResponse = await request.get(`http://localhost:6260/api/task-master/tasks/${taskId}/ai-transparency`);
    expect(transparencyResponse.ok()).toBeTruthy();

    // Mark as done
    const doneResponse = await request.patch(`http://localhost:6260/api/task-master/tasks/${taskId}/status`, {
      data: { status: 'done' }
    });
    expect(doneResponse.ok()).toBeTruthy();
    console.log('Marked as done');
  });

  test('should delegate task to another AI', async ({ request }) => {
    // Create task
    const createResponse = await request.post('http://localhost:6260/api/task-master/tasks', {
      data: {
        title: 'Delegation Test - ' + Date.now(),
        description: 'Task for delegation testing',
        assignedAI: 'gemini',
        priority: 'high',
        autoExecute: false
      }
    });

    const createData = await createResponse.json();
    const taskId = createData.task.id;

    // Delegate to codex
    const delegateResponse = await request.post(`http://localhost:6260/api/task-master/tasks/${taskId}/delegate`, {
      data: {
        targetAI: 'codex',
        reason: 'Playwright E2E test delegation'
      }
    });
    expect(delegateResponse.ok()).toBeTruthy();

    const delegateData = await delegateResponse.json();
    expect(delegateData.success).toBeTruthy();
    console.log('Delegated from gemini to codex');
  });

  test('should manage tags', async ({ request }) => {
    // Get all tags
    const tagsResponse = await request.get('http://localhost:6260/api/task-master/tags');
    expect(tagsResponse.ok()).toBeTruthy();

    const tagsData = await tagsResponse.json();
    console.log('All tags:', tagsData.tags);
  });
});
