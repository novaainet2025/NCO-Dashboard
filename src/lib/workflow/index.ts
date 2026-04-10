/**
 * Workflow System Integration
 *
 * Discussion ↔ Plan ↔ Kanban 전체 워크플로우 통합
 * 모든 핸들러 등록 및 초기화
 */

import { registerDiscussionToPlanHandler } from './handlers/discussion-to-plan';
import { registerPlanToTasksHandler } from './handlers/plan-to-tasks';
import { registerKanbanToPlanSyncHandlers } from './handlers/kanban-to-plan-sync';
import { registerPhaseSyncHandlers } from './handlers/phase-sync';
import { getSyncManager } from './realtime-sync';

import { taskLogger } from '../logger';
let isInitialized = false;
const unsubscribers: Array<() => void> = [];

/**
 * Initialize workflow system
 */
export async function initializeWorkflow(
  wsUrl?: string,
  syncMode: 'parallel' | 'sequential' | 'single' = 'sequential'
): Promise<void> {
  if (isInitialized) {
    taskLogger.warn('[Workflow] Already initialized');
    return;
  }

  taskLogger.info('[Workflow] Initializing workflow system...');

  // Register event handlers
  const unsubscribe0 = registerDiscussionToPlanHandler();
  const unsubscribe1 = registerPlanToTasksHandler();
  const unsubscribe2 = registerKanbanToPlanSyncHandlers();
  const unsubscribe3 = registerPhaseSyncHandlers();

  unsubscribers.push(unsubscribe0, unsubscribe1, unsubscribe2, unsubscribe3);

  // Initialize real-time sync manager
  try {
    const syncManager = getSyncManager(wsUrl, syncMode);
    await syncManager.connect();
    taskLogger.info('[Workflow] Real-time sync manager connected');
  } catch (error) {
    taskLogger.warn('[Workflow] Failed to connect sync manager:', error);
    // Continue without real-time sync
  }

  isInitialized = true;
  taskLogger.info('[Workflow] Workflow system initialized');
}

/**
 * Cleanup workflow system
 */
export function cleanupWorkflow(): void {
  if (!isInitialized) {
    return;
  }

  taskLogger.info('[Workflow] Cleaning up workflow system...');

  // Unsubscribe all handlers
  unsubscribers.forEach(unsub => unsub());
  unsubscribers.length = 0;

  // Disconnect sync manager
  const syncManager = getSyncManager();
  syncManager.disconnect();

  isInitialized = false;
  taskLogger.info('[Workflow] Workflow system cleaned up');
}

/**
 * Check if workflow is initialized
 */
export function isWorkflowInitialized(): boolean {
  return isInitialized;
}

// NOTE: Auto-initialization removed for performance optimization
// Workflow is now initialized lazily in App.tsx useEffect to avoid blocking initial render
// This saves ~1-2s on initial page load
