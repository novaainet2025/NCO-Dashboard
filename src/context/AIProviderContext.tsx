/**
import { Save } from 'lucide-react';

 * AI Provider Context - Enhanced
 * Centralized state management for AI providers across the dashboard
 * Real-time sync across all components: Chat, Tasks, Monitoring, Health, etc.
 */

import React, { createContext, useContext, useState, useEffect, useCallback, useRef, useMemo, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { queryKeys, getCacheConfig, StaleTime, CacheTime, RefetchInterval } from '../lib/query-client-config';
import type { AIProviderConfig } from '../pages/AISettingsPage';

// Event names for cross-component communication
export const AI_PROVIDER_EVENTS = {
  UPDATED: 'ai-providers-updated',
  ENABLED: 'ai-provider-enabled',
  DISABLED: 'ai-provider-disabled',
  ADDED: 'ai-provider-added',
  REMOVED: 'ai-provider-removed',
  STATUS_CHANGED: 'ai-provider-status-changed',
} as const;

interface AIProviderContextType {
  // State
  providers: AIProviderConfig[];
  enabledProviders: AIProviderConfig[];
  onlineProviders: AIProviderConfig[];
  disabledProviders: AIProviderConfig[];
  isLoading: boolean;
  lastUpdated: number;

  // Actions
  refreshProviders: () => Promise<void>;
  updateProvider: (id: string, updates: Partial<AIProviderConfig>) => void;
  toggleProvider: (id: string) => void;
  addProvider: (provider: Omit<AIProviderConfig, 'id' | 'createdAt' | 'updatedAt'>) => void;
  removeProvider: (id: string) => void;
  saveProviders: () => Promise<void>;

  // Getters
  getProvider: (id: string) => AIProviderConfig | undefined;
  isProviderEnabled: (id: string) => boolean;
  isProviderOnline: (id: string) => boolean;
  getProviderIds: () => string[];
  getEnabledProviderIds: () => string[];
}

const AIProviderContext = createContext<AIProviderContextType | null>(null);

const STORAGE_KEY = 'nco_ai_providers';

// NCO Backend API endpoint for AI providers (centralized source of truth)
const NCO_API_ENDPOINT = '/api/ai-providers';

// Default providers with detailed configuration (9 AI providers)
const DEFAULT_PROVIDERS: AIProviderConfig[] = [
  {
    id: 'claude-code',
    name: 'claude-code',
    displayName: 'Claude Code',
    enabled: true,
    status: 'unknown',
    color: 'bg-orange-500',
    icon: 'zap',
    features: { streaming: true, discussion: true, parallel: true, consensus: true },
    rateLimit: { requestsPerMinute: 50, tokensPerMinute: 100000 },
    createdAt: Date.now(),
    updatedAt: Date.now()
  },
  {
    id: 'gemini',
    name: 'gemini',
    displayName: 'Gemini CLI',
    enabled: true,
    status: 'unknown',
    color: 'bg-green-500',
    icon: 'bot',
    features: { streaming: true, discussion: true, parallel: true, consensus: true },
    rateLimit: { requestsPerMinute: 60, tokensPerMinute: 100000 },
    createdAt: Date.now(),
    updatedAt: Date.now()
  },
  {
    id: 'gemini-api',
    name: 'gemini-api',
    displayName: 'Gemini API',
    enabled: true,
    status: 'unknown',
    color: 'bg-violet-500',
    icon: 'bot',
    features: { streaming: true, discussion: true, parallel: true, consensus: true },
    rateLimit: { requestsPerMinute: 60, tokensPerMinute: 100000 },
    createdAt: Date.now(),
    updatedAt: Date.now()
  },
  {
    id: 'codex',
    name: 'codex',
    displayName: 'OpenAI Codex',
    enabled: true,
    status: 'unknown',
    color: 'bg-blue-500',
    icon: 'cpu',
    features: { streaming: true, discussion: true, parallel: true, consensus: true },
    rateLimit: { requestsPerMinute: 20, tokensPerMinute: 40000 },
    createdAt: Date.now(),
    updatedAt: Date.now()
  },
  {
    id: 'ollama',
    name: 'ollama',
    displayName: 'Ollama (Local)',
    enabled: true,
    status: 'unknown',
    color: 'bg-amber-500',
    icon: 'terminal',
    endpoint: 'http://localhost:11434',
    features: { streaming: true, discussion: true, parallel: true, consensus: true },
    createdAt: Date.now(),
    updatedAt: Date.now()
  },
  {
    id: 'copilot',
    name: 'copilot',
    displayName: 'GitHub Copilot',
    enabled: true,
    status: 'unknown',
    color: 'bg-pink-500',
    icon: 'bot',
    features: { streaming: true, discussion: true, parallel: true, consensus: true },
    createdAt: Date.now(),
    updatedAt: Date.now()
  },
  {
    id: 'cursor-agent',
    name: 'cursor-agent',
    displayName: 'Cursor Agent',
    enabled: true,
    status: 'unknown',
    color: 'bg-cyan-500',
    icon: 'cpu',
    features: { streaming: true, discussion: true, parallel: true, consensus: true },
    createdAt: Date.now(),
    updatedAt: Date.now()
  },
  {
    id: 'aider',
    name: 'aider',
    displayName: 'Aider',
    enabled: true,
    status: 'unknown',
    color: 'bg-teal-500',
    icon: 'terminal',
    features: { streaming: true, discussion: true, parallel: true, consensus: true },
    rateLimit: { requestsPerMinute: 30, tokensPerMinute: 50000 },
    createdAt: Date.now(),
    updatedAt: Date.now()
  },
  {
    id: 'opencode',
    name: 'opencode',
    displayName: 'OpenCode (75+ LLMs)',
    enabled: true,
    status: 'unknown',
    color: 'bg-cyan-600',
    icon: 'zap',
    features: { streaming: true, discussion: true, parallel: true, consensus: true },
    rateLimit: { requestsPerMinute: 60, tokensPerMinute: 100000 },
    createdAt: Date.now(),
    updatedAt: Date.now()
  },
];

// Helper to dispatch custom events (async to avoid re-entrant updates)
function dispatchProviderEvent(eventName: string, detail?: any) {
  // Use setTimeout to dispatch events outside of React's render cycle
  // This prevents re-entrant state updates when listeners receive the event
  setTimeout(() => {
    window.dispatchEvent(new CustomEvent(eventName, { detail }));
    // [REMOVED] console.log(`[AIProviderContext] Event dispatched: ${eventName}`, detail);
  }, 0);
}

export function AIProviderProvider({ children }: { children: ReactNode }) {
  // CRITICAL FIX: Initialize with DEFAULT_PROVIDERS instead of empty array
  // This prevents "AI: 0/9" flickering during page navigation when useQuery is fetching
  // Without this, isProviderEnabled() returns false for all providers until query completes
  const [providers, setProviders] = useState<AIProviderConfig[]>(DEFAULT_PROVIDERS);
  const [lastUpdated, setLastUpdated] = useState(Date.now());

  // React Query를 사용하여 AI 프로바이더 데이터 가져오기 (캐싱 활용)
  const providersQueryKey = queryKeys.aiProviders.all();
  const providersCacheConfig = getCacheConfig(providersQueryKey);

  // AI 프로바이더 설정 데이터 (병렬 처리 1)
  const {
    data: providersData,
    isLoading: isLoadingProviders,
    refetch: refetchProviders,
  } = useQuery({
    queryKey: providersQueryKey,
    queryFn: async () => {
      // Primary: Fetch from NCO backend API (centralized source of truth)
      const response = await fetch(NCO_API_ENDPOINT);
      if (!response.ok) {
        throw new Error(`Failed to fetch AI providers: ${response.status}`);
      }
      const data = await response.json();

      // Handle both response formats:
      // Format 1: { providers: [...] } (NCO backend)
      // Format 2: { success: true, data: [...] } (legacy)
      let loadedProviders: AIProviderConfig[];
      if (data.providers && Array.isArray(data.providers)) {
        // NCO backend format - merge with DEFAULT_PROVIDERS for full config
        loadedProviders = data.providers.map((p: { id: string; name?: string; enabled?: boolean; status?: string }) => {
          const defaultProvider = DEFAULT_PROVIDERS.find(dp => dp.id === p.id);
          return defaultProvider ? {
            ...defaultProvider,
            enabled: p.enabled ?? defaultProvider.enabled,
            status: p.status ?? defaultProvider.status,
          } : {
            id: p.id,
            name: p.id,
            displayName: p.name || p.id,
            enabled: p.enabled ?? true,
            status: p.status ?? 'unknown',
            color: 'bg-gray-500',
            icon: 'bot',
            features: { streaming: true, discussion: true, parallel: true, consensus: true },
            createdAt: Date.now(),
            updatedAt: Date.now(),
          };
        });
      } else if (data.success && data.data) {
        // Legacy format
        loadedProviders = data.data as AIProviderConfig[];
      } else {
        throw new Error('Invalid response format');
      }

      // Also update localStorage as fallback cache
      localStorage.setItem(STORAGE_KEY, JSON.stringify(loadedProviders));

      return {
        providers: loadedProviders,
        lastUpdated: data.lastUpdated || Date.now(),
      };
    },
    staleTime: providersCacheConfig.staleTime,
    gcTime: providersCacheConfig.gcTime,
    refetchInterval: providersCacheConfig.refetchInterval,
    retry: 2, // Retry up to 2 times on failure
    retryDelay: 1000,
    // Fallback to localStorage if query fails
    placeholderData: () => {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const loadedProviders = JSON.parse(saved) as AIProviderConfig[];
          return {
            providers: loadedProviders,
            lastUpdated: Date.now(),
          };
        }
      } catch (error) {
        // Invalid localStorage data
      }
      return {
        providers: DEFAULT_PROVIDERS,
        lastUpdated: Date.now(),
      };
    },
  });

  // AI 프로바이더 런타임 상태 데이터 (병렬 처리 2 - 별도 쿼리로 분리하여 캐싱 최적화)
  const statusQueryKey = ['ai-providers', 'status'] as const;
  const statusCacheConfig = getCacheConfig(statusQueryKey);

  const {
    data: statusData,
    isLoading: isLoadingStatus,
  } = useQuery({
    queryKey: statusQueryKey,
    queryFn: async () => {
      const statusResponse = await fetch('/api/chat/ais');
      if (!statusResponse.ok) {
        throw new Error(`Failed to fetch AI provider status: ${statusResponse.status}`);
      }
      const statusData = await statusResponse.json();
      return statusData.ais || [];
    },
    staleTime: StaleTime.HEALTH, // 30초 - 상태는 자주 변경될 수 있음
    gcTime: CacheTime.FREQUENT, // 5분 캐시
    refetchInterval: RefetchInterval.HEALTH, // 30초마다 백그라운드 갱신
    retry: 1, // 상태 API는 실패해도 기본 데이터로 계속 진행 가능
    retryDelay: 1000,
    // 상태 API 실패 시 빈 배열 반환 (기본 데이터로 계속 진행)
    placeholderData: () => [],
  });

  // 두 쿼리 결과 병합 (useMemo로 최적화)
  const isLoading = isLoadingProviders || isLoadingStatus;

  // 병합된 프로바이더 데이터 (상태 정보 포함)
  const mergedProvidersData = useMemo(() => {
    if (!providersData) return null;

    let mergedProviders = providersData.providers;

    // 상태 데이터가 있으면 병합
    if (statusData && statusData.length > 0) {
      mergedProviders = mergedProviders.map((p: AIProviderConfig) => {
        const apiProvider = statusData.find((a: any) => a.id === p.id || a.name === p.name);
        if (apiProvider) {
          return {
            ...p,
            status: apiProvider.isRunning ? 'online' :
                    apiProvider.status === 'error' ? 'error' : 'offline',
          };
        }
        return p;
      });
    }

    return {
      providers: mergedProviders,
      lastUpdated: providersData.lastUpdated,
    };
  }, [providersData, statusData]);

  // Update providers state when merged data changes
  // Use JSON comparison to prevent infinite loops from object reference changes
  const mergedProvidersJson = mergedProvidersData ? JSON.stringify(mergedProvidersData.providers) : null;

  useEffect(() => {
    if (mergedProvidersData && mergedProvidersJson) {
      setProviders(prev => {
        const prevJson = JSON.stringify(prev);
        if (prevJson === mergedProvidersJson) {
          return prev; // No actual change, prevent re-render
        }
        return mergedProvidersData.providers;
      });
      // Only update lastUpdated if providers actually changed
      setLastUpdated(prev => {
        if (prev === mergedProvidersData.lastUpdated) {
          return prev;
        }
        return mergedProvidersData.lastUpdated;
      });
    }
     
  }, [mergedProvidersJson]);

  // Fallback: Load from localStorage if query fails and no placeholder data
  useEffect(() => {
    if (!mergedProvidersData && !isLoading) {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        const loadedProviders = saved ? JSON.parse(saved) : DEFAULT_PROVIDERS;
        setProviders(loadedProviders);
        setLastUpdated(Date.now());
      } catch (error) {
        setProviders(DEFAULT_PROVIDERS);
      }
    }
  }, [mergedProvidersData, isLoading]);

  // refreshProviders 함수는 refetch를 래핑
  const refreshProviders = useCallback(async () => {
    await refetchProviders();
  }, [refetchProviders]);

  // Sync providers to NCO backend (centralized source of truth)
  const syncToBackend = useCallback(async (updated: AIProviderConfig[]) => {
    try {
      const response = await fetch(NCO_API_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ providers: updated }),
      });
      if (response.ok) {
        // [REMOVED] console.log('[AIProviderContext] Synced to NCO backend');
      } else {
        // [REMOVED] console.warn('[AIProviderContext] NCO backend sync failed:', response.status);
      }
    } catch (e) {
      // [REMOVED] console.warn('[AIProviderContext] NCO backend sync failed:', e);
    }
  }, []);

  // Save providers to NCO backend and notify all components
  const saveProviders = useCallback(async () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(providers));
      setLastUpdated(Date.now());

      // Sync to NCO backend (centralized source of truth)
      await syncToBackend(providers);

      // Dispatch global update event
      dispatchProviderEvent(AI_PROVIDER_EVENTS.UPDATED, providers);
    } catch (error) {
      // [REMOVED] console.error('[AIProviderContext] Failed to save providers:', error);
    }
  }, [providers, syncToBackend]);

  // Unified pending side effects tracking
  type PendingSideEffect =
    | { type: 'toggle'; providers: AIProviderConfig[]; toggledId: string; newEnabled: boolean }
    | { type: 'update'; providers: AIProviderConfig[] }
    | { type: 'add'; providers: AIProviderConfig[]; newProvider: AIProviderConfig }
    | { type: 'remove'; providers: AIProviderConfig[]; removedId: string; removedProvider?: AIProviderConfig };

  const pendingSideEffectRef = useRef<PendingSideEffect | null>(null);

  // Update a specific provider - pure state update only
  const updateProvider = useCallback((id: string, updates: Partial<AIProviderConfig>) => {
    setProviders(prev => {
      const updated = prev.map(p =>
        p.id === id ? { ...p, ...updates, updatedAt: Date.now() } : p
      );
      pendingSideEffectRef.current = { type: 'update', providers: updated };
      return updated;
    });
    setLastUpdated(Date.now());
  }, []);

  // Toggle provider enabled state - pure state update only
  const toggleProvider = useCallback((id: string) => {
    setProviders(prev => {
      const provider = prev.find(p => p.id === id);
      if (!provider) return prev;

      const newEnabled = !provider.enabled;
      const updatedProviders = prev.map(p =>
        p.id === id ? { ...p, enabled: newEnabled, updatedAt: Date.now() } : p
      );

      pendingSideEffectRef.current = { type: 'toggle', providers: updatedProviders, toggledId: id, newEnabled };
      return updatedProviders;
    });
    setLastUpdated(Date.now());
  }, []);

  // Unified side effects handler - runs once per actual state commit
  // Using lastUpdated instead of providers to prevent infinite loops
  useEffect(() => {
    const pending = pendingSideEffectRef.current;
    if (!pending) return;

    // Clear immediately to prevent re-execution
    pendingSideEffectRef.current = null;

    const { providers: updatedProviders } = pending;

    // Save to localStorage
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedProviders));

    // Dispatch events based on type
    switch (pending.type) {
      case 'toggle':
        dispatchProviderEvent(
          pending.newEnabled ? AI_PROVIDER_EVENTS.ENABLED : AI_PROVIDER_EVENTS.DISABLED,
          { id: pending.toggledId, enabled: pending.newEnabled }
        );
        break;
      case 'add':
        dispatchProviderEvent(AI_PROVIDER_EVENTS.ADDED, pending.newProvider);
        break;
      case 'remove':
        dispatchProviderEvent(AI_PROVIDER_EVENTS.REMOVED, {
          id: pending.removedId,
          provider: pending.removedProvider
        });
        break;
    }
    dispatchProviderEvent(AI_PROVIDER_EVENTS.UPDATED, updatedProviders);

    // Sync to NCO backend
    syncToBackend(updatedProviders);
     
  }, [lastUpdated, syncToBackend]); // Use lastUpdated instead of providers to prevent loops

  // Add new provider - pure state update only
  const addProvider = useCallback((provider: Omit<AIProviderConfig, 'id' | 'createdAt' | 'updatedAt'>) => {
    const newProvider: AIProviderConfig = {
      ...provider,
      id: provider.name.toLowerCase().replace(/\s+/g, '-'),
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    setProviders(prev => {
      const updated = [...prev, newProvider];
      pendingSideEffectRef.current = { type: 'add', providers: updated, newProvider };
      return updated;
    });
    setLastUpdated(Date.now());
  }, []);

  // Remove provider - pure state update only
  const removeProvider = useCallback((id: string) => {
    setProviders(prev => {
      const removed = prev.find(p => p.id === id);
      const updated = prev.filter(p => p.id !== id);
      pendingSideEffectRef.current = { type: 'remove', providers: updated, removedId: id, removedProvider: removed };
      return updated;
    });
    setLastUpdated(Date.now());
  }, []);

  // Initial load는 useQuery가 자동으로 처리하므로 제거
  // useEffect(() => {
  //   refreshProviders();
  // }, [refreshProviders]);

  // NOTE: Removed the AI_PROVIDER_EVENTS.UPDATED listener here
  // The context itself dispatches this event, so listening to it would cause
  // duplicate state updates. External components should use useProviderUpdates()
  // hook to listen for changes, not this context.

  // Periodic refresh disabled - 채팅 내용 유지를 위해 자동 새로고침 비활성화
  // useEffect(() => {
  //   const interval = setInterval(() => {
  //     refreshProviders();
  //   }, 30000);
  //   return () => clearInterval(interval);
  // }, [refreshProviders]);

  // Memoize computed values to prevent unnecessary re-renders
  const enabledProviders = React.useMemo(
    () => providers.filter(p => p.enabled),
    [providers]
  );
  const onlineProviders = React.useMemo(
    () => providers.filter(p => p.enabled && p.status === 'online'),
    [providers]
  );
  const disabledProviders = React.useMemo(
    () => providers.filter(p => !p.enabled),
    [providers]
  );

  // Memoize provider IDs for stable references
  const providerIds = React.useMemo(() => providers.map(p => p.id), [providers]);
  const enabledProviderIds = React.useMemo(() => enabledProviders.map(p => p.id), [enabledProviders]);

  // Getter functions - use memoized values instead of recalculating
  const getProvider = useCallback((id: string) => {
    return providers.find(p => p.id === id);
  }, [providers]);

  const isProviderEnabled = useCallback((id: string) => {
    const provider = providers.find(p => p.id === id);
    return provider?.enabled ?? false;
  }, [providers]);

  const isProviderOnline = useCallback((id: string): boolean => {
    const provider = providers.find(p => p.id === id);
    return Boolean(provider?.enabled && provider?.status === 'online');
  }, [providers]);

  // Use memoized values for stable callbacks
  const getProviderIds = useCallback(() => providerIds, [providerIds]);

  const getEnabledProviderIds = useCallback(() => enabledProviderIds, [enabledProviderIds]);

  return (
    <AIProviderContext.Provider
      value={{
        providers,
        enabledProviders,
        onlineProviders,
        disabledProviders,
        isLoading,
        lastUpdated,
        refreshProviders,
        updateProvider,
        toggleProvider,
        addProvider,
        removeProvider,
        saveProviders,
        getProvider,
        isProviderEnabled,
        isProviderOnline,
        getProviderIds,
        getEnabledProviderIds,
      }}
    >
      {children}
    </AIProviderContext.Provider>
  );
}

