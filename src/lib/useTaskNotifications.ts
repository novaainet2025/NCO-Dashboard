import { Check } from 'lucide-react';

import { useEffect, useCallback } from 'react';
import { onTaskCompleted, onTaskFailed, onTaskCreated } from './sse';
import { useToast } from '@/components/common/Toast';

/**
 * Auto-checkpoint utility function
 * Creates a checkpoint when a task is completed successfully
 */
async function createAutoCheckpoint(data: {
  taskId?: string;
  taskName?: string;
  ai?: string;
}): Promise<void> {
  try {
    // Check if auto-checkpoint is enabled
    const settingsRes = await fetch('/api/checkpoints/settings');
    const settingsData = await settingsRes.json();

    if (!settingsData.success || !settingsData.settings?.autoCheckpoint) {
      // [REMOVED] console.log('[AutoCheckpoint] Auto-checkpoint is disabled');
      return;
    }

    // Check if there are any changes to commit
    const statusRes = await fetch('/api/checkpoints/status');
    const statusData = await statusRes.json();

    if (!statusData.success || !statusData.status?.hasChanges) {
      // [REMOVED] console.log('[AutoCheckpoint] No changes to checkpoint');
      return;
    }

    // Create the checkpoint via queue (for conflict prevention)
    const taskName = data.taskName || data.taskId || 'Unknown task';
    const aiName = data.ai || 'unknown';

    const response = await fetch('/api/checkpoints/queue', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        taskId: data.taskId,
        provider: aiName,
        message: `Auto-checkpoint: ${taskName} (${aiName})`,
        tags: ['auto', 'task-complete', aiName]
      })
    });

    const result = await response.json();
    if (result.success) {
      // [REMOVED] console.log(`[AutoCheckpoint] Queued auto-checkpoint for task: ${taskName}`);
    } else {
      // [REMOVED] console.error('[AutoCheckpoint] Failed to queue:', result.error);
    }
  } catch (err) {
    // [REMOVED] console.error('[AutoCheckpoint] Error creating auto-checkpoint:', err);
  }
}

/**
 * Hook to show toast notifications for task events via SSE
 *
 * Usage:
 * ```tsx
 * function App() {
 *   useTaskNotifications();
 *   // ... rest of app
 * }
 * ```
 */
export function useTaskNotifications() {
  const { success, error, info } = useToast();

  // Memoize handlers with stable function references
  const handleCompleted = useCallback((data: any) => {
    const taskName = data.task_name || data.task_id;
    const ai = data.ai || 'unknown';

    success(
      `✅ Task completed by ${ai}: ${truncate(taskName, 50)}`,
      4000
    );

    // Trigger auto-checkpoint on task completion
    createAutoCheckpoint({
      taskId: data.task_id,
      taskName: taskName,
      ai: ai
    });
  }, [success]);

  const handleFailed = useCallback((data: any) => {
    const taskName = data.task_name || data.task_id;
    const ai = data.ai || 'unknown';
    const errorMsg = data.error_message || 'Unknown error';

    error(
      `❌ Task failed (${ai}): ${truncate(taskName, 30)} - ${truncate(errorMsg, 50)}`,
      5000
    );
  }, [error]);

  const handleCreated = useCallback((data: any) => {
    const taskName = data.task_name || data.task_id;
    const ai = data.ai || 'unknown';

    // Only show for async tasks (not every sync message)
    if (data.task_id && data.task_id.startsWith('task_')) {
      info(
        `🚀 New task created for ${ai}: ${truncate(taskName, 50)}`,
        3000
      );
    }
  }, [info]);

  useEffect(() => {
    const unsubscribeCompleted = onTaskCompleted(handleCompleted);
    const unsubscribeFailed = onTaskFailed(handleFailed);
    const unsubscribeCreated = onTaskCreated(handleCreated);

    return () => {
      unsubscribeCompleted();
      unsubscribeFailed();
      unsubscribeCreated();
    };
  }, [handleCompleted, handleFailed, handleCreated]);
}

/**
 * Truncate string to max length with ellipsis
 */
function truncate(str: string, maxLength: number): string {
  if (str.length <= maxLength) return str;
  return str.slice(0, maxLength - 3) + '...';
}
