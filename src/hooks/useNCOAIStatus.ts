/**
 * useNCOAIStatus - Centralized AI Status Hook (v2.0)
 *
 * SINGLE SOURCE OF TRUTH for all AI provider status.
 *
 * This hook consolidates:
 * - Daemon status (from /api/daemons/by-workspace)
 * - Active tasks (from /api/ai-live-status)
 * - Rate limits (from rate-limit-store)
 * - Real-time updates (via WebSocket when available)
 *
 * ALL components displaying AI status MUST use this hook.
 * Do NOT fetch AI status directly from API endpoints.
 */

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  AIProvider,
  ALL_AI_PROVIDERS,
  AIProviderStatusType,
  AIProviderStatusInfo,
  AIStatusSummary,
  ActiveTaskInfo,
  calculateAIStatusSummary,
  determineProviderStatus,
  AI_STATUS_PRIORITY,
} from '@/types/ai-provider';
import { rateLimitStore } from '@/stores/rate-limit-store';
import { extractProviderId } from '@/lib/daemon-utils';
import { logger, systemLogger } from '@/lib/logger';

const log = systemLogger.child('useNCOAIStatus');

// ============================================================================
// Configuration
// ============================================================================

const CONFIG = {
  // Polling intervals (ms)
  POLL_INTERVAL_STABLE: 15000,    // When all providers stable
  POLL_INTERVAL_ACTIVE: 5000,     // When providers working/changing
  POLL_INTERVAL_DEFAULT: 10000,   // Default interval

  // Polling retry on error (exponential backoff)
  POLL_ERROR_DELAY_BASE: 5000,
  POLL_ERROR_DELAY_MAX: 60000,    // Max 1 minute between retries

  // WebSocket reconnection
  WS_RECONNECT_DELAY_BASE: 2000,
  WS_RECONNECT_DELAY_MAX: 30000,  // Max 30 seconds between retries
  WS_MAX_RETRIES: 5,
  WS_RECOVERY_INTERVAL: 60000,    // Try to re-enable WebSocket every 60s

  // API request timeout
  FETCH_TIMEOUT_MS: 5000,

  // Stale data threshold
  STALE_THRESHOLD_MS: 30000,

  // Health check endpoint (lightweight)
  HEALTH_CHECK_ENABLED: true,
};

// ============================================================================
// Types
// ============================================================================

interface DaemonAPIResponse {
  // From /api/daemons (flat format)
  id?: string;
  provider?: string;
  // From /api/daemons/by-workspace (rich format)
  name?: string;
  status: string;
  running?: boolean;
  ai_status?: string;
  status_message?: string;
  throttled?: boolean;
  rate_limit_info?: {
    ai?: string;
    reason?: string;
    retry_after?: number;
    retry_at?: number;
  } | null;
  tasks?: {
    active: number;
    waiting: number;
    completed: number;
  };
  queue_length?: number;
  heartbeat?: number;
  uptime?: number;
  error?: string;
}

interface LiveStatusAPIResponse {
  provider: string;
  status: string;
  activeTasks: Array<{
    taskId: string;
    taskName: string;
    startedAt: string;
    duration?: number;
  }>;
  queueLength: number;
  completedTasks: number;
  isThrottled?: boolean;
  avgResponseTime?: number;
}

interface UseNCOAIStatusOptions {
  /** Workspace to filter by (optional) */
  workspace?: string;
  /** Enable auto-polling (default: true) */
  enablePolling?: boolean;
  /** Custom polling interval in ms */
  pollInterval?: number;
  /** Enable WebSocket for real-time updates */
  enableWebSocket?: boolean;
  /** Only return providers with specific status */
  filterStatus?: AIProviderStatusType[];
  /** Sort providers by status priority */
  sortByPriority?: boolean;
}

interface UseNCOAIStatusResult {
  /** All provider status info */
  providers: AIProviderStatusInfo[];

  /** Summary counts */
  summary: AIStatusSummary;

  /** Loading state */
  isLoading: boolean;

  /** Error message if any */
  error: string | null;

  /** Last successful update timestamp */
  lastUpdated: string | null;

  /** Force refresh data */
  refresh: () => Promise<void>;

  /** Get status for specific provider */
  getProviderStatus: (provider: AIProvider) => AIProviderStatusInfo | undefined;

  /** Get providers by status */
  getProvidersByStatus: (status: AIProviderStatusType) => AIProviderStatusInfo[];

  /** Check if any provider is working */
  hasWorkingProviders: boolean;

