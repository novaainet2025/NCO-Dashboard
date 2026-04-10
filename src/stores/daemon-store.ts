/**
import { Check } from 'lucide-react';

 * Centralized Daemon Status Store
 *
 * Single source of truth for all daemon status data across the dashboard.
 * Used by: NCOStatusBar, DaemonStatusPanel, and any other component needing daemon info.
 *
 * Features:
 * - Singleton pattern for consistent state
 * - Real-time polling with configurable interval
 * - Rate limit integration
 * - Event-based updates for subscribers
 */

import { getRateLimitManager, type AIProvider } from '@/plugins/rate-limits';
import { extractProviderId, isAIWorkerDaemon, AI_PROVIDER_IDS } from '@/lib/daemon-utils';

import { storeLogger } from '@/lib/logger';
// AI provider mapping (9개 AI Provider - OpenCode 포함)
const PROVIDER_MAP: Record<string, AIProvider> = {
  'gemini': 'gemini',
  'gemini-api': 'gemini-api',
  'codex': 'codex',
  'ollama': 'ollama',
  'claude-code': 'claude-code',
  'copilot': 'copilot',
  'cursor-agent': 'cursor-agent',
  'aider': 'aider',
  'opencode': 'opencode',
};

// Rate limit detection patterns
const RATE_LIMIT_PATTERNS = [
  'quota_exceeded', 'quota exceeded', 'rate_limited', 'rate limit',
  'too many requests', '429', 'no quota', 'limit reached', 'exceeded your limit',
  'resource_exhausted', 'rpm exceeded'
];

export interface DaemonInfo {
  name: string;
  pm_id?: number;
  pid?: number | string | null;
  status: string;
  uptime?: number | string | null;
  restarts?: number;
  cpu?: number;
  memory?: number;
  version?: string;
  running: boolean;
  available: boolean;
  ai_status: string;
  status_message: string;
  rate_limit_info: {
    ai?: string;
    reason?: string;
    timestamp?: string;
    retry_after?: number;
    retry_at?: number;
  } | null;
  token_limit_info: {
    ai?: string;
    reason?: string;
    timestamp?: string;
    retry_after?: number;
    retry_at?: number;
  } | null;
  throttled?: boolean;
  queue_name: string | null;
  queue_length: number;
  workspace_id?: string;
}

export interface WorkspaceWithDaemons {
  id: string;
  name: string;
  daemons: DaemonInfo[];
  active_daemon_count: number;
  total_daemon_count: number;
}

export interface DaemonStoreState {
  workspaces: WorkspaceWithDaemons[];
  loading: boolean;
  error: string | null;
  lastUpdate: Date;
  gatewayStatus: 'online' | 'offline' | 'error';
  websocketStatus: 'connected' | 'disconnected' | 'connecting';
}

type Subscriber = (state: DaemonStoreState) => void;

class DaemonStore {
  private static instance: DaemonStore;
  private state: DaemonStoreState;
  private subscribers: Set<Subscriber> = new Set();
  private pollingInterval: ReturnType<typeof setInterval> | null = null;
  private ws: WebSocket | null = null;
  private wsReconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private keepAliveInterval: ReturnType<typeof setInterval> | null = null;
  private lastSuccessfulFetch: number = 0;
  private consecutiveFailures: number = 0;
  private readonly KEEP_ALIVE_INTERVAL_MS = 30000; // 30 seconds
  private readonly MAX_CONSECUTIVE_FAILURES = 5;
  private readonly STALE_THRESHOLD_MS = 60000; // 60 seconds

  private constructor() {
    this.state = {
      workspaces: [],
      loading: true,
      error: null,
      lastUpdate: new Date(),
      gatewayStatus: 'offline',
      websocketStatus: 'disconnected',
    };
  }

  static getInstance(): DaemonStore {
    if (!DaemonStore.instance) {
      DaemonStore.instance = new DaemonStore();
    }
    return DaemonStore.instance;
  }

  getState(): DaemonStoreState {
    return { ...this.state };
  }

  subscribe(callback: Subscriber): () => void {
    this.subscribers.add(callback);
    // Immediately call with current state
    callback(this.getState());

    return () => {
      this.subscribers.delete(callback);
    };
  }

