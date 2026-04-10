/**
 * Enhanced WebSocket Status Hook
 *
 * Provides comprehensive WebSocket connection status and metrics
 * with reactive updates for UI display.
 *
 * @module hooks/useWebSocketStatus
 */

import { useState, useEffect, useCallback } from 'react';
import { ncoWebSocket, type ConnectionState } from '@/lib/nco-websocket';

export interface WebSocketStatus {
  // Connection status
  state: ConnectionState;
  isConnected: boolean;
  isHealthy: boolean;

  // Network status
  isOnline: boolean;
  networkStatus: 'online' | 'offline';

  // Reconnection info
  reconnectAttempts: number;
  totalReconnects: number;
  maxReconnectAttempts: number;
  nextReconnectIn?: number;

  // Performance metrics
  lastSuccessfulConnection: number;
  connectionDuration: number;
  queuedMessages: number;
  lastPong: number;
  currentBackoff: number;

  // UI helpers
  statusText: string;
  statusColor: 'green' | 'yellow' | 'red' | 'gray';
  canReconnect: boolean;
}

export interface UseWebSocketStatusOptions {
  /** Refresh interval for metrics (ms) */
  refreshInterval?: number;

  /** Auto-connect on mount */
  autoConnect?: boolean;
}

/**
 * Enhanced WebSocket Status Hook
 *
 * Features:
 * - Real-time connection state tracking
 * - Network online/offline detection
 * - Reconnection metrics and status
 * - Performance metrics
 * - UI-friendly status indicators
 */
export function useWebSocketStatus(
  options: UseWebSocketStatusOptions = {}
): [WebSocketStatus, { connect: () => void; disconnect: () => void; forceReconnect: () => void }] {
  const { refreshInterval = 1000, autoConnect = true } = options;

  const [status, setStatus] = useState<WebSocketStatus>(() => getInitialStatus());
  const [reconnectAttempts, setReconnectAttempts] = useState(0);
  const [totalReconnects, setTotalReconnects] = useState(0);
  const [lastSuccessfulConnection, setLastSuccessfulConnection] = useState(0);

  // Get current status from WebSocket instance
  const updateStatus = useCallback(() => {
    const state = ncoWebSocket.getConnectionState();
    const isConnected = ncoWebSocket.isConnected();
    const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
    const networkStatus = isOnline ? 'online' : 'offline';
    const maxReconnectAttempts = 20; // From DEFAULT_CONFIG

    // Determine health based on connection
    const isHealthy = isConnected && isOnline;

    // Calculate next reconnect time if reconnecting
    let nextReconnectIn: number | undefined;
    if (state === 'reconnecting') {
      const backoffTime = Math.min(
        1000 * Math.pow(2, reconnectAttempts - 1),
        60000
      );
      nextReconnectIn = Math.round(backoffTime / 1000);
    }

    // Determine UI status
    const { statusText, statusColor } = getUIStatus(state, isConnected, isHealthy, networkStatus);

    setStatus({
      state,
      isConnected,
      isHealthy,
      isOnline,
      networkStatus,
      reconnectAttempts,
      totalReconnects,
      maxReconnectAttempts,
      nextReconnectIn,
      lastSuccessfulConnection,
      connectionDuration: isConnected && lastSuccessfulConnection > 0
        ? Date.now() - lastSuccessfulConnection
        : 0,
      queuedMessages: 0, // Simplified - no queue tracking
      lastPong: 0, // Simplified - no pong tracking
      currentBackoff: reconnectAttempts > 0 ? Math.min(1000 * Math.pow(2, reconnectAttempts - 1), 60000) : 0,
      statusText,
      statusColor,
      canReconnect: state !== 'connecting' && state !== 'reconnecting' && networkStatus === 'online',
    });
  }, [reconnectAttempts, totalReconnects, lastSuccessfulConnection]);

  // Auto-connect on mount
  useEffect(() => {
    if (autoConnect && !ncoWebSocket.isConnected()) {
      ncoWebSocket.connect();
    }
  }, [autoConnect]);

  // Subscribe to connection state changes
  useEffect(() => {
    const handleConnected = () => {
      setLastSuccessfulConnection(Date.now());
      setReconnectAttempts(0);
      updateStatus();
    };

    const handleDisconnected = () => {
      updateStatus();
    };

    const handleReconnecting = () => {
      setReconnectAttempts(prev => prev + 1);
      setTotalReconnects(prev => prev + 1);
      updateStatus();
    };

    const handleError = () => {
      updateStatus();
    };

    const unsubscribers = [
      ncoWebSocket.on('connected', handleConnected),
      ncoWebSocket.on('disconnected', handleDisconnected),
      ncoWebSocket.on('reconnecting', handleReconnecting),
      ncoWebSocket.on('error', handleError),
    ];

    // Initial update
    updateStatus();

    // Periodic updates for metrics
    const interval = setInterval(updateStatus, refreshInterval);

    // Network status listener
    const handleOnline = () => updateStatus();
    const handleOffline = () => updateStatus();

    if (typeof window !== 'undefined') {
      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);
    }

    return () => {
      unsubscribers.forEach(unsub => unsub());
      clearInterval(interval);
      if (typeof window !== 'undefined') {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
      }
    };
  }, [updateStatus, refreshInterval]);

  // Control methods
  const connect = useCallback(() => {
    ncoWebSocket.connect();
  }, []);

  const disconnect = useCallback(() => {
    ncoWebSocket.disconnect();
  }, []);

  const forceReconnect = useCallback(() => {
    // Force reconnect by disconnecting and reconnecting
    ncoWebSocket.disconnect();
    setReconnectAttempts(0);
    setTimeout(() => {
      ncoWebSocket.connect();
    }, 100);
  }, []);

  return [status, { connect, disconnect, forceReconnect }];
}

