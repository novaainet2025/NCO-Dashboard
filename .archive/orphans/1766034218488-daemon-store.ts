/**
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

// AI provider mapping
const PROVIDER_MAP: Record<string, AIProvider> = {
  'gemini': 'gemini',
  'codex': 'codex',
  'ollama': 'ollama',
  'claude-code': 'claude-code',
  'copilot': 'copilot',
  'cursor-agent': 'cursor-agent',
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

      this.setState({
        workspaces: processedWorkspaces,
        loading: false,
        error: null,
        lastUpdate: new Date(),
        gatewayStatus: 'online',
      });

    } catch (error) {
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

  /**
   * Connect to WebSocket for real-time updates
   */
  connectWebSocket(): void {
    if (this.ws?.readyState === WebSocket.OPEN) return;

    this.setState({ websocketStatus: 'connecting' });

    try {
      // Use environment variable if available, otherwise construct URL
      // In dev: use localhost:6201 directly (bypasses Vite proxy for WebSocket)
      // In prod: use environment variable or construct from window.location
      const wsUrl = import.meta.env.VITE_NCO_WS_URL || 
        (import.meta.env.DEV 
          ? 'ws://localhost:6201' 
          : `ws://${window.location.hostname}:6201`);
      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = () => {
        this.setState({ websocketStatus: 'connected' });
      };

      this.ws.onclose = () => {
        this.setState({ websocketStatus: 'disconnected' });
        this.ws = null;

        // Reconnect after 5 seconds
        if (this.wsReconnectTimer) clearTimeout(this.wsReconnectTimer);
        this.wsReconnectTimer = setTimeout(() => this.connectWebSocket(), 5000);
      };

      this.ws.onerror = (error) => {
        // Only log error in development, silently handle in production
        if (import.meta.env.DEV) {
          console.debug('[DaemonStore] WebSocket connection error (this is normal if NCO backend is not running):', error);
        }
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
   */
  startPolling(intervalMs: number = 5000): void {
    if (this.pollingInterval) return;

    this.fetchStatus();
    this.pollingInterval = setInterval(() => this.fetchStatus(), intervalMs);
    this.connectWebSocket();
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

// Export singleton instance
export const daemonStore = DaemonStore.getInstance();

// Export helper function for components
export function getDaemonStore(): DaemonStore {
  return DaemonStore.getInstance();
}