export function useAIProviders() {
  const context = useContext(AIProviderContext);
  if (!context) {
    throw new Error('useAIProviders must be used within AIProviderProvider');
  }
  return context;
}

// Convenience hooks
export function useEnabledProviderIds() {
  const { enabledProviders } = useAIProviders();
  return enabledProviders.map(p => p.id);
}

export function useOnlineProviderIds() {
  const { onlineProviders } = useAIProviders();
  return onlineProviders.map(p => p.id);
}

// Hook for subscribing to provider changes
// Uses ref to avoid re-subscribing on every callback change
export function useProviderUpdates(callback: (providers: AIProviderConfig[]) => void) {
  const callbackRef = useRef(callback);

  // Update ref when callback changes (no effect re-run)
  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  // Only subscribe once
  useEffect(() => {
    const handler = (e: CustomEvent<AIProviderConfig[]>) => {
      callbackRef.current(e.detail);
    };
    window.addEventListener(AI_PROVIDER_EVENTS.UPDATED, handler as EventListener);
    return () => {
      window.removeEventListener(AI_PROVIDER_EVENTS.UPDATED, handler as EventListener);
    };
  }, []); // Empty deps - subscribe once
}

// AIInfo type for compatibility with chat components
export interface AIInfoFromContext {
  id: string;
  name: string;
  status: string;
  isRunning: boolean;
  pid: string | null;
  queueSize: number;
  lastHeartbeat: number;
  isRateLimited: boolean;
  rateLimitInfo?: {
    resetTime?: number;
    remaining?: number;
    limit?: number;
    resetIn?: number;
  } | null;
  color: string;
}