/**
 * Get initial status (before WebSocket is initialized)
 */
function getInitialStatus(): WebSocketStatus {
  return {
    state: 'disconnected',
    isConnected: false,
    isHealthy: false,
    isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
    networkStatus: typeof navigator !== 'undefined' && navigator.onLine ? 'online' : 'offline',
    reconnectAttempts: 0,
    totalReconnects: 0,
    maxReconnectAttempts: 20,
    lastSuccessfulConnection: 0,
    connectionDuration: 0,
    queuedMessages: 0,
    lastPong: 0,
    currentBackoff: 0,
    statusText: 'Disconnected',
    statusColor: 'gray',
    canReconnect: true,
  };
}

/**
 * Get UI-friendly status text and color
 */
function getUIStatus(
  state: ConnectionState,
  isConnected: boolean,
  isHealthy: boolean,
  networkStatus: 'online' | 'offline'
): { statusText: string; statusColor: 'green' | 'yellow' | 'red' | 'gray' } {
  // Network offline
  if (networkStatus === 'offline') {
    return { statusText: 'Network Offline', statusColor: 'gray' };
  }

  // Connection states
  switch (state) {
    case 'connected':
      if (!isHealthy) {
        return { statusText: 'Connected (Unhealthy)', statusColor: 'yellow' };
      }
      return { statusText: 'Connected', statusColor: 'green' };

    case 'connecting':
      return { statusText: 'Connecting...', statusColor: 'yellow' };

    case 'reconnecting':
      return { statusText: 'Reconnecting...', statusColor: 'yellow' };

    case 'failed':
      return { statusText: 'Connection Failed', statusColor: 'red' };

    case 'disconnected':
    default:
      return { statusText: 'Disconnected', statusColor: 'gray' };
  }
}

/**
 * Format connection duration for display
 */
export function formatConnectionDuration(ms: number): string {
  if (ms === 0) return 'N/A';

  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);

  if (hours > 0) {
    return `${hours}h ${minutes % 60}m`;
  }
  if (minutes > 0) {
    return `${minutes}m ${seconds % 60}s`;
  }
  return `${seconds}s`;
}

/**
 * Format last activity time for display
 */
export function formatLastActivity(timestamp: number): string {
  if (timestamp === 0) return 'Never';

  const now = Date.now();
  const elapsed = now - timestamp;
  const seconds = Math.floor(elapsed / 1000);

  if (seconds < 60) {
    return `${seconds}s ago`;
  }

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) {
    return `${minutes}m ago`;
  }

  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `${hours}h ago`;
  }

  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}
