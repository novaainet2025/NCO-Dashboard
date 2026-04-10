import { useState, useEffect, useRef } from 'react';
import { ncoWebSocket, type WebSocketEvent } from '@/lib/nco-websocket';

export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'failed' | 'blocked';

export function useTaskStatus(taskIds: string[]) {
  const [taskStatuses, setTaskStatuses] = useState<Record<string, TaskStatus>>({});
  const subscribedIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!taskIds.length) return;

    // Connect if not connected
    if (!ncoWebSocket.isConnected()) {
      ncoWebSocket.connect();
    }

    const handleEvent = (event: WebSocketEvent) => {
      if (!event.taskId || !taskIds.includes(event.taskId)) return;

      let status: TaskStatus | null = null;
      
      switch (event.type) {
        case 'task_start':
        case 'task_progress':
          status = 'in_progress';
          break;
        case 'task_complete':
          status = 'completed';
          break;
        case 'task_failed':
          status = 'failed';
          break;
      }

      if (status) {
        setTaskStatuses(prev => ({
          ...prev,
          [event.taskId!]: status!
        }));
      }
    };

    // Subscribe to global event handlers
    const cleanupMap = [
      ncoWebSocket.on('task_start', handleEvent),
      ncoWebSocket.on('task_progress', handleEvent),
      ncoWebSocket.on('task_complete', handleEvent),
      ncoWebSocket.on('task_failed', handleEvent)
    ];

    // Subscribe to specific tasks that we haven't subscribed to yet
    taskIds.forEach(id => {
      if (!subscribedIdsRef.current.has(id)) {
        ncoWebSocket.subscribeToTask(id, 'auto');
        subscribedIdsRef.current.add(id);
      }
    });

    return () => {
      // Cleanup event listeners
      cleanupMap.forEach(cleanup => cleanup());
      
      // We generally don't unsubscribe from tasks immediately to prevent thrashing
      // if the user just switched tabs or views briefly.
      // But for correctness in this hook:
      taskIds.forEach(id => {
        if (subscribedIdsRef.current.has(id)) {
          ncoWebSocket.unsubscribeFromTask(id);
          subscribedIdsRef.current.delete(id);
        }
      });
    };
  }, [JSON.stringify(taskIds)]); // Use stringified array to avoid deep equality issues

  return taskStatuses;
}
