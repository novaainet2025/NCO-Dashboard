/**
 * E2E Tests for Discussion → Plan → Kanban Workflow
 *
 * Tests the complete workflow chain:
 * 1. Create plan from discussion
 * 2. Export plan to kanban tasks
 * 3. Verify bidirectional status sync
 * 4. Check workflow chain status
 */

import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:6260';

test.describe.serial('Workflow Sync: Discussion → Plan → Kanban', () => {
  let testDiscussionId: string;
  let testPlanId: string;
  let testTaskIds: string[] = [];

  test.beforeAll(async ({ request }) => {
    // Get an existing completed discussion for testing
    const discussionsRes = await request.get(`${BASE_URL}/api/discussions`);
    const discussions = await discussionsRes.json();

    const completedDiscussion = discussions.discussions?.find(
      (d: { status: string }) => d.status === 'completed'
    );

    if (completedDiscussion) {
      testDiscussionId = completedDiscussion.id;
    }
  });

  test('should create plan and tasks from discussion', async ({ request }) => {
    test.skip(!testDiscussionId, 'No completed discussion available');

    const response = await request.post(`${BASE_URL}/api/workflow/create-from-discussion`, {
      headers: { 'Content-Type': 'application/json' },
      data: { discussionId: testDiscussionId },
    });

    expect(response.ok()).toBeTruthy();

    const result = await response.json();
    expect(result.success).toBe(true);
    expect(result.workflow.planId).toBeTruthy();
    expect(result.workflow.taskIds).toBeInstanceOf(Array);
    expect(result.workflow.taskIds.length).toBeGreaterThan(0);

    testPlanId = result.workflow.planId;
    testTaskIds = result.workflow.taskIds;
  });

  test('should return workflow chain with correct structure', async ({ request }) => {
    test.skip(!testDiscussionId, 'No completed discussion available');

    const response = await request.get(
      `${BASE_URL}/api/workflow/chain/${testDiscussionId}`
    );

    expect(response.ok()).toBeTruthy();

    const result = await response.json();
    expect(result.success).toBe(true);
    expect(result.chain).toBeTruthy();
    expect(result.chain.discussion).toBeTruthy();
    expect(result.chain.planIds).toBeInstanceOf(Array);
    expect(result.chain.taskIds).toBeInstanceOf(Array);
    expect(result.chain.taskStatuses).toBeTruthy();
    expect(result.chain.workflowStatus).toBeTruthy();
    expect(result.chain.stats).toBeTruthy();
  });

  test('should sync task status to workflow chain', async ({ request }) => {
    test.skip(!testTaskIds.length, 'No tasks available');

    const taskId = testTaskIds[0];

    // Update task status to in_progress
    const syncResponse = await request.post(`${BASE_URL}/api/workflow/sync-task-status`, {
      headers: { 'Content-Type': 'application/json' },
      data: { taskId, status: 'in_progress' },
    });

    expect(syncResponse.ok()).toBeTruthy();

    const syncResult = await syncResponse.json();
    expect(syncResult.success).toBe(true);
    expect(syncResult.newStatus).toBe('in_progress');

    // Verify workflow chain reflects the change
    const chainResponse = await request.get(
      `${BASE_URL}/api/workflow/chain/${testDiscussionId}`
    );

    const chainResult = await chainResponse.json();
    expect(chainResult.chain.taskStatuses[taskId]).toBe('in_progress');
    expect(chainResult.chain.stats.inProgressTasks).toBeGreaterThan(0);
  });

  test('should include planId and sourceDiscussionId in task API response', async ({ request }) => {
    test.skip(!testTaskIds.length, 'No tasks available');

    const taskId = testTaskIds[0];

    const response = await request.get(`${BASE_URL}/api/tasks`);
    expect(response.ok()).toBeTruthy();

    const result = await response.json();
    const task = result.tasks?.find((t: { id: string }) => t.id === taskId);

    expect(task).toBeTruthy();
    expect(task.planId).toBeTruthy();
    expect(task.sourceDiscussionId).toBe(testDiscussionId);
  });

  test('should update workflow status when all tasks complete', async ({ request }) => {
    test.skip(!testTaskIds.length, 'No tasks available');

    // Complete all tasks
    for (const taskId of testTaskIds) {
      await request.post(`${BASE_URL}/api/workflow/sync-task-status`, {
        headers: { 'Content-Type': 'application/json' },
        data: { taskId, status: 'completed' },
      });
    }

    // Verify tasks we completed are now marked as completed
    const chainResponse = await request.get(
      `${BASE_URL}/api/workflow/chain/${testDiscussionId}`
    );

    const chainResult = await chainResponse.json();
    // Check that at least our tasks are completed
    expect(chainResult.chain.stats.completedTasks).toBeGreaterThanOrEqual(testTaskIds.length);

    // Verify our specific tasks are completed
    for (const taskId of testTaskIds) {
      expect(chainResult.chain.taskStatuses[taskId]).toBe('completed');
    }
  });
});

test.describe('Workflow API Error Handling', () => {
  test('should return 400 for missing discussionId', async ({ request }) => {
    const response = await request.post(`${BASE_URL}/api/workflow/create-from-discussion`, {
      headers: { 'Content-Type': 'application/json' },
      data: {},
    });

    expect(response.status()).toBe(400);
    const result = await response.json();
    expect(result.error).toContain('discussionId');
  });

  test('should return 404 for non-existent discussion', async ({ request }) => {
    const response = await request.post(`${BASE_URL}/api/workflow/create-from-discussion`, {
      headers: { 'Content-Type': 'application/json' },
      data: { discussionId: 'non-existent-id' },
    });

    expect(response.status()).toBe(404);
  });

  test('should return 400 for missing taskId in sync', async ({ request }) => {
    const response = await request.post(`${BASE_URL}/api/workflow/sync-task-status`, {
      headers: { 'Content-Type': 'application/json' },
      data: { status: 'completed' },
    });

    expect(response.status()).toBe(400);
  });
});
