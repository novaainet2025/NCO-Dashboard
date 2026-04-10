/**
 * TanStack Query Client Configuration
 *
 * Optimized caching strategy for NCO Dashboard API responses:
 * - Rate limit status: Frequent updates (5s stale, 30s cache)
 * - AI provider health: Moderate caching (30s stale, 5m cache)
 * - Static configuration: Aggressive caching (5m stale, 30m cache)
 * - Real-time data: Short-lived (2s stale, 1m cache)
 *
 * Features:
 * - Query deduplication (prevents concurrent identical requests)
 * - Background refetching for critical data
 * - Automatic retry with exponential backoff
 * - Smart cache invalidation
 * - Network mode detection
 */

import { QueryClient, DefaultOptions } from '@tanstack/react-query';

/**
 * Cache time constants (in milliseconds)
 */
export const CacheTime = {
  // Real-time data (tasks, queue status)
  REALTIME: 1 * 60 * 1000,        // 1 minute

  // Frequently updated (rate limits, health)
  FREQUENT: 5 * 60 * 1000,        // 5 minutes

  // Moderately stable (stats, performance)
  MODERATE: 10 * 60 * 1000,       // 10 minutes

  // Static/Config (workspaces, AI models)
  STATIC: 30 * 60 * 1000,         // 30 minutes

  // Infinite (never auto-remove)
  INFINITE: Infinity,
} as const;

/**
 * Stale time constants (in milliseconds)
 */
export const StaleTime = {
  // Real-time data - refresh frequently
  REALTIME: 2 * 1000,             // 2 seconds

  // Rate limits - check every 5s
  RATE_LIMIT: 5 * 1000,           // 5 seconds

  // Health status - check every 30s
  HEALTH: 30 * 1000,              // 30 seconds

  // Stats/Performance - check every minute
  STATS: 60 * 1000,               // 1 minute

  // Config data - check every 5 minutes
  CONFIG: 5 * 60 * 1000,          // 5 minutes

  // Static data - rarely changes
  STATIC: 15 * 60 * 1000,         // 15 minutes
} as const;

/**
 * Default query options with optimized caching
 */
const defaultQueryOptions: DefaultOptions = {
  queries: {
    // Stale time: How long data is considered fresh
    staleTime: StaleTime.REALTIME,

    // Cache time: How long inactive data is kept in cache
    gcTime: CacheTime.FREQUENT, // TanStack Query v5 uses gcTime instead of cacheTime

    // Retry configuration
    retry: (failureCount, error) => {
      // Don't retry 4xx errors (client errors)
      if (error instanceof Error && 'statusCode' in error) {
        const statusCode = (error as { statusCode?: number }).statusCode;
        if (statusCode && statusCode >= 400 && statusCode < 500) {
          return false;
        }
      }
      // Retry up to 3 times for network errors
      return failureCount < 3;
    },

    // Retry delay with exponential backoff
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),

    // Refetch configuration
    // 🔥 채팅 내용 유지를 위해 자동 새로고침 비활성화
    refetchOnWindowFocus: false,     // Disabled: prevents chat history loss on tab switch
    refetchOnMount: true,            // Refetch when component mounts
    refetchOnReconnect: false,       // Disabled: prevents chat history loss on reconnect

    // Network mode (online, always, or offlineFirst)
    networkMode: 'online',           // Only fetch when online

    // Query deduplication
    // Automatically deduplicates concurrent identical queries
    // This is enabled by default in TanStack Query v5

    // Structural sharing (reduces re-renders)
    structuralSharing: true,
  },

  mutations: {
    // Retry configuration for mutations
    retry: 1,
    retryDelay: 1000,

    // Network mode
    networkMode: 'online',
  },
};

/**
 * Create optimized Query Client instance
 */
export function createOptimizedQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: defaultQueryOptions,
  });
}

/**
 * Query key factory with consistent structure
 * Helps with cache invalidation and debugging
 */
export const queryKeys = {
  // Real-time data (short stale time, frequent updates)
  tasks: (filters?: Record<string, unknown>) => ['tasks', filters] as const,
  task: (id: string) => ['tasks', id] as const,
  queues: () => ['queues'] as const,

  // Frequently updated data (moderate stale time)
  stats: () => ['stats'] as const,
  daemons: () => ['daemons'] as const,

  // Health monitoring (30s stale time)
  health: {
    all: () => ['health'] as const,
    provider: (provider: string) => ['health', provider] as const,
    system: () => ['health', 'system'] as const,
  },

  // Rate limits (5s stale time for critical monitoring)
  rateLimit: {
    all: () => ['rateLimit'] as const,
    provider: (provider: string) => ['rateLimit', provider] as const,
    history: () => ['rateLimit', 'history'] as const,
  },

  // Performance metrics (1m stale time)
  performance: {
    all: () => ['performance'] as const,
    ai: () => ['performance', 'ai'] as const,
    leaderboard: () => ['performance', 'leaderboard'] as const,
    stats: () => ['performance', 'stats'] as const,
  },

  // Configuration (5m stale time, rarely changes)
  config: {
    workspaces: () => ['config', 'workspaces'] as const,
    mcps: () => ['config', 'mcps'] as const,
    skills: () => ['config', 'skills'] as const,
    aiModels: () => ['config', 'aiModels'] as const,
    mcpServers: () => ['config', 'mcpServers'] as const,
  },

  // System status (10s stale time)
  system: {
    status: () => ['system', 'status'] as const,
  },

  // AI Providers (2m stale time, moderate caching)
  aiProviders: {
    all: () => ['ai-providers'] as const,
    enabled: () => ['ai-providers', 'enabled'] as const,
    status: () => ['ai-providers', 'status'] as const,
  },
} as const;

