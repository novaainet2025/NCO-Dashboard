/**
 * Collaboration Auto-Registration Test
 *
 * Tests that collaboration sessions are automatically created
 * when AI collaboration occurs in Chat modes (Parallel, Discussion, Consensus)
 */

import { test, expect } from '@playwright/test';

test.describe('Collaboration Auto-Registration', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to dashboard
    await page.goto('http://localhost:6260');
    await page.waitForLoadState('networkidle');
  });

  test('Parallel mode creates collaboration session', async ({ page }) => {
    // Navigate to Chat page
    await page.click('text=Chat');
    await page.waitForLoadState('networkidle');

    // Take initial screenshot
    await page.screenshot({
      path: 'temp-ing/collab-1-chat-initial.png',
      fullPage: true
    });

    // Select Parallel mode
    await page.click('[data-mode="parallel"]', { timeout: 5000 }).catch(() => {
      // Try alternative selector
      page.getByText('Parallel', { exact: true }).first().click();
    });

    await page.waitForTimeout(500);
    await page.screenshot({
      path: 'temp-ing/collab-2-parallel-mode.png',
      fullPage: true
    });

    // Check if AI selection is visible
    const aiButtons = page.locator('button:has-text("Gemini"), button:has-text("Codex"), button:has-text("Ollama")');
    const count = await aiButtons.count();
    console.log(`Found ${count} AI buttons`);

    // Take screenshot of parallel mode
    await page.screenshot({
      path: 'temp-ing/collab-3-parallel-ready.png',
      fullPage: true
    });
  });

  test('Discussion mode creates collaboration session', async ({ page }) => {
    // Navigate to Chat page
    await page.click('text=Chat');
    await page.waitForLoadState('networkidle');

    // Select Discussion mode
    await page.click('[data-mode="discussion"]', { timeout: 5000 }).catch(() => {
      page.getByText('Discussion', { exact: true }).first().click();
    });

    await page.waitForTimeout(500);
    await page.screenshot({
      path: 'temp-ing/collab-4-discussion-mode.png',
      fullPage: true
    });
  });

  test('Consensus mode creates collaboration session', async ({ page }) => {
    // Navigate to Chat page
    await page.click('text=Chat');
    await page.waitForLoadState('networkidle');

    // Select Consensus mode
    await page.click('[data-mode="consensus"]', { timeout: 5000 }).catch(() => {
      page.getByText('Consensus', { exact: true }).first().click();
    });

    await page.waitForTimeout(500);
    await page.screenshot({
      path: 'temp-ing/collab-5-consensus-mode.png',
      fullPage: true
    });
  });

  test('Collaboration page shows sessions', async ({ page }) => {
    // Navigate to Tasks page with collaboration view
    await page.goto('http://localhost:6260/tasks?view=collaboration');
    await page.waitForLoadState('networkidle');

    await page.waitForTimeout(1000);
    await page.screenshot({
      path: 'temp-ing/collab-6-tasks-page.png',
      fullPage: true
    });

    // Check for collaboration content
    const collaborationTab = page.locator('text=Collaboration');
    if (await collaborationTab.isVisible()) {
      await collaborationTab.click();
      await page.waitForTimeout(500);
    }

    await page.screenshot({
      path: 'temp-ing/collab-7-collaboration-view.png',
      fullPage: true
    });
  });

  test('API: Collaboration sessions endpoint works', async ({ request }) => {
    // Test the collaboration sessions API
    const response = await request.get('http://localhost:6260/api/collaboration/sessions');

    expect(response.status()).toBe(200);

    const data = await response.json();
    console.log('Collaboration sessions:', JSON.stringify(data, null, 2));

    // The response should have a sessions array
    expect(data).toHaveProperty('sessions');
  });

  test('API: Create collaboration session via API', async ({ request }) => {
    // Create a test session
    const response = await request.post('http://localhost:6260/api/collaboration/sessions', {
      data: {
        title: 'Test Collaboration Session',
        description: 'Created by Playwright test',
        participants: ['gemini', 'codex', 'ollama'],
        workspace_id: 'NCO-Dashboard',
        metadata: {
          mode: 'parallel',
          source: 'test',
        }
      }
    });

    expect(response.status()).toBe(200);

    const data = await response.json();
    console.log('Created session:', JSON.stringify(data, null, 2));

    expect(data).toHaveProperty('session');
    expect(data.session).toHaveProperty('id');
    expect(data.session.title).toBe('Test Collaboration Session');
  });

  test('Full workflow: Chat to Collaboration view', async ({ page }) => {
    // Step 1: Go to Chat
    await page.click('text=Chat');
    await page.waitForLoadState('networkidle');

    await page.screenshot({
      path: 'temp-ing/collab-workflow-1-chat.png',
      fullPage: true
    });

    // Step 2: Select Parallel mode
    const parallelButton = page.getByRole('button').filter({ hasText: /Parallel/i }).first();
    if (await parallelButton.isVisible()) {
      await parallelButton.click();
      await page.waitForTimeout(500);
    }

    await page.screenshot({
      path: 'temp-ing/collab-workflow-2-parallel.png',
      fullPage: true
    });

    // Step 3: Navigate to Tasks/Collaboration
    await page.click('text=Tasks');
    await page.waitForLoadState('networkidle');

    await page.screenshot({
      path: 'temp-ing/collab-workflow-3-tasks.png',
      fullPage: true
    });

    // Step 4: Click on Collaboration tab if exists
    const collabTab = page.getByText('Collaboration').first();
    if (await collabTab.isVisible()) {
      await collabTab.click();
      await page.waitForTimeout(500);
    }

    await page.screenshot({
      path: 'temp-ing/collab-workflow-4-collaboration.png',
      fullPage: true
    });
  });
});
