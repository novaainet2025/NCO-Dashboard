import { useEffect } from 'react';
import { ncoWebSocket, WebSocketEvent } from '@/lib/nco-websocket';
import { useKanbanStore } from './useKanbanStore';
import { wsLogger } from '@/lib/logger';

export function useKanbanWebSocket() {
  const { updateTask } = useKanbanStore();

  useEffect(() => {
    ncoWebSocket.connect();

    const handleTaskUpdate = (event: WebSocketEvent) => {
      if (!event.taskId) return;

      wsLogger.debug(`[KanbanWebSocket] Received event: ${event.type} for task ${event.taskId}`);

      switch (event.type) {
        case 'task_complete':
          if (event.result) {
            updateTask(event.taskId, { 
              status: 'completed', 
              result: typeof event.result === 'string' ? event.result : JSON.stringify(event.result),
              progress: 100 
            });
          }
          break;
        case 'task_failed':
          updateTask(event.taskId, { 
            status: 'blocked', 
            error: event.error || 'Unknown error' 
          });
          break;
        case 'task_progress':
          if (typeof event.progress === 'number') {
            updateTask(event.taskId, { progress: event.progress });
          }
          break;
        case 'task_start':
          updateTask(event.taskId, { 
            status: 'in_progress',
            metadata: {
              _autoExecuteAttempted: true 
            }
          });
          break;
      }
    };

    const unsubComplete = ncoWebSocket.on('task_complete', handleTaskUpdate);
    const unsubFailed = ncoWebSocket.on('task_failed', handleTaskUpdate);
    const unsubProgress = ncoWebSocket.on('task_progress', handleTaskUpdate);
    const unsubStart = ncoWebSocket.on('task_start', handleTaskUpdate);

    return () => {
      unsubComplete();
      unsubFailed();
      unsubProgress();
      unsubStart();
    };
  }, [updateTask]);
}
