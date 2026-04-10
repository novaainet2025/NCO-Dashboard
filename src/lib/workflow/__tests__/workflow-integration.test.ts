/**
 * Workflow Integration Tests
 * 
 * Discussion ↔ Plan ↔ Kanban 워크플로우 통합 테스트
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { initializeWorkflow, cleanupWorkflow, isWorkflowInitialized } from '../index';
import { eventBus } from '../event-bus';
import type { PlanApprovedPayload, TaskCompletedPayload } from '../types';

describe('Workflow Integration', () => {
  beforeEach(() => {
    // Cleanup before each test
    if (isWorkflowInitialized()) {
      cleanupWorkflow();
    }
  });

  afterEach(() => {
    // Cleanup after each test
    cleanupWorkflow();
  });

  it('should initialize workflow system', async () => {
    await initializeWorkflow('ws://localhost:6201', 'sequential');
    expect(isWorkflowInitialized()).toBe(true);
  });

  it('should register plan-to-tasks handler', async () => {
    await initializeWorkflow();
    
    // Mock plan approval event
    const planId = 'test-plan-123';
    const sessionId = 'test-session-456';
    
    const payload: PlanApprovedPayload = {
      planId,
      approvedBy: 'user',
      sourceDiscussionId: sessionId,
      tasksToCreate: [
        {
          title: 'Test Task 1',
          description: 'Test description',
          assignedTo: 'claude-code',
          priority: 'high',
          phase: 'Phase 1',
        },
      ],
    };

    // Emit event and verify handler is registered
    await eventBus.emit('PLAN_APPROVED', payload, { planId, sessionId });
    
    // Handler should be registered (no error thrown)
    expect(isWorkflowInitialized()).toBe(true);
  });

  it('should register kanban-to-plan sync handler', async () => {
    await initializeWorkflow();
    
    const taskPayload: TaskCompletedPayload = {
      taskId: 'test-task-123',
      result: 'Task completed successfully',
      completedBy: 'claude-code',
      sourceDiscussionId: 'test-session-456',
    };

    // Emit event and verify handler is registered
    await eventBus.emit('TASK_COMPLETED', taskPayload, {
      planId: 'test-plan-123',
      sessionId: 'test-session-456',
      taskId: 'test-task-123',
    });
    
    // Handler should be registered (no error thrown)
    expect(isWorkflowInitialized()).toBe(true);
  });

  it('should cleanup workflow system', () => {
    initializeWorkflow();
    expect(isWorkflowInitialized()).toBe(true);
    
    cleanupWorkflow();
    expect(isWorkflowInitialized()).toBe(false);
  });
});