  /**
   * Get current subscriber count
   * Used by hooks to determine when to stop polling
   */
  getSubscriberCount(): number {
    return this.subscribers.size;
  }

  /**
   * Stop polling only if no subscribers remain
   * Called by hooks during cleanup to prevent orphaned polling
   */
  stopPollingIfNoSubscribers(): void {
    if (this.subscribers.size === 0) {
      storeLogger.info('[DaemonStore] No subscribers, stopping polling');
      this.stopPolling();
    }
  }

  private notify() {
    const state = this.getState();
    this.subscribers.forEach(callback => callback(state));
  }

  private setState(partial: Partial<DaemonStoreState>) {
    this.state = { ...this.state, ...partial };
    this.notify();
  }

  /**
   * Extract AI provider name from daemon name
   * Uses centralized utility from @/lib/daemon-utils
   */
  private extractProviderName(daemonName: string): string {
    return extractProviderId(daemonName);
  }

  /**
   * Check if daemon is an AI worker
   * Uses centralized utility from @/lib/daemon-utils
   */
  isAIWorker(daemon: DaemonInfo): boolean {
    return isAIWorkerDaemon(daemon.name);
  }

  /**
   * Get all AI worker daemons
   */
  getAIWorkers(): DaemonInfo[] {
    return this.state.workspaces
      .flatMap(ws => ws.daemons)
      .filter(d => this.isAIWorker(d));
  }

  /**
   * Get rate limited workers
   */
  getRateLimitedWorkers(): DaemonInfo[] {
    return this.getAIWorkers().filter(d =>
      d.ai_status === 'rate_limited' ||
      d.ai_status === 'token_limit' ||
      d.throttled
    );
  }

  /**
   * Get worker counts
   */
  getWorkerCounts(): { total: number; running: number; rateLimited: number } {
    const workers = this.getAIWorkers();
    return {
      total: workers.length,
      running: workers.filter(w => w.running).length,
      rateLimited: this.getRateLimitedWorkers().length,
    };
  }

  /**
   * Sync rate limits with Rate Limit plugin
   */
  private syncRateLimits(workspaces: WorkspaceWithDaemons[]) {
    const rateLimitManager = getRateLimitManager();

    workspaces.forEach(workspace => {
      workspace.daemons.forEach(daemon => {
        const providerName = this.extractProviderName(daemon.name);
        const provider = PROVIDER_MAP[providerName];
        if (!provider) return;

        const aiStatus = daemon.ai_status?.toLowerCase() || '';
        const statusMessage = daemon.status_message?.toLowerCase() || '';
        const combinedStatus = `${aiStatus} ${statusMessage}`;

        const isRateLimited = RATE_LIMIT_PATTERNS.some(pattern =>
          combinedStatus.includes(pattern)
        );

        if (isRateLimited) {
          const currentInfo = rateLimitManager.getProviderInfo(provider);
          if (currentInfo.status !== 'limited') {
            const errorMsg = daemon.status_message || daemon.ai_status || 'Rate limited';
            rateLimitManager.setLimit(provider, 5 * 60 * 1000, errorMsg);
          }
        } else if (daemon.running && daemon.ai_status !== 'rate_limited') {
          const currentInfo = rateLimitManager.getProviderInfo(provider);
          if (currentInfo.status === 'limited') {
            rateLimitManager.clearLimit(provider);
          }
        }
      });
    });
  }

