import React, { useEffect, useState, useCallback } from 'react';
import { Wifi, WifiOff, AlertCircle } from 'lucide-react';

export interface RealTimeEvent {
  type: string;
  data: any;
  timestamp: number;
}

interface RealTimeEventSubscriberProps {
  url?: string;
  onEvent?: (event: RealTimeEvent) => void;
  onConnect?: () => void;
  onDisconnect?: () => void;
  onError?: (error: Error) => void;
  reconnectInterval?: number;
  maxReconnectAttempts?: number;
  showStatus?: boolean;
  children?: (props: {
    isConnected: boolean;
    lastEvent: RealTimeEvent | null;
    error: string | null;
  }) => React.ReactNode;
  className?: string;
}

/**
 * RealTimeEventSubscriber - WebSocket connection manager with auto-reconnect
 *
 * @param url - WebSocket URL (defaults to VITE_NCO_WS_URL)
 * @param onEvent - Callback when event is received
 * @param onConnect - Callback when connected
 * @param onDisconnect - Callback when disconnected
 * @param onError - Callback on error
 * @param reconnectInterval - Reconnect delay in ms (default: 3000)
 * @param maxReconnectAttempts - Max reconnect attempts (default: 10)
 * @param showStatus - Show connection status indicator
 * @param children - Render prop with connection state
 * @param className - Additional CSS classes
 */
export const RealTimeEventSubscriber = React.memo(function RealTimeEventSubscriber({
  url = import.meta.env.VITE_NCO_WS_URL || 'ws://localhost:6201',
  onEvent,
  onConnect,
  onDisconnect,
  onError,
  reconnectInterval = 3000,
  maxReconnectAttempts = 10,
  showStatus = true,
  children,
  className = ''
}: RealTimeEventSubscriberProps) {
  const [isConnected, setIsConnected] = useState(false);
  const [lastEvent, setLastEvent] = useState<RealTimeEvent | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reconnectAttempts, setReconnectAttempts] = useState(0);
  const [ws, setWs] = useState<WebSocket | null>(null);

  // Connect to WebSocket
  const connect = useCallback(() => {
    try {
      const socket = new WebSocket(url);

      socket.onopen = () => {
        // [REMOVED] console.log('[RealTimeEventSubscriber] Connected to', url);
        setIsConnected(true);
        setError(null);
        setReconnectAttempts(0);
        onConnect?.();
      };

      socket.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          const realTimeEvent: RealTimeEvent = {
            type: data.type || 'message',
            data: data,
            timestamp: Date.now(),
          };

          setLastEvent(realTimeEvent);
          onEvent?.(realTimeEvent);
        } catch (err) {
          // [REMOVED] console.error('[RealTimeEventSubscriber] Failed to parse message:', err);
        }
      };

      socket.onerror = (event) => {
        // [REMOVED] console.error('[RealTimeEventSubscriber] Error:', event);
        const err = new Error('WebSocket connection error');
        setError(err.message);
        onError?.(err);
      };

      socket.onclose = () => {
        // [REMOVED] console.log('[RealTimeEventSubscriber] Disconnected');
        setIsConnected(false);
        setWs(null);
        onDisconnect?.();

        // Attempt reconnect
        if (reconnectAttempts < maxReconnectAttempts) {
          setTimeout(() => {
            setReconnectAttempts(prev => prev + 1);
          }, reconnectInterval);
        } else {
          setError(`Failed to connect after ${maxReconnectAttempts} attempts`);
        }
      };

      setWs(socket);
    } catch (err) {
      // [REMOVED] console.error('[RealTimeEventSubscriber] Connection error:', err);
      setError(err instanceof Error ? err.message : 'Connection failed');
      onError?.(err instanceof Error ? err : new Error('Connection failed'));
    }
  }, [url, onConnect, onDisconnect, onEvent, onError, reconnectAttempts, maxReconnectAttempts, reconnectInterval]);

  // Initial connection and reconnect logic
  useEffect(() => {
    connect();

    return () => {
      if (ws) {
        ws.close();
      }
    };
  }, [connect]);

  // Retry connection on reconnectAttempts change
  useEffect(() => {
    if (reconnectAttempts > 0 && reconnectAttempts <= maxReconnectAttempts && !isConnected) {
      connect();
    }
  }, [reconnectAttempts, maxReconnectAttempts, isConnected, connect]);

  // Status indicator
  const statusIndicator = showStatus ? (
    <div className="flex items-center gap-2 text-sm">
      {isConnected ? (
        <>
          <Wifi className="h-4 w-4 text-green-500" />
          <span className="text-green-600 dark:text-green-400">Connected</span>
        </>
      ) : error ? (
        <>
          <AlertCircle className="h-4 w-4 text-red-500" />
          <span className="text-red-600 dark:text-red-400">Error: {error}</span>
        </>
      ) : (
        <>
          <WifiOff className="h-4 w-4 text-yellow-500 animate-pulse" />
          <span className="text-yellow-600 dark:text-yellow-400">
            Connecting... ({reconnectAttempts}/{maxReconnectAttempts})
          </span>
        </>
      )}
    </div>
  ) : null;

  // Render children with state if render prop is provided
  if (children) {
    return (
      <div className={className}>
        {statusIndicator}
        {children({ isConnected, lastEvent, error })}
      </div>
    );
  }

  // Default render: just show status
  return statusIndicator ? <div className={className}>{statusIndicator}</div> : null;
});