  /** Get working provider count */
  workingCount: number;

  /** WebSocket connection status */
  wsConnected: boolean;
}

// ============================================================================
// Singleton Store for Shared State (Persistent across page navigation)
// ============================================================================

interface AIStatusStore {
  providers: Map<AIProvider, AIProviderStatusInfo>;
  lastFetch: number;
  subscribers: Set<() => void>;
  isFetching: boolean;
  isInitialized: boolean;  // Track if initial fetch completed
  consecutiveErrors: number;  // Track consecutive fetch errors
  lastError: string | null;   // Last error message
  hasWorkingProviders: boolean;  // Cache for adaptive polling
  wsDisabledUntil: number;    // Timestamp when WS can be retried (0 = enabled)
  pendingFetch: Promise<Map<AIProvider, AIProviderStatusInfo>> | null;  // Dedupe concurrent fetches
  activePollingId: number | null;  // Single polling instance ID
}

// Create default provider status (connecting) for all providers
// Shows brief cyan "connecting" state until real API data arrives.
// Previously defaulted to 'idle' which falsely showed all 9 as green/ready.
function createDefaultProviders(): Map<AIProvider, AIProviderStatusInfo> {
  const now = new Date().toISOString();
  const defaultMap = new Map<AIProvider, AIProviderStatusInfo>();

  for (const provider of ALL_AI_PROVIDERS) {
    defaultMap.set(provider, {
      provider,
      status: 'connecting',  // Show 'connecting' until real status arrives
      isConnected: false,     // Unknown until API responds
      queueLength: 0,
      completedTasks: 0,
      isRateLimited: false,
      updatedAt: now,
    });
  }

  return defaultMap;
}

// Initialize globalStore with default providers (prevents flickering)
let globalStore: AIStatusStore = {
  providers: createDefaultProviders(),  // Start with idle state, not empty
  lastFetch: 0,
  subscribers: new Set(),
  isFetching: false,
  isInitialized: false,
  consecutiveErrors: 0,
  lastError: null,
  hasWorkingProviders: false,
  wsDisabledUntil: 0,
  pendingFetch: null,
  activePollingId: null,
};

// Browser sessionStorage key for cross-navigation persistence
const SESSION_STORAGE_KEY = 'nco-ai-status-cache';

/**
 * Persist state to sessionStorage for cross-navigation persistence
 * This ensures state survives full page navigation (not just HMR)
 */
function persistToSessionStorage() {
  try {
    const data = {
      providers: Array.from(globalStore.providers.entries()),
      lastFetch: globalStore.lastFetch,
      isInitialized: globalStore.isInitialized,
      hasWorkingProviders: globalStore.hasWorkingProviders,
      timestamp: Date.now(),
    };
    sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // sessionStorage may not be available (SSR, incognito with storage disabled)
  }
}

/**
 * Restore state from sessionStorage
 */
function restoreFromSessionStorage(): boolean {
  try {
    const saved = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (saved) {
      const data = JSON.parse(saved);
      // Only restore if data is less than 30 seconds old
      if (data.timestamp && Date.now() - data.timestamp < 30000) {
        globalStore.providers = new Map(data.providers || []);
        globalStore.lastFetch = data.lastFetch || 0;
        globalStore.isInitialized = data.isInitialized || false;
        globalStore.hasWorkingProviders = data.hasWorkingProviders || false;
        log.debug('[useNCOAIStatus] Restored from sessionStorage with', globalStore.providers.size, 'providers');
        return true;
      }
    }
  } catch {
    // sessionStorage may not be available
  }
  return false;
}

// Attempt to restore from sessionStorage on module load
// This handles full page refresh and navigation scenarios
if (typeof window !== 'undefined') {
  restoreFromSessionStorage();
}

// HMR-safe state preservation - prevents AI status flickering on page navigation
if (import.meta.hot) {
  // Restore state from previous HMR cycle
  if (import.meta.hot.data?.globalStore) {
    const saved = import.meta.hot.data.globalStore;
    globalStore = {
      ...globalStore,
      providers: new Map(saved.providers || []),
      lastFetch: saved.lastFetch || 0,
      isInitialized: saved.isInitialized || false,
      consecutiveErrors: saved.consecutiveErrors || 0,
      lastError: saved.lastError || null,
      hasWorkingProviders: saved.hasWorkingProviders || false,
      wsDisabledUntil: saved.wsDisabledUntil || 0,
      // Don't restore: subscribers, isFetching, pendingFetch, activePollingId (runtime state)
    };
    log.debug('[useNCOAIStatus] HMR: Restored state with', globalStore.providers.size, 'providers');
  }

  // Save state before HMR dispose
  import.meta.hot.dispose((data) => {
    data.globalStore = {
      providers: Array.from(globalStore.providers.entries()),
      lastFetch: globalStore.lastFetch,
      isInitialized: globalStore.isInitialized,
      consecutiveErrors: globalStore.consecutiveErrors,
      lastError: globalStore.lastError,
      hasWorkingProviders: globalStore.hasWorkingProviders,
      wsDisabledUntil: globalStore.wsDisabledUntil,
    };
    log.debug('[useNCOAIStatus] HMR: Saved state with', globalStore.providers.size, 'providers');
  });

  import.meta.hot.accept();
}