  /**
   * Fetch daemon status from API
   */
  async fetchStatus(): Promise<void> {
    try {
      // Fetch both daemons and rate limits in parallel
      const [daemonResponse, rateLimitsResponse] = await Promise.all([
        fetch('/api/daemons/by-workspace'),
        fetch('/api/rate-limits').catch(() => null), // Don't fail if rate limits unavailable
      ]);

      if (!daemonResponse.ok) {
        throw new Error(`API error: ${daemonResponse.status}`);
      }

      const result = await daemonResponse.json();

      // Check for NCO unavailable flag - plugin returns success: true even when offline
      if (result?._ncoUnavailable === true) {
        storeLogger.warn('[DaemonStore] NCO Gateway unavailable');
        this.setState({
          workspaces: result?.data?.workspaces || [],
          loading: false,
          error: 'NCO Gateway not connected',
          lastUpdate: new Date(),
          gatewayStatus: 'offline',
        });
        return;
      }

      // Handle NCO response format: { success, data: { workspaces } }
      const responseData = result?.data || result;
      const workspaces: WorkspaceWithDaemons[] = responseData?.workspaces || [];

      // Parse rate limits data
      let rateLimitsData: any[] = [];
      if (rateLimitsResponse?.ok) {
        const rateLimitsResult = await rateLimitsResponse.json();
        rateLimitsData = rateLimitsResult?.results || rateLimitsResult?.data?.results || [];
      }

      // Calculate active daemon counts and merge rate limit info
      const processedWorkspaces = workspaces.map(ws => ({
        ...ws,
        active_daemon_count: ws.daemons.filter(d => d.running).length,
        total_daemon_count: ws.daemons.length,
        daemons: ws.daemons.map(daemon => {
          // Match daemon to rate limit data
          const providerName = this.extractProviderName(daemon.name);
          const rateLimitInfo = rateLimitsData.find((r: any) => r.ai === providerName);

          if (rateLimitInfo?.isRateLimited) {
            return {
              ...daemon,
              ai_status: 'rate_limited',
              status_message: rateLimitInfo.rate_limit_info?.reason || 'Rate limited',
              rate_limit_info: {
                ai: providerName,
                reason: rateLimitInfo.rate_limit_info?.reason || 'Rate limited',
                retry_after: rateLimitInfo.rate_limit_info?.resetIn || 300,
                retry_at: Math.floor(Date.now() / 1000) + (rateLimitInfo.rate_limit_info?.resetIn || 300),
              },
              throttled: true,
            };
          }
          return daemon;
        }),
      }));

      // Sync with rate limit plugin
      this.syncRateLimits(processedWorkspaces);

      // Track successful fetch for keep-alive
      this.lastSuccessfulFetch = Date.now();
      this.consecutiveFailures = 0;

      this.setState({
        workspaces: processedWorkspaces,
        loading: false,
        error: null,
        lastUpdate: new Date(),
        gatewayStatus: 'online',
      });

    } catch (error) {
      // Track failure for keep-alive recovery
      this.consecutiveFailures++;

      const errorMsg = error instanceof Error ? error.message : 'Failed to fetch daemon status';
      this.setState({
        loading: false,
        error: errorMsg,
        gatewayStatus: 'offline',
      });
    }
  }

