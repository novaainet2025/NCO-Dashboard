/**
 * useSSEActivities Hook
 *
 * SSE listener for cross-tab and CLI-Dashboard activity synchronization.
 * Listens for 'commander_activity' events and updates the Activity Stream.
 *
 * @module hooks/useSSEActivities
 * @version 1.0.0
 */

import { useEffect, useRef } from 'react';
import { getActivityStream } from '@/lib/commander/activity-stream';

import { logger } from '@/lib/logger';
interface SSEActivityEvent {
  type: string;
  activity?: {
    id: string;
    timestamp: string | Date;
    type: string;
    role: string;
    worker: string;
    targetWorker?: string;
    title: string;
    description: string;
    metadata?: Record<string, unknown>;
    status?: string;
    progress?: number;
    duration?: number;
    sessionId?: string;
    workspaceId?: string;
  };
  source?: 'dashboard' | 'cli' | 'other';
  timestamp?: number;
}

/**
 * SSE Activities Hook
 *
 * Subscribes to the SSE stream and forwards external activities
 * to the Activity Stream singleton.
 */
export function useSSEActivities(): void {
  const eventSourceRef = useRef<EventSource | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const connect = () => {
      // Cleanup existing connection
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }

      try {
        const eventSource = new EventSource('/api/realtime/stream');
        eventSourceRef.current = eventSource;

        eventSource.onopen = () => {
          logger.info('[useSSEActivities] Connected to SSE stream');
        };

        // Listen for commander_activity events
        eventSource.addEventListener('commander_activity', (event: MessageEvent) => {
          try {
            const data: SSEActivityEvent = JSON.parse(event.data);

            // Only process if from external source (not this dashboard tab)
            if (data.source !== 'dashboard' && data.activity) {
              const activityStream = getActivityStream();
               
              activityStream.receiveFromWebSocket({
                type: 'commander_activity',
                activity: {
                  ...data.activity,
                  timestamp: new Date(data.activity.timestamp),
                } as any,
              });
              logger.info('[useSSEActivities] Received activity from:', data.source, data.activity.title);
            }
          } catch (error) {
            logger.error('[useSSEActivities] Failed to parse activity:', error);
          }
        });

        // Listen for generic message events
        eventSource.onmessage = (event: MessageEvent) => {
          try {
            const data = JSON.parse(event.data);
            if (data.type === 'commander_activity' && data.source !== 'dashboard') {
              const activityStream = getActivityStream();
              activityStream.receiveFromWebSocket(data);
            }
          } catch {
            // Ignore non-JSON messages
          }
        };

        eventSource.onerror = (error) => {
          logger.warn('[useSSEActivities] SSE connection error:', error);
          eventSource.close();

          // Reconnect after 3 seconds
          reconnectTimeoutRef.current = setTimeout(() => {
            logger.info('[useSSEActivities] Attempting to reconnect...');
            connect();
          }, 3000);
        };
      } catch (error) {
        logger.error('[useSSEActivities] Failed to connect to SSE:', error);

        // Retry connection
        reconnectTimeoutRef.current = setTimeout(connect, 5000);
      }
    };

    // Initial connection
    connect();

    // Cleanup on unmount
    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
        reconnectTimeoutRef.current = null;
      }
    };
  }, []);
}

export default useSSEActivities;
