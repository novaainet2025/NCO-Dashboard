/**
 * useDaemonStore Hook
 *
 * React hook for accessing the centralized daemon store.
 * Provides real-time daemon status across all components.
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  daemonStore,
  type DaemonStoreState,
  type DaemonInfo,
  type WorkspaceWithDaemons,
} from '@/stores/daemon-store';
import { AI_PROVIDERS } from '@/lib/nco-core';

export interface UseDaemonStoreReturn {
  // State
  workspaces: WorkspaceWithDaemons[];
  loading: boolean;
  error: string | null;
  lastUpdate: Date;
  gatewayStatus: 'online' | 'offline' | 'error';
  websocketStatus: 'connected' | 'disconnected' | 'connecting';

  // Derived data
  aiWorkers: DaemonInfo[];
  rateLimitedWorkers: DaemonInfo[];
  workerCounts: { total: number; running: number; rateLimited: number };

  // Actions
  refresh: () => Promise<void>;
  checkRateLimits: () => Promise<{ results: any[]; limited: any[] }>;
  startDaemon: (name: string) => Promise<{ success: boolean; error?: string }>;
  stopDaemon: (name: string) => Promise<{ success: boolean; error?: string }>;
  restartDaemon: (name: string) => Promise<{ success: boolean; error?: string }>;
  startAllDaemons: () => Promise<{ success: boolean; error?: string }>;
  stopAllDaemons: () => Promise<{ success: boolean; error?: string }>;
  restartAllDaemons: () => Promise<{ success: boolean; error?: string }>;

  // Utilities
  isAIWorker: (daemon: DaemonInfo) => boolean;
  formatDaemonName: (name: string) => string;
  getRetryTimeText: (retryAt: number) => string;
}

/**
 * Format daemon name for display
 */
function formatDaemonName(name: string): string {
  return name
    .replace('nco-', '')
    .replace('-worker', '')
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/**
 * Get retry time text from timestamp
 */
function getRetryTimeText(retryAt: number): string {
  const now = Math.floor(Date.now() / 1000);
  const diff = retryAt - now;

  if (diff <= 0) return 'Available now';

  const hours = Math.floor(diff / 3600);
  const mins = Math.floor((diff % 3600) / 60);

  return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
}

export function useDaemonStore(): UseDaemonStoreReturn {
  const [state, setState] = useState<DaemonStoreState>(daemonStore.getState());

  // Subscribe to store updates
  useEffect(() => {
    const unsubscribe = daemonStore.subscribe(setState);

    // Start polling when first subscriber connects
    daemonStore.startPolling(5000);

    return () => {
      // First unsubscribe to decrement subscriber count
      unsubscribe();
      // Then stop polling if no subscribers remain (prevents orphaned polling)
      daemonStore.stopPollingIfNoSubscribers();
    };
  }, []);

  // Derived data - must depend on state to re-render on updates
  const aiWorkers = useMemo(() => {
    // Use AI_PROVIDERS to match daemon names (strip hyphens for matching: claude-code -> claude)
    const aiNames = AI_PROVIDERS.map(p => p.split('-')[0]);
    return state.workspaces
      .flatMap((ws) => ws.daemons)
      .filter(
        (d) => d.name.includes('worker') || aiNames.some((ai) => d.name.toLowerCase().includes(ai))
      );
  }, [state.workspaces]);

  const rateLimitedWorkers = useMemo(() => {
    return aiWorkers.filter(
      (d) => d.ai_status === 'rate_limited' || d.ai_status === 'token_limit' || d.throttled
    );
  }, [aiWorkers]);

  const workerCounts = useMemo(() => {
    return {
      total: aiWorkers.length,
      running: aiWorkers.filter((w) => w.running).length,
      rateLimited: rateLimitedWorkers.length,
    };
  }, [aiWorkers, rateLimitedWorkers]);

  // Actions
  const refresh = useCallback(async () => {
    await daemonStore.fetchStatus();
  }, []);

  const checkRateLimits = useCallback(async () => {
    return daemonStore.checkRateLimits();
  }, []);

  const startDaemon = useCallback(async (name: string) => {
    return daemonStore.startDaemon(name);
  }, []);

  const stopDaemon = useCallback(async (name: string) => {
    return daemonStore.stopDaemon(name);
  }, []);

  const restartDaemon = useCallback(async (name: string) => {
    return daemonStore.restartDaemon(name);
  }, []);

  const startAllDaemons = useCallback(async () => {
    return daemonStore.startAllDaemons();
  }, []);

  const stopAllDaemons = useCallback(async () => {
    return daemonStore.stopAllDaemons();
  }, []);

  const restartAllDaemons = useCallback(async () => {
    return daemonStore.restartAllDaemons();
  }, []);

  const isAIWorker = useCallback((daemon: DaemonInfo) => {
    return daemonStore.isAIWorker(daemon);
  }, []);

  return {
    // State
    workspaces: state.workspaces,
    loading: state.loading,
    error: state.error,
    lastUpdate: state.lastUpdate,
    gatewayStatus: state.gatewayStatus,
    websocketStatus: state.websocketStatus,

    // Derived data
    aiWorkers,
    rateLimitedWorkers,
    workerCounts,

    // Actions
    refresh,
    checkRateLimits,
    startDaemon,
    stopDaemon,
    restartDaemon,
    startAllDaemons,
    stopAllDaemons,
    restartAllDaemons,

    // Utilities
    isAIWorker,
    formatDaemonName,
    getRetryTimeText,
  };
}

export type { DaemonInfo, WorkspaceWithDaemons, DaemonStoreState };
