/**
 * useSSEStream Hook
 *
 * React hook for Server-Sent Events (SSE) streaming.
 * Manages EventSource connection lifecycle and provides real-time event updates.
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import type { SSEEvent } from '@/types/sse';

export interface UseSSEStreamOptions {
  onMessage?: (data: any) => void;
  onError?: (event: Event) => void;
  onOpen?: () => void;
  reconnect?: boolean;
  eventType?: string; // Specific event type to listen for
}

export interface UseSSEStreamReturn {
  connected: boolean;
  lastMessage: any;
  error: Event | null;
  disconnect: () => void;
  reconnect: () => void;
}

/**
 * Hook for Server-Sent Events (SSE) streaming
 *
 * @param url - SSE endpoint URL
 * @param options - Configuration options (callbacks, reconnect)
 * @returns Object with connection state, last message, and control functions
 *
 * @example
 * ```typescript
 * const { connected, lastMessage, disconnect } = useSSEStream(
 *   '/api/events',
 *   {
 *     onMessage: (data) => // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] console.log('New event:', data),
 *     onError: (e) => // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] console.error('SSE error:', e),
 *     eventType: 'task_updated'
 *   }
 * );
 * ```
 */
export function useSSEStream(
  url: string,
  options: UseSSEStreamOptions = {}
): UseSSEStreamReturn {
  const {
    onMessage,
    onError,
    onOpen,
    reconnect: shouldReconnect = true,
    eventType,
  } = options;

  const [connected, setConnected] = useState<boolean>(false);
  const [lastMessage, setLastMessage] = useState<any>(null);
  const [error, setError] = useState<Event | null>(null);

  const eventSourceRef = useRef<EventSource | null>(null);
  const onMessageRef = useRef(onMessage);
  const onErrorRef = useRef(onError);
  const onOpenRef = useRef(onOpen);
  const reconnectAttemptsRef = useRef(0);
  const maxReconnectAttempts = 10;

  // Update callback refs
  useEffect(() => {
    onMessageRef.current = onMessage;
    onErrorRef.current = onError;
    onOpenRef.current = onOpen;
  }, [onMessage, onError, onOpen]);

  const disconnect = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
      setConnected(false);
    }
  }, []);

  const connect = useCallback(() => {
    if (eventSourceRef.current) {
      disconnect();
    }

    try {
      const es = new EventSource(url);
      eventSourceRef.current = es;

      es.onopen = () => {
        setConnected(true);
        setError(null);
        reconnectAttemptsRef.current = 0;
        if (onOpenRef.current) {
          onOpenRef.current();
        }
      };

      es.onerror = (event) => {
        setError(event);
        setConnected(false);
        if (onErrorRef.current) {
          onErrorRef.current(event);
        }

        // Auto-reconnect logic
        if (shouldReconnect && reconnectAttemptsRef.current < maxReconnectAttempts) {
          const delay = Math.min(1000 * Math.pow(2, reconnectAttemptsRef.current), 30000);
          reconnectAttemptsRef.current++;
          setTimeout(() => {
            connect();
          }, delay);
        }
      };

      // Listen for messages
      const messageHandler = (event: MessageEvent) => {
        try {
          const data = JSON.parse(event.data);
          setLastMessage(data);
          if (onMessageRef.current) {
            onMessageRef.current(data);
          }
        } catch (err) {
          // [REMOVED] console.error('[useSSEStream] Failed to parse message:', err);
        }
      };

      if (eventType) {
        // Listen for specific event type
        es.addEventListener(eventType, messageHandler);
      } else {
        // Listen for default 'message' events
        es.onmessage = messageHandler;
      }
    } catch (err) {
      // [REMOVED] console.error('[useSSEStream] Failed to create EventSource:', err);
      const errorEvent = new Event('error');
      setError(errorEvent);
      if (onErrorRef.current) {
        onErrorRef.current(errorEvent);
      }
    }
  }, [url, shouldReconnect, eventType, disconnect]);

  // Connect on mount
  useEffect(() => {
    connect();

    return () => {
      disconnect();
    };
  }, [connect, disconnect]);

  return {
    connected,
    lastMessage,
    error,
    disconnect,
    reconnect: connect,
  };
}