  /**
   * Check rate limits for all daemons
   */
  async checkRateLimits(): Promise<{ results: any[]; limited: any[] }> {
    try {
      const response = await fetch('/api/rate-limits');
      if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
      }

      const result = await response.json();
      const rateResults = result.data?.results || result.results || [];
      const rateLimitManager = getRateLimitManager();

      // Sync with Rate Limit plugin
      rateResults.forEach((entry: any) => {
        const provider = PROVIDER_MAP[entry.ai];
        if (!provider) return;

        if (entry.isRateLimited || entry.ai_status === 'rate_limited') {
          let retryAfter = 5 * 60 * 1000;
          if (entry.rate_limit_info?.retry_at) {
            const now = Math.floor(Date.now() / 1000);
            const diff = entry.rate_limit_info.retry_at - now;
            if (diff > 0) {
              retryAfter = diff * 1000;
            }
          }
          rateLimitManager.setLimit(provider, retryAfter, entry.status_message || 'Rate limited');
        } else if (rateLimitManager.getProviderInfo(provider).status === 'limited') {
          rateLimitManager.clearLimit(provider);
        }
      });

      // Update daemon status with rate limit info
      this.setState({
        workspaces: this.state.workspaces.map(workspace => ({
          ...workspace,
          daemons: workspace.daemons.map(daemon => {
            const providerName = this.extractProviderName(daemon.name);
            const match = rateResults.find((entry: any) => entry.ai === providerName);

            if (!match) return daemon;

            const isRateLimited = match.isRateLimited || match.ai_status === 'rate_limited';
            const isTokenLimited = match.ai_status === 'token_limit' || match.token_limit_info;

            if (!isRateLimited && !isTokenLimited) return daemon;

            return {
              ...daemon,
              ai_status: isTokenLimited ? 'token_limit' : 'rate_limited',
              status_message: match.status_message || daemon.status_message,
              rate_limit_info: match.rate_limit_info || daemon.rate_limit_info,
              token_limit_info: match.token_limit_info || daemon.token_limit_info,
              throttled: true,
            };
          }),
        })),
      });

      const limited = rateResults.filter((entry: any) => entry.isRateLimited);
      return { results: rateResults, limited };

    } catch (error) {
      throw error;
    }
  }

  private wsReconnectAttempts = 0;
  private maxWsReconnectAttempts = 10; // Increased from 3 for better resilience
  private wsRecoveryTimer: ReturnType<typeof setTimeout> | null = null;
  private wsDisabledUntil = 0; // Timestamp when WS should be re-enabled

  /**
   * Connect to WebSocket for real-time updates
   * HMR-safe: preserves connection state across hot module replacement
   */
  connectWebSocket(): void {
    if (this.ws?.readyState === WebSocket.OPEN) return;

    // Check if we're in recovery period (disabled temporarily after max failures)
    const now = Date.now();
    if (this.wsDisabledUntil > now) {
      storeLogger.info(`[DaemonStore] WebSocket disabled until ${new Date(this.wsDisabledUntil).toLocaleTimeString()}`);
      return;
    }

    // Skip if max reconnect attempts reached - but schedule recovery
    if (this.wsReconnectAttempts >= this.maxWsReconnectAttempts) {
      this.setState({ websocketStatus: 'disconnected' });
      // Enable recovery after 60 seconds
      if (!this.wsRecoveryTimer) {
        storeLogger.info('[DaemonStore] Max reconnect attempts reached, will retry in 60s');
        this.wsDisabledUntil = now + 60000;
        this.wsRecoveryTimer = setTimeout(() => {
          storeLogger.info('[DaemonStore] Recovery period ended, resetting WebSocket attempts');
          this.wsReconnectAttempts = 0;
          this.wsDisabledUntil = 0;
          this.wsRecoveryTimer = null;
          this.connectWebSocket();
        }, 60000);
      }
      return;
    }

    this.setState({ websocketStatus: 'connecting' });

    try {
      // Use environment variable if available, otherwise construct URL
      // In dev: use localhost:6201 directly (bypasses Vite proxy for WebSocket)
      // In prod: use environment variable or construct from window.location
      const wsUrl = import.meta.env.VITE_NCO_WS_URL ||
        (import.meta.env.DEV
          ? 'ws://localhost:6201'
          : `ws://${window.location.hostname}:6201`);

      this.wsReconnectAttempts++;
      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = () => {
        this.wsReconnectAttempts = 0; // Reset on success
        this.setState({ websocketStatus: 'connected' });
      };

      this.ws.onclose = () => {
        this.setState({ websocketStatus: 'disconnected' });
        this.ws = null;

        // Only reconnect if under limit
        if (this.wsReconnectAttempts < this.maxWsReconnectAttempts) {
          if (this.wsReconnectTimer) clearTimeout(this.wsReconnectTimer);
          this.wsReconnectTimer = setTimeout(() => this.connectWebSocket(), 5000);
        }
      };

      this.ws.onerror = () => {
        // Silently handle - REST API fallback is working
        this.setState({ websocketStatus: 'disconnected' });
      };

      this.ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);
          if (message.type === 'daemon_status' || message.channel?.includes('daemon')) {
            // Trigger status refresh on daemon events
            this.fetchStatus();
          }
        } catch {
          // Ignore parse errors
        }
      };
    } catch {
      this.setState({ websocketStatus: 'disconnected' });
    }
  }

  /**
   * Start polling for status updates
   * Also starts keep-alive mechanism for persistent AI connections
   */
  startPolling(intervalMs: number = 10000): void {
    if (this.pollingInterval) return;

    this.fetchStatus();
    this.pollingInterval = setInterval(() => this.fetchStatus(), intervalMs);
    this.connectWebSocket();

    // Start keep-alive for persistent AI connections
    this.startKeepAlive();
  }

  /**
   * Stop polling
   */
  stopPolling(): void {
    if (this.pollingInterval) {
      clearInterval(this.pollingInterval);
      this.pollingInterval = null;
    }

    if (this.wsReconnectTimer) {
      clearTimeout(this.wsReconnectTimer);
      this.wsReconnectTimer = null;
    }

    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }

    this.stopKeepAlive();
  }

  /**
   * Start keep-alive mechanism for AI connections
   * Periodically checks connection health and auto-recovers from failures
   */
  startKeepAlive(): void {
    if (this.keepAliveInterval) return;

    storeLogger.info('[DaemonStore] Starting keep-alive mechanism');
    this.keepAliveInterval = setInterval(() => {
      this.performHealthCheck();
    }, this.KEEP_ALIVE_INTERVAL_MS);
  }

  /**
   * Stop keep-alive mechanism
   */
  stopKeepAlive(): void {
    if (this.keepAliveInterval) {
      clearInterval(this.keepAliveInterval);
      this.keepAliveInterval = null;
    }
  }

  /**
   * Perform health check and auto-recovery
   */
  private async performHealthCheck(): Promise<void> {
    const now = Date.now();
    const timeSinceLastFetch = now - this.lastSuccessfulFetch;

    // Check if data is stale
    if (timeSinceLastFetch > this.STALE_THRESHOLD_MS) {
      storeLogger.info('[DaemonStore] Data is stale, triggering refresh');
      try {
        await this.fetchStatus();
        this.consecutiveFailures = 0;
        this.lastSuccessfulFetch = Date.now();
      } catch (error) {
        this.consecutiveFailures++;
        storeLogger.warn(`[DaemonStore] Health check failed (${this.consecutiveFailures}/${this.MAX_CONSECUTIVE_FAILURES})`);

        // Auto-recovery: try to reconnect WebSocket if too many failures
        if (this.consecutiveFailures >= this.MAX_CONSECUTIVE_FAILURES) {
          storeLogger.info('[DaemonStore] Too many failures, attempting full reconnection');
          this.resetConnections();
        }
      }
      return;
    }

    // Check WebSocket health
    if (this.state.websocketStatus !== 'connected' && this.wsReconnectAttempts < this.maxWsReconnectAttempts) {
      storeLogger.info('[DaemonStore] WebSocket not connected, attempting reconnection');
      this.connectWebSocket();
    }

    // Check Gateway health
    if (this.state.gatewayStatus !== 'online') {
      storeLogger.info('[DaemonStore] Gateway offline, checking health');
      try {
        const response = await fetch('/api/health', { method: 'GET' });
        if (response.ok) {
          // Gateway is back online, trigger status refresh
          await this.fetchStatus();
        }
      } catch {
        // Gateway still offline
      }
    }
  }

  /**
   * Reset all connections (emergency recovery)
   */
  private resetConnections(): void {
    storeLogger.info('[DaemonStore] Resetting all connections');

    // Reset WebSocket
    this.wsReconnectAttempts = 0;
    this.wsDisabledUntil = 0;
    if (this.wsRecoveryTimer) {
      clearTimeout(this.wsRecoveryTimer);
      this.wsRecoveryTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }

    // Reset failure counter
    this.consecutiveFailures = 0;

    // Attempt fresh connections
    setTimeout(() => {
      this.fetchStatus();
      this.connectWebSocket();
    }, 1000);
  }

  /**
   * Get connection health status
   */
  getConnectionHealth(): {
    isHealthy: boolean;
    gatewayStatus: 'online' | 'offline' | 'error';
    websocketStatus: 'connected' | 'disconnected' | 'connecting';
    lastSuccessfulFetch: number;
    consecutiveFailures: number;
    dataAge: number;
  } {
    const now = Date.now();
    const dataAge = now - this.lastSuccessfulFetch;

    return {
      isHealthy: this.state.gatewayStatus === 'online' &&
        this.consecutiveFailures < 3 &&
        dataAge < this.STALE_THRESHOLD_MS * 2,
      gatewayStatus: this.state.gatewayStatus,
      websocketStatus: this.state.websocketStatus,
      lastSuccessfulFetch: this.lastSuccessfulFetch,
      consecutiveFailures: this.consecutiveFailures,
      dataAge,
    };
  }

  /**
   * Force reconnection (manual trigger)
   */
  forceReconnect(): void {
    storeLogger.info('[DaemonStore] Force reconnection triggered');
    this.resetConnections();
  }

  /**
   * Daemon control actions
   */
  async startDaemon(name: string): Promise<{ success: boolean; error?: string }> {
    try {
      const response = await fetch(`/api/daemons/${name}/start`, { method: 'POST' });
      const result = await response.json();
      if (result.success) {
        setTimeout(() => this.fetchStatus(), 1500);
      }
      return result;
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  }

  async stopDaemon(name: string): Promise<{ success: boolean; error?: string }> {
    try {
      const response = await fetch(`/api/daemons/${name}/stop`, { method: 'POST' });
      const result = await response.json();
      if (result.success) {
        setTimeout(() => this.fetchStatus(), 1500);
      }
      return result;
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  }

  async restartDaemon(name: string): Promise<{ success: boolean; error?: string }> {
    try {
      const response = await fetch('/api/health/restart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ai: name }),
      });
      const result = await response.json();
      if (result.success) {
        setTimeout(() => this.fetchStatus(), 2000);
      }
      return result;
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  }

  async startAllDaemons(): Promise<{ success: boolean; error?: string }> {
    try {
      const response = await fetch('/api/daemons/start-all', { method: 'POST' });
      const result = await response.json();
      if (result.success) {
        setTimeout(() => this.fetchStatus(), 2000);
      }
      return result;
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  }

  async stopAllDaemons(): Promise<{ success: boolean; error?: string }> {
    try {
      const response = await fetch('/api/daemons/stop-all', { method: 'POST' });
      const result = await response.json();
      if (result.success) {
        setTimeout(() => this.fetchStatus(), 2000);
      }
      return result;
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  }

  async restartAllDaemons(): Promise<{ success: boolean; error?: string }> {
    try {
      const response = await fetch('/api/daemons/restart-all', { method: 'POST' });
      const result = await response.json();
      if (result.success) {
        setTimeout(() => this.fetchStatus(), 2000);
      }
      return result;
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  }
}

// Extend Window interface for HMR state preservation
declare global {
  interface Window {
    __DAEMON_STORE__?: DaemonStore;
    __DAEMON_STORE_HMR_INFO__?: {
      gatewayStatus: 'online' | 'offline' | 'error';
      websocketStatus: 'connected' | 'disconnected' | 'connecting';
      timestamp: number;
    };
  }
}

/**
 * HMR-safe singleton instance
 *
 * This ensures the DaemonStore persists across Hot Module Replacement.
 * When Vite performs HMR, the module would normally be re-executed, but
 * storing the instance in window.__DAEMON_STORE__ prevents reconnection storms.
 */
function getOrCreateDaemonStore(): DaemonStore {
  // Check if we already have an instance preserved from previous HMR cycle
  if (typeof window !== 'undefined' && window.__DAEMON_STORE__) {
    storeLogger.info('[DaemonStore] HMR: Reusing preserved instance');
    return window.__DAEMON_STORE__;
  }

  // Create new instance
  const instance = DaemonStore.getInstance();

  // Store in window for HMR preservation
  if (typeof window !== 'undefined') {
    window.__DAEMON_STORE__ = instance;
    storeLogger.info('[DaemonStore] Created new singleton instance');
  }

  return instance;
}

// Export singleton instance (HMR-safe)
export const daemonStore = getOrCreateDaemonStore();

// Export helper function for components
export function getDaemonStore(): DaemonStore {
  return getOrCreateDaemonStore();
}

// HMR support for Vite
if (import.meta.hot) {
  // Accept this module's updates
  import.meta.hot.accept(() => {
    storeLogger.info('[DaemonStore] HMR: Module updated, store preserved');
    // Verify connection is still working
    const store = getOrCreateDaemonStore();
    const state = store.getState();
    storeLogger.info('[DaemonStore] HMR: Gateway status:', state.gatewayStatus);
    storeLogger.info('[DaemonStore] HMR: WebSocket status:', state.websocketStatus);
  });

  // Preserve instance before module disposal
  import.meta.hot.dispose(() => {
    const store = getOrCreateDaemonStore();
    const state = store.getState();
    if (typeof window !== 'undefined') {
      window.__DAEMON_STORE_HMR_INFO__ = {
        gatewayStatus: state.gatewayStatus,
        websocketStatus: state.websocketStatus,
        timestamp: Date.now(),
      };
    }
    storeLogger.info('[DaemonStore] HMR: Module disposing, store preserved in window.__DAEMON_STORE__');
  });
}