function notifySubscribers() {
  globalStore.subscribers.forEach((cb) => cb());
}

/**
 * Get cached providers as array (for initial state)
 */
function getCachedProviders(
  filterStatus?: AIProviderStatusType[],
  sortByPriority: boolean = true
): AIProviderStatusInfo[] {
  if (globalStore.providers.size === 0) return [];

  let providerList = Array.from(globalStore.providers.values());

  if (filterStatus && filterStatus.length > 0) {
    providerList = providerList.filter((p) => filterStatus.includes(p.status));
  }

  if (sortByPriority) {
    providerList.sort((a, b) =>
      AI_STATUS_PRIORITY[b.status] - AI_STATUS_PRIORITY[a.status]
    );
  }

  return providerList;
}

// ============================================================================
// Data Fetching
// ============================================================================

/**
 * Helper function to fetch with timeout
 */
async function fetchWithTimeout(url: string, timeoutMs: number = CONFIG.FETCH_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, { signal: controller.signal });
    return response;
  } finally {
    clearTimeout(timeoutId);
  }
}

async function fetchAllStatus(workspace?: string): Promise<Map<AIProvider, AIProviderStatusInfo>> {
  const results = new Map<AIProvider, AIProviderStatusInfo>();
  const now = new Date().toISOString();

  try {
    // Fetch both endpoints in parallel with timeout
    // Use /api/daemons/by-workspace (same as useDaemonStore) for richer data
    const [daemonRes, liveStatusRes] = await Promise.allSettled([
      fetchWithTimeout('/api/daemons/by-workspace'),
      fetchWithTimeout('/api/ai-live-status'),
    ]);

    // Parse daemon data from /api/daemons/by-workspace
    // Response format: { success, data: { workspaces: [{ daemons: [...] }] } }
    const daemonData: Record<string, DaemonAPIResponse> = {};
    let daemonOk = false;
    if (daemonRes.status === 'fulfilled' && daemonRes.value.ok) {
      daemonOk = true;
      const data = await daemonRes.value.json();

      // Handle by-workspace format: { success, data: { workspaces: [{ daemons }] } }
      let daemons: DaemonAPIResponse[] = [];
      if (data?.data?.workspaces) {
        // by-workspace format - flatten all workspace daemons
        for (const ws of data.data.workspaces) {
          if (ws.daemons) daemons.push(...ws.daemons);
        }
      } else {
        // Fallback: handle flat format { daemons: [...] } or raw array
        daemons = Array.isArray(data) ? data : data.daemons || data.workers || [];
      }

      for (const d of daemons) {
        // Extract provider ID from daemon name (e.g., "nco-gemini-worker" → "gemini")
        // Also handle flat format with id/provider fields
        let provider: string;
        if (d.name && d.name.includes('worker')) {
          provider = extractProviderId(d.name);
        } else {
          provider = (d.id || d.provider || d.name || '') as string;
        }
        if (provider && ALL_AI_PROVIDERS.includes(provider as AIProvider)) {
          daemonData[provider] = d;
        }
      }
    }

    // Parse live status data
    const liveData: Record<string, LiveStatusAPIResponse & { daemonRunning?: boolean; status?: string }> = {};
    let liveOk = false;
    if (liveStatusRes.status === 'fulfilled' && liveStatusRes.value.ok) {
      liveOk = true;
      const data = await liveStatusRes.value.json();
      const statuses = Array.isArray(data) ? data : data.providers || data.statuses || [];
      for (const s of statuses) {
        // Handle id field from vite-ai-live-status-plugin (uses 'id' not 'provider')
        const provider = (s.id || s.provider) as AIProvider;
        if (provider) {
          liveData[provider] = s;
        }
      }
    }

    if (!daemonOk && !liveOk) {
      throw new Error('AI status endpoints unavailable');
    }

    // Get rate limit state from store
    const rateLimitState = rateLimitStore.getState();
    const providersMap = rateLimitState.providers;

    // Build unified status for all providers
    for (const provider of ALL_AI_PROVIDERS) {
      const daemon = daemonData[provider];
      const live = liveData[provider];
      const providerRateLimit = providersMap.get(provider);

      // Determine daemon running status from multiple sources:
      // 1. daemon.running (boolean from by-workspace API - most reliable)
      // 2. live.daemonRunning (from vite-ai-live-status-plugin)
      // 3. daemon.status === 'running', 'active', or 'online'
      //
      // CRITICAL FIX: Return undefined (not false) when we have NO DATA
      // This prevents "offline" status during page navigation when API hasn't responded yet.
      let isDaemonRunning: boolean | undefined;

      if (daemon) {
        // Use explicit running boolean from by-workspace API (most reliable)
        if (daemon.running === true) {
          isDaemonRunning = true;
        } else if (daemon.running === false) {
          isDaemonRunning = false;
        } else if (daemon.status === 'running' || daemon.status === 'active' || daemon.status === 'online') {
          isDaemonRunning = true;
        } else if (daemon.status === 'stopped' || daemon.status === 'offline' || daemon.status === 'error') {
          isDaemonRunning = false;
        } else {
          isDaemonRunning = true; // Benefit of doubt
        }
      } else if (live?.daemonRunning === true || live?.status === 'working' || live?.status === 'idle') {
        isDaemonRunning = true;
      } else if (live) {
        isDaemonRunning = true;
      } else {
        // NO DATA AT ALL - return undefined so determineProviderStatus() returns 'idle'
        isDaemonRunning = undefined;
      }

      // Check if rate limited from multiple sources (including by-workspace ai_status)
      const isRateLimited =
        daemon?.ai_status === 'rate_limited' ||
        daemon?.throttled === true ||
        live?.status === 'rate_limited' ||
        (providerRateLimit?.isLimited && providerRateLimit.remainingMs > 0) ||
        live?.isThrottled ||
        false;

      // Get active task from multiple sources:
      // 1. daemon.tasks.active > 0 (from by-workspace API)
      // 2. live.activeTask (singular, from vite-ai-live-status-plugin)
      // 3. live.activeTasks array (plural)
      let activeTask: ActiveTaskInfo | undefined;

      // Check daemon tasks.active count (by-workspace API)
      const daemonActiveTasks = daemon?.tasks?.active ?? 0;
      if (daemonActiveTasks > 0 && !activeTask) {
        activeTask = {
          taskId: `daemon-${provider}-${Date.now()}`,
          taskName: daemon?.status_message || 'Processing...',
          startedAt: new Date().toISOString(),
        };
      }

      // Override with more detailed live data if available
      // Type guard for activeTask from plugin response
      interface PluginActiveTask {
        taskId?: string;
        prompt?: string;
        startTime?: number;
        duration?: number;
      }
      const liveWithActiveTask = live as (typeof live & { activeTask?: PluginActiveTask }) | undefined;
      const liveActiveTask = liveWithActiveTask?.activeTask;
      if (liveActiveTask) {
        activeTask = {
          taskId: liveActiveTask.taskId || `task-${Date.now()}`,
          taskName: liveActiveTask.prompt?.substring(0, 50) || 'Processing...',
          startedAt: liveActiveTask.startTime ? new Date(liveActiveTask.startTime).toISOString() : new Date().toISOString(),
          durationMs: liveActiveTask.duration,
        };
      } else if (live?.activeTasks && live.activeTasks.length > 0) {
        const task = live.activeTasks[0];
        activeTask = {
          taskId: task.taskId,
          taskName: task.taskName,
          startedAt: task.startedAt,
          durationMs: task.duration,
        };
      }

      // Calculate last seen time
      const lastSeenMs = daemon?.heartbeat
        ? Date.now() - daemon.heartbeat
        : undefined;

      // Check for error from daemon ai_status
      const hasError = !!daemon?.error ||
        daemon?.ai_status === 'error' ||
        daemon?.ai_status === 'auth_error';

      // Determine canonical status
      const status = determineProviderStatus({
        isDaemonRunning,
        isRateLimited,
        hasActiveTask: !!activeTask,
        hasError,
        lastSeenMs,
      });

      // Determine rate limit end time from daemon data or store
      let rateLimitEndsAt: string | undefined;
      if (daemon?.rate_limit_info?.retry_at) {
        rateLimitEndsAt = new Date(daemon.rate_limit_info.retry_at * 1000).toISOString();
      } else if (providerRateLimit?.resetTime) {
        rateLimitEndsAt = new Date(providerRateLimit.resetTime).toISOString();
      }

      const rateLimitReason =
        daemon?.rate_limit_info?.reason ??
        providerRateLimit?.reason ??
        undefined;

      // Build full status info
      const statusInfo: AIProviderStatusInfo = {
        provider,
        status,
        // If isDaemonRunning is undefined (no data), assume connected to prevent UI flicker
        isConnected: isDaemonRunning !== false,
        lastSeen: daemon?.heartbeat ? new Date(daemon.heartbeat).toISOString() : undefined,
        heartbeatMs: lastSeenMs,
        activeTask,
        queueLength: live?.queueLength || daemon?.queue_length || daemon?.tasks?.waiting || 0,
        completedTasks: live?.completedTasks || daemon?.tasks?.completed || 0,
        isRateLimited,
        rateLimitEndsAt,
        rateLimitReason,
        avgResponseTimeMs: live?.avgResponseTime,
        lastError: daemon?.error || (daemon?.ai_status === 'error' ? daemon?.status_message : undefined),
        updatedAt: now,
      };

      results.set(provider, statusInfo);
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Unknown error';
    const isUnavailable = msg === 'AI status endpoints unavailable' || msg.includes('unavailable');
    if (isUnavailable) {
      log.warn('[useNCOAIStatus] Endpoints unavailable (NCO may be offline):', msg);
    } else {
      log.error('[useNCOAIStatus] Fetch error:', error);
    }
    globalStore.consecutiveErrors++;
    globalStore.lastError = msg;

    // IMPROVEMENT: Keep last known good state, mark as stale instead of offline
    if (globalStore.providers.size > 0) {
      log.debug('[useNCOAIStatus] Keeping last known good state, marking as stale');
      for (const [provider, existing] of globalStore.providers) {
        results.set(provider, {
          ...existing,
          // Keep last known status but add stale indicator
          lastError: `Stale data (fetch failed: ${globalStore.lastError})`,
          updatedAt: now,
        });
      }
    } else {
      // No previous state - set to offline
      for (const provider of ALL_AI_PROVIDERS) {
        results.set(provider, {
          provider,
          status: 'offline',
          isConnected: false,
          queueLength: 0,
          completedTasks: 0,
          isRateLimited: false,
          lastError: error instanceof Error ? error.message : 'Unknown error',
          updatedAt: now,
        });
      }
    }
  }

  // Update working providers cache
  globalStore.hasWorkingProviders = Array.from(results.values()).some(p => p.status === 'working');

  return results;
}

// ============================================================================
// Main Hook
// ============================================================================

export function useNCOAIStatus(options: UseNCOAIStatusOptions = {}): UseNCOAIStatusResult {
  const {
    workspace,
    enablePolling = true,
    pollInterval = CONFIG.POLL_INTERVAL_DEFAULT,
    enableWebSocket = true,
    filterStatus,
    sortByPriority = true,
  } = options;

  // Initialize from cache to prevent flicker on page navigation
  const [providers, setProviders] = useState<AIProviderStatusInfo[]>(
    () => getCachedProviders(filterStatus, sortByPriority)
  );
  // Only show loading if no cached data exists
  const [isLoading, setIsLoading] = useState(!globalStore.isInitialized);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(
    globalStore.lastFetch ? new Date(globalStore.lastFetch).toISOString() : null
  );
  const [wsConnected, setWsConnected] = useState(false);

  const mountedRef = useRef(true);
  const pollTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const wsRef = useRef<WebSocket | null>(null);

  // Fetch and update state with promise-based deduplication
  const refresh = useCallback(async () => {
    // If a fetch is already in progress, wait for it instead of starting a new one
    if (globalStore.pendingFetch) {
      try {
        await globalStore.pendingFetch;
        // After the pending fetch completes, just use the cached data
        if (mountedRef.current && globalStore.providers.size > 0) {
          let providerList = Array.from(globalStore.providers.values());
          if (filterStatus && filterStatus.length > 0) {
            providerList = providerList.filter((p) => filterStatus.includes(p.status));
          }
          if (sortByPriority) {
            providerList.sort((a, b) => AI_STATUS_PRIORITY[b.status] - AI_STATUS_PRIORITY[a.status]);
          }
          setProviders(providerList);
          setLastUpdated(new Date(globalStore.lastFetch).toISOString());
          setIsLoading(false);
        }
        return;
      } catch {
        // If pending fetch failed, continue to retry
      }
    }

    setError(null);

    // Create and store the fetch promise for deduplication
    const fetchPromise = fetchAllStatus(workspace);
    globalStore.pendingFetch = fetchPromise;
    globalStore.isFetching = true;

    try {
      const newProviders = await fetchPromise;
      globalStore.providers = newProviders;
      globalStore.lastFetch = Date.now();
      globalStore.isInitialized = true;
      globalStore.consecutiveErrors = 0;

      // Persist to sessionStorage for cross-navigation persistence
      persistToSessionStorage();

      if (mountedRef.current) {
        let providerList = Array.from(newProviders.values());

        // Apply status filter
        if (filterStatus && filterStatus.length > 0) {
          providerList = providerList.filter((p) => filterStatus.includes(p.status));
        }

        // Sort by priority
        if (sortByPriority) {
          providerList.sort((a, b) =>
            AI_STATUS_PRIORITY[b.status] - AI_STATUS_PRIORITY[a.status]
          );
        }

        setProviders(providerList);
        setLastUpdated(new Date().toISOString());
        setIsLoading(false);
        notifySubscribers();
      }
    } catch (err) {
      if (mountedRef.current) {
        setError(err instanceof Error ? err.message : 'Failed to fetch status');
        setIsLoading(false);
      }
    } finally {
      globalStore.isFetching = false;
      globalStore.pendingFetch = null;
    }
  }, [workspace, filterStatus, sortByPriority]);

  // Subscribe to global store updates
  useEffect(() => {
    const handleUpdate = () => {
      if (mountedRef.current && globalStore.providers.size > 0) {
        let providerList = Array.from(globalStore.providers.values());

        if (filterStatus && filterStatus.length > 0) {
          providerList = providerList.filter((p) => filterStatus.includes(p.status));
        }

        if (sortByPriority) {
          providerList.sort((a, b) =>
            AI_STATUS_PRIORITY[b.status] - AI_STATUS_PRIORITY[a.status]
          );
        }

        setProviders(providerList);
      }
    };

    globalStore.subscribers.add(handleUpdate);
    return () => {
      globalStore.subscribers.delete(handleUpdate);
    };
  }, [filterStatus, sortByPriority]);

  // Adaptive polling interval calculation
  const getAdaptivePollInterval = useCallback(() => {
    // If there are consecutive errors, use exponential backoff
    if (globalStore.consecutiveErrors > 0) {
      const backoff = Math.min(
        CONFIG.POLL_ERROR_DELAY_BASE * Math.pow(1.5, globalStore.consecutiveErrors - 1),
        CONFIG.POLL_ERROR_DELAY_MAX
      );
      return backoff;
    }

    // When WebSocket is connected, poll much less frequently (fallback safety net)
    if (wsConnected) {
      return 30000; // 30 seconds
    }

    // Use custom interval if provided
    if (pollInterval !== CONFIG.POLL_INTERVAL_DEFAULT) {
      return pollInterval;
    }

    // Adaptive: faster when providers are working, slower when stable
    if (globalStore.hasWorkingProviders) {
      return CONFIG.POLL_INTERVAL_ACTIVE;
    }
    return CONFIG.POLL_INTERVAL_STABLE;
  }, [pollInterval, wsConnected]);

  // Polling effect with global singleton polling (only one poll loop across all instances)
  useEffect(() => {
    mountedRef.current = true;

    // Skip initial fetch if cache is fresh (prevents flicker on page navigation)
    // Use a generous threshold (30 seconds) for navigation scenarios
    // This prevents "stopped" flickering when navigating between pages
    const cacheAge = Date.now() - globalStore.lastFetch;
    const NAVIGATION_CACHE_THRESHOLD = 30000; // 30 seconds - very lenient for navigation
    const isCacheFresh = globalStore.isInitialized && cacheAge < NAVIGATION_CACHE_THRESHOLD;

    if (!isCacheFresh) {
      // Only fetch if cache is stale or not initialized
      refresh();
    } else {
      // Cache is fresh - immediately update local state from cache to prevent any flicker
      const cachedProviders = getCachedProviders(filterStatus, sortByPriority);
      if (cachedProviders.length > 0) {
        setProviders(cachedProviders);
        setIsLoading(false);
      }
    }

    // Global singleton polling - only start if no active polling exists
    // Track if THIS instance started the polling for proper cleanup
    let thisInstancePollingId: number | null = null;

    if (enablePolling && globalStore.activePollingId === null) {
      const pollingId = Date.now();
      globalStore.activePollingId = pollingId;
      thisInstancePollingId = pollingId; // Track that we started this polling

      const poll = () => {
        // Stop if this polling instance is no longer active
        if (globalStore.activePollingId !== pollingId) return;
        // Stop if component unmounted
        if (!mountedRef.current) return;

        const interval = getAdaptivePollInterval();
        pollTimeoutRef.current = setTimeout(() => {
          // Double-check we're still the active poller and mounted
          if (globalStore.activePollingId !== pollingId || !mountedRef.current) return;

          refresh()
            .then(() => {
              if (globalStore.activePollingId === pollingId && mountedRef.current) {
                poll();
              }
            })
            .catch((err) => {
              const nextInterval = getAdaptivePollInterval();
              log.warn(`[useNCOAIStatus] Polling error (${globalStore.consecutiveErrors}x), retry in ${Math.round(nextInterval / 1000)}s:`, err);
              if (globalStore.activePollingId === pollingId && mountedRef.current) {
                poll();
              }
            });
        }, interval);
      };
      poll();
    }

    return () => {
      mountedRef.current = false;
      if (pollTimeoutRef.current) {
        clearTimeout(pollTimeoutRef.current);
        pollTimeoutRef.current = undefined;
      }
      // FIX: Reset activePollingId if THIS instance started the polling
      // This ensures the next mount will restart polling properly
      // Use setTimeout to delay reset, allowing new components to mount first
      // This prevents race condition where polling is stopped before new component mounts
      if (thisInstancePollingId !== null && globalStore.activePollingId === thisInstancePollingId) {
        setTimeout(() => {
          // Only reset if still the same polling ID (no new component has taken over)
          if (globalStore.activePollingId === thisInstancePollingId) {
            globalStore.activePollingId = null;
          }
        }, 100); // Small delay to allow new component to mount and take over
      }
    };
  }, [refresh, enablePolling, getAdaptivePollInterval]);

  // WebSocket effect with retry limits AND recovery
  useEffect(() => {
    if (!enableWebSocket) return;

    let retryCount = 0;
    let reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
    let recoveryInterval: ReturnType<typeof setInterval> | null = null;
    let isCleaningUp = false;

    const connectWS = () => {
      if (isCleaningUp) return;

      // Check if WS is temporarily disabled
      if (globalStore.wsDisabledUntil > Date.now()) {
        log.debug('[useNCOAIStatus] WebSocket disabled, will retry at', new Date(globalStore.wsDisabledUntil).toISOString());
        return;
      }

      try {
        // Use Vite dev server WebSocket endpoint (not NCO 6201)
        const wsUrl = `ws://${window.location.host}/ws/ai-live-status`;
        const ws = new WebSocket(wsUrl);

        ws.onopen = () => {
          setWsConnected(true);
          retryCount = 0; // Reset retry count on successful connection
          globalStore.wsDisabledUntil = 0; // Re-enable WS
          log.debug('[useNCOAIStatus] WebSocket connected');
        };

        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data as string);

            // Handle full provider map (initial_status or status_update with providers object)
            if ((data.type === 'initial_status' || data.type === 'status_update') && data.providers && typeof data.providers === 'object') {
              const now = new Date().toISOString();
              for (const [key, val] of Object.entries(data.providers)) {
                const provider = key as AIProvider;
                const pd = val as Record<string, unknown>;
                if (ALL_AI_PROVIDERS.includes(provider)) {
                  globalStore.providers.set(provider, {
                    provider,
                    status: (pd.status as AIProviderStatusType) || 'offline',
                    isConnected: (pd.isConnected as boolean) ?? false,
                    activeTask: pd.activeTask as ActiveTaskInfo | undefined,
                    queueLength: (pd.queueLength as number) ?? 0,
                    completedTasks: (pd.completedTasks as number) ?? 0,
                    isRateLimited: (pd.isRateLimited as boolean) ?? false,
                    updatedAt: now,
                  });
                }
              }
              globalStore.lastFetch = Date.now();
              globalStore.isInitialized = true;
              globalStore.consecutiveErrors = 0;
              globalStore.hasWorkingProviders = Array.from(globalStore.providers.values()).some(p => p.status === 'working');
              persistToSessionStorage();
              notifySubscribers();
              return;
            }

            // Handle single provider update (provider_status message)
            if (data.type === 'provider_status' && data.provider) {
              const existing = globalStore.providers.get(data.provider);
              if (existing) {
                globalStore.providers.set(data.provider, {
                  ...existing,
                  status: data.status || existing.status,
                  isConnected: data.daemonRunning ?? existing.isConnected,
                  activeTask: data.activeTask || existing.activeTask,
                  queueLength: data.queueLength ?? existing.queueLength,
                  updatedAt: new Date().toISOString(),
                });
                notifySubscribers();
              }
            }
          } catch {
            // Ignore parse errors
          }
        };

        ws.onclose = () => {
          setWsConnected(false);
          // Attempt reconnect with exponential backoff
          if (!isCleaningUp && retryCount < CONFIG.WS_MAX_RETRIES) {
            retryCount++;
            const delay = Math.min(
              CONFIG.WS_RECONNECT_DELAY_BASE * Math.pow(1.5, retryCount - 1),
              CONFIG.WS_RECONNECT_DELAY_MAX
            );
            logger.info(`[useNCOAIStatus] WebSocket closed, retry ${retryCount}/${CONFIG.WS_MAX_RETRIES} in ${Math.round(delay / 1000)}s`);
            reconnectTimeout = setTimeout(connectWS, delay);
          } else if (retryCount >= CONFIG.WS_MAX_RETRIES) {
            // Max retries reached - disable WS temporarily but set up recovery
            globalStore.wsDisabledUntil = Date.now() + CONFIG.WS_RECOVERY_INTERVAL;
            log.warn(`[useNCOAIStatus] WebSocket max retries reached, will retry in ${CONFIG.WS_RECOVERY_INTERVAL / 1000}s`);
          }
        };

        ws.onerror = () => {
          setWsConnected(false);
        };

        wsRef.current = ws;
      } catch {
        setWsConnected(false);
      }
    };

    connectWS();

    // Recovery interval: periodically try to re-enable WebSocket after max retries
    recoveryInterval = setInterval(() => {
      if (!isCleaningUp && globalStore.wsDisabledUntil > 0 && Date.now() >= globalStore.wsDisabledUntil) {
        log.debug('[useNCOAIStatus] WebSocket recovery: attempting reconnect');
        retryCount = 0; // Reset for new attempt cycle
        globalStore.wsDisabledUntil = 0;
        connectWS();
      }
    }, CONFIG.WS_RECOVERY_INTERVAL);

    return () => {
      isCleaningUp = true;
      if (reconnectTimeout) {
        clearTimeout(reconnectTimeout);
      }
      if (recoveryInterval) {
        clearInterval(recoveryInterval);
      }
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [enableWebSocket]);

  // Computed values
  const summary = useMemo(() => calculateAIStatusSummary(providers), [providers]);

  const getProviderStatus = useCallback(
    (provider: AIProvider) => providers.find((p) => p.provider === provider),
    [providers]
  );

  const getProvidersByStatus = useCallback(
    (status: AIProviderStatusType) => providers.filter((p) => p.status === status),
    [providers]
  );

  const hasWorkingProviders = useMemo(
    () => providers.some((p) => p.status === 'working'),
    [providers]
  );

  const workingCount = useMemo(
    () => providers.filter((p) => p.status === 'working').length,
    [providers]
  );

  return {
    providers,
    summary,
    isLoading,
    error,
    lastUpdated,
    refresh,
    getProviderStatus,
    getProvidersByStatus,
    hasWorkingProviders,
    workingCount,
    wsConnected,
  };
}

// ============================================================================
// Convenience Hooks
// ============================================================================

/**
 * Get status for a single provider
 */
export function useProviderStatus(provider: AIProvider): AIProviderStatusInfo | null {
  const { getProviderStatus } = useNCOAIStatus();
  return getProviderStatus(provider) || null;
}

/**
 * Get only working providers
 */
export function useWorkingProviders(): AIProviderStatusInfo[] {
  const { providers } = useNCOAIStatus({ filterStatus: ['working'] });
  return providers;
}

/**
 * Get status summary only (lightweight)
 */
export function useAIStatusSummary(): AIStatusSummary {
  const { summary } = useNCOAIStatus();
  return summary;
}

// ============================================================================
// Export types for consumers
// ============================================================================

export type {
  AIProviderStatusInfo,
  AIStatusSummary,
  ActiveTaskInfo,
  AIProviderStatusType,
};

export {
  AI_STATUS_PRIORITY,
  determineProviderStatus,
  calculateAIStatusSummary,
} from '@/types/ai-provider';