// Convert AIProviderConfig to AIInfo format for chat components
function providerToAIInfo(provider: AIProviderConfig): AIInfoFromContext {
  // Consider enabled providers as running if status is online or unknown
  // (unknown status means we haven't checked yet, not that it's offline)
  const isRunning = provider.enabled && (provider.status === 'online' || provider.status === 'unknown' || !provider.status);

  return {
    id: provider.id,
    name: provider.displayName || provider.name,
    status: provider.status || 'unknown',
    isRunning,
    pid: null,
    queueSize: 0,
    lastHeartbeat: provider.updatedAt || Date.now(),
    isRateLimited: false,
    rateLimitInfo: null,
    color: provider.color || 'bg-gray-500',
  };
}

// Hook to get providers as AIInfo array (for chat components)
// Safe version that won't throw if used outside provider
export function useAIProvidersAsAIInfo(): {
  availableAIs: AIInfoFromContext[];
  isLoading: boolean;
  refreshProviders: () => Promise<void>;
} {
  const context = useContext(AIProviderContext);

  // If context is not available, return empty array (graceful fallback)
  if (!context) {
    // [REMOVED] console.warn('[useAIProvidersAsAIInfo] Used outside AIProviderProvider, returning empty');
    return {
      availableAIs: [],
      isLoading: false,
      refreshProviders: async () => {},
    };
  }

  const { enabledProviders, isLoading, refreshProviders } = context;
  const availableAIs = enabledProviders.map(providerToAIInfo);

  return {
    availableAIs,
    isLoading,
    refreshProviders,
  };
}
