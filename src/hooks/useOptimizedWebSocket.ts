/**
 * Optimized WebSocket Hook
 *
 * Selective subscription with debouncing and memoization
 * Reduces unnecessary re-renders from high-frequency WebSocket events
 *
 * @module hooks/useOptimizedWebSocket
 */

import { useEffect, useRef, useCallback, useState } from 'react';
import { ncoWebSocket, type WebSocketEvent, type WebSocketEventType } from '@/lib/nco-websocket';
import { useThrottle } from '@/lib/optimization/debounce';
import type { AIProvider } from '@/lib/nco-client';

export interface UseOptimizedWebSocketOptions {
  /** Event types to subscribe to */
  eventTypes: WebSocketEventType[];

  /** Optional task ID filter */
  taskId?: string;

  /** Optional AI provider filter */
  ai?: AIProvider;

  /** Throttle event handling (ms) */
  throttleMs?: number;

  /** Auto-connect on mount */
  autoConnect?: boolean;
}

export interface UseOptimizedWebSocketReturn {
  /** Last event received (throttled) */
  lastEvent: WebSocketEvent | null;

  /** Connection status */
  isConnected: boolean;

  /** Manually trigger connection */
  connect: () => void;

  /** Manually disconnect */
  disconnect: () => void;

  /** Subscribe to a specific task */
  subscribeToTask: (taskId: string, ai: AIProvider) => void;

  /** Unsubscribe from a task */
  unsubscribeFromTask: (taskId: string) => void;
}

/**
 * Optimized WebSocket Hook with Selective Subscriptions
 *
 * Features:
 * - Selective event subscription (only listen to specified events)
 * - Throttled event updates (reduce re-renders)
 * - Task-specific subscriptions
 * - Auto-cleanup on unmount
 */
export function useOptimizedWebSocket(
  onEvent: (event: WebSocketEvent) => void,
  options: UseOptimizedWebSocketOptions
): UseOptimizedWebSocketReturn {
  const {
    eventTypes,
    taskId,
    ai,
    throttleMs = 1000,
    autoConnect = true,
  } = options;

  const [lastEvent, setLastEvent] = useState<WebSocketEvent | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const eventHandlerRef = useRef(onEvent);
  const unsubscribersRef = useRef<(() => void)[]>([]);

  // Keep event handler ref up to date
  useEffect(() => {
    eventHandlerRef.current = onEvent;
  }, [onEvent]);

  // OPTIMIZED: Throttled event handler
  const handleEvent = useCallback((event: WebSocketEvent) => {
    // Apply filters
    if (taskId && event.taskId !== taskId) return;
    if (ai && event.ai !== ai) return;

    // Update state and call handler
    setLastEvent(event);
    eventHandlerRef.current(event);
  }, [taskId, ai]);

  const throttledHandleEvent = useThrottle(handleEvent, throttleMs);

  // Connect to WebSocket
  const connect = useCallback(() => {
    if (!ncoWebSocket.isConnected()) {
      ncoWebSocket.connect();
    }
  }, []);

  // Disconnect from WebSocket
  const disconnect = useCallback(() => {
    ncoWebSocket.disconnect();
  }, []);

  // Subscribe to task updates
  const subscribeToTask = useCallback((taskId: string, ai: AIProvider) => {
    ncoWebSocket.subscribeToTask(taskId, ai);
  }, []);

  // Unsubscribe from task updates
  const unsubscribeFromTask = useCallback((taskId: string) => {
    ncoWebSocket.unsubscribeFromTask(taskId);
  }, []);

  // Subscribe to WebSocket events
  useEffect(() => {
    // Auto-connect if enabled
    if (autoConnect) {
      connect();
    }

    // Subscribe to specified event types
    const unsubscribers = eventTypes.map((eventType) => {
      return ncoWebSocket.on(eventType, throttledHandleEvent);
    });

    unsubscribersRef.current = unsubscribers;

    // Subscribe to connection events
    const connectUnsub = ncoWebSocket.on('connected', () => {
      setIsConnected(true);
    });

    const disconnectUnsub = ncoWebSocket.on('disconnected', () => {
      setIsConnected(false);
    });

    // Cleanup on unmount
    return () => {
      unsubscribersRef.current.forEach((unsub) => unsub());
      connectUnsub();
      disconnectUnsub();
    };
  }, [eventTypes, throttledHandleEvent, autoConnect, connect]);

  return {
    lastEvent,
    isConnected,
    connect,
    disconnect,
    subscribeToTask,
    unsubscribeFromTask,
  };
}

/**
 * Optimized hook for daemon status WebSocket updates
 */
export function useDaemonStatusWebSocket(
  onUpdate: (event: WebSocketEvent) => void,
  throttleMs = 2000
) {
  return useOptimizedWebSocket(onUpdate, {
    eventTypes: ['connected', 'disconnected'],
    throttleMs,
    autoConnect: true,
  });
}

/**
 * Optimized hook for task progress WebSocket updates
 */
export function useTaskProgressWebSocket(
  taskId: string,
  ai: AIProvider,
  onProgress: (event: WebSocketEvent) => void,
  throttleMs = 500
) {
  const ws = useOptimizedWebSocket(onProgress, {
    eventTypes: ['task_progress', 'task_chunk', 'task_complete', 'task_failed'],
    taskId,
    ai,
    throttleMs,
    autoConnect: true,
  });

  // Auto-subscribe to task on mount
  useEffect(() => {
    ws.subscribeToTask(taskId, ai);

    return () => {
      ws.unsubscribeFromTask(taskId);
    };
  }, [taskId, ai, ws]);

  return ws;
}

/**
 * Optimized hook for rate limit WebSocket updates
 */
export function useRateLimitWebSocket(
  onRateLimitUpdate: (event: WebSocketEvent) => void,
  throttleMs = 5000
) {
  return useOptimizedWebSocket(onRateLimitUpdate, {
    eventTypes: ['connected', 'disconnected'],
    throttleMs,
    autoConnect: true,
  });
}
