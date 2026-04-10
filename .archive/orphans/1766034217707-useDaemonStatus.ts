/**
 * useDaemonStatus Hook - Centralized Daemon Status
 *
 * REFACTORED: Now uses centralized daemon store for consistent state.
 * This hook maintains backward compatibility with existing components.
 *
 * Real-time daemon status monitoring via:
 * - Centralized daemon store (shared across all components)
 * - WebSocket connection for real-time updates
 * - HTTP polling fallback
 *
 * Performance Target: < 100ms latency from status change to UI update
 */

import { useCallback, useMemo } from 'react';
import { useDaemonStore, type DaemonInfo } from './useDaemonStore';
import { extractProviderId } from '@/lib/daemon-utils';

// Legacy interface for backward compatibility
export interface DaemonStatus {
  ai: string;
  status: 'online' | 'offline' | 'error' | 'rate_limited';
  lastHeartbeat: number;
  queueLength: number;
  rateLimited: boolean;
  rateLimitInfo?: {
    reason: string;
    resetIn: number;
    resetAt: number;
  };
  pid: string | null;
  workspace?: string | null;
  queueIn?: string | null;
  queueOut?: string | null;
  error?: string;
}

export interface DaemonStatusMessage {
  type: 'daemon_status';
  timestamp: number;
  daemons: DaemonStatus[];
}

export interface RealtimeEvent {
  type: 'event';
  channel: string;
  data: Record<string, unknown>;
  timestamp: number;
}

export interface UseDaemonStatusReturn {
  daemons: DaemonStatus[];
  isConnected: boolean;
  isConnecting: boolean;
  error: string | null;
  lastUpdate: number | null;
  lastEventUpdate: number | null;
  reconnect: () => void;
  realtimeStatus: 'connected' | 'connecting' | 'disconnected';
}

/**
 * Transform centralized daemon info to legacy DaemonStatus format
 */
function transformToLegacyStatus(daemon: DaemonInfo): DaemonStatus {
  const isRateLimited = daemon.ai_status === 'rate_limited' || daemon.throttled;
  const isError = daemon.ai_status === 'error' || daemon.ai_status === 'auth_error';

  let status: DaemonStatus['status'] = 'offline';
  if (isRateLimited) {
    status = 'rate_limited';
  } else if (isError) {
    status = 'error';
  } else if (daemon.running) {
    status = 'online';
  }

  // Extract AI name from daemon name using centralized utility
  const aiName = extractProviderId(daemon.name);

  return {
    ai: aiName,
    status,
    lastHeartbeat: Date.now() / 1000, // Current time as fallback
    queueLength: daemon.queue_length || 0,
    rateLimited: isRateLimited ?? false,
    rateLimitInfo: daemon.rate_limit_info ? {
      reason: daemon.rate_limit_info.reason || daemon.status_message || 'Rate limited',
      resetIn: daemon.rate_limit_info.retry_after || 300,
      resetAt: daemon.rate_limit_info.retry_at || Math.floor(Date.now() / 1000) + 300,
    } : undefined,
    pid: daemon.pid?.toString() || null,
    workspace: daemon.workspace_id || null,
    queueIn: daemon.queue_name || null,
    queueOut: null,
    error: isError ? daemon.status_message : undefined,
  };
}

/**
 * useDaemonStatus Hook
 *
 * Provides backward-compatible daemon status using centralized store.
 * All components using this hook share the same daemon data source.
 */
export function useDaemonStatus(): UseDaemonStatusReturn {
  const {
    workspaces,
    loading,
    error,
    lastUpdate,
    gatewayStatus,
    websocketStatus,
    aiWorkers,
    refresh,
  } = useDaemonStore();

  // Transform AI workers to legacy DaemonStatus format
  const daemons = useMemo(() => {
    return aiWorkers.map(transformToLegacyStatus);
  }, [aiWorkers]);

  // Map states to legacy format
  const isConnected = gatewayStatus === 'online';
  const isConnecting = loading;

  // Map websocket status
  const realtimeStatus = websocketStatus;

  // Reconnect function
  const reconnect = useCallback(() => {
    refresh();
  }, [refresh]);

  return {
    daemons,
    isConnected,
    isConnecting,
    error,
    lastUpdate: lastUpdate ? lastUpdate.getTime() : null,
    lastEventUpdate: lastUpdate ? lastUpdate.getTime() : null,
    reconnect,
    realtimeStatus,
  };
}

// Re-export DaemonInfo for components that need the new type
export type { DaemonInfo };