/**
 * Background refetch intervals for critical data
 * These override the default staleTime for specific use cases
 */
export const RefetchInterval = {
  // Real-time monitoring (active tasks, queues)
  REALTIME: 5 * 1000,             // 5 seconds

  // Rate limits (critical for user experience)
  RATE_LIMIT: 10 * 1000,          // 10 seconds

  // Health monitoring
  HEALTH: 30 * 1000,              // 30 seconds

  // Stats and performance
  STATS: 60 * 1000,               // 1 minute

  // System status
  SYSTEM: 10 * 1000,              // 10 seconds

  // No automatic refetch
  NONE: false,
} as const;

/**
 * Prefetch priorities for improving perceived performance
 * Higher priority data is prefetched earlier
 */
export const PrefetchPriority = {
  CRITICAL: 1,   // Tasks, queues, health
  HIGH: 2,       // Stats, rate limits
  MEDIUM: 3,     // Performance, system
  LOW: 4,        // Config, workspaces
} as const;

/**
 * Helper to determine if data should be background refetched
 */
export function shouldBackgroundRefetch(queryKey: unknown[]): boolean {
  const key = JSON.stringify(queryKey);

  // Always background refetch for critical real-time data
  const criticalPatterns = [
    'tasks',
    'queues',
    'rateLimit',
    'health',
    'daemons',
    'system',
  ];

  return criticalPatterns.some(pattern => key.includes(pattern));
}

/**
 * Get optimal cache configuration for a query key
 */
export function getCacheConfig(queryKey: readonly unknown[]): {
  staleTime: number;
  gcTime: number;
  refetchInterval?: number | false;
} {
  const key = JSON.stringify(queryKey);

  // Real-time data
  if (key.includes('tasks') || key.includes('queues')) {
    return {
      staleTime: StaleTime.REALTIME,
      gcTime: CacheTime.REALTIME,
      refetchInterval: RefetchInterval.REALTIME,
    };
  }

  // Rate limits (critical)
  if (key.includes('rateLimit')) {
    return {
      staleTime: StaleTime.RATE_LIMIT,
      gcTime: CacheTime.FREQUENT,
      refetchInterval: RefetchInterval.RATE_LIMIT,
    };
  }

  // Health monitoring
  if (key.includes('health')) {
    return {
      staleTime: StaleTime.HEALTH,
      gcTime: CacheTime.FREQUENT,
      refetchInterval: RefetchInterval.HEALTH,
    };
  }

  // Stats and performance
  if (key.includes('stats') || key.includes('performance') || key.includes('daemons')) {
    return {
      staleTime: StaleTime.STATS,
      gcTime: CacheTime.MODERATE,
      refetchInterval: RefetchInterval.STATS,
    };
  }

  // System status
  if (key.includes('system')) {
    return {
      staleTime: StaleTime.HEALTH,
      gcTime: CacheTime.FREQUENT,
      refetchInterval: RefetchInterval.SYSTEM,
    };
  }

  // AI Providers (2m stale time, moderate caching - changes infrequently)
  if (key.includes('ai-providers')) {
    return {
      staleTime: 2 * 60 * 1000,  // 2 minutes - changes infrequently
      gcTime: CacheTime.MODERATE, // 10 minutes cache
      refetchInterval: RefetchInterval.STATS, // 1 minute background refetch
    };
  }

  // Configuration (static)
  if (key.includes('config') || key.includes('workspaces') || key.includes('mcps') ||
      key.includes('skills') || key.includes('aiModels') || key.includes('mcpServers')) {
    return {
      staleTime: StaleTime.CONFIG,
      gcTime: CacheTime.STATIC,
      refetchInterval: RefetchInterval.NONE,
    };
  }

  // Default (moderate)
  return {
    staleTime: StaleTime.REALTIME,
    gcTime: CacheTime.FREQUENT,
    refetchInterval: RefetchInterval.NONE,
  };
}

/**
 * Prefetch helper for critical data
 */
export async function prefetchCriticalData(queryClient: QueryClient): Promise<void> {
  // Prefetch in priority order
  const prefetchQueue = [
    // Critical (priority 1)
    { key: queryKeys.health.system(), priority: PrefetchPriority.CRITICAL },
    { key: queryKeys.queues(), priority: PrefetchPriority.CRITICAL },

    // High (priority 2)
    { key: queryKeys.rateLimit.all(), priority: PrefetchPriority.HIGH },
    { key: queryKeys.stats(), priority: PrefetchPriority.HIGH },

    // Medium (priority 3)
    { key: queryKeys.performance.ai(), priority: PrefetchPriority.MEDIUM },
    { key: queryKeys.system.status(), priority: PrefetchPriority.MEDIUM },
  ];

  // Execute prefetches in priority order
  for (const { key } of prefetchQueue.sort((a, b) => a.priority - b.priority)) {
    try {
      await queryClient.prefetchQuery({
        queryKey: key,
        // Prefetch functions would need to be provided by the consuming code
        // This is just the structure
      });
    } catch (error) {
      // [REMOVED] console.warn('[QueryClient] Prefetch failed for', key, error);
    }
  }
}

/**
 * Export configured query client instance
 * Use this singleton throughout the app
 */
export const queryClient = createOptimizedQueryClient();
