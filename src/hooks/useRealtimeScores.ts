/**
 * useRealtimeScores Hook
 *
 * React hook for consuming real-time AI work scores.
 * Connects to the scoring API and provides leaderboard, violations, and stats.
 *
 * @module hooks/useRealtimeScores
 */

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useCallback, useState } from 'react';
import type { AIProvider } from '@/types/ai-provider';

// ============================================================================
// Types
// ============================================================================

export interface ProviderRanking {
  providerId: AIProvider;
  rank: number;
  totalWorks: number;
  avgTotalScore: number;
  avgRuleScore: number;
  avgQualityScore: number;
  successRate: number;
  violationRate: number;
  bestTaskType?: string;
  lastWorkAt?: Date;
  violations24h: number;
}

export interface RuleViolation {
  id: string;
  workId: string;
  providerId: AIProvider;
  violationType: string;
  description: string;
  severity: 'low' | 'medium' | 'high';
  timestamp: Date;
}

export interface ScoringStats {
  totalScores: number;
  avgTotalScore: number;
  avgRuleScore: number;
  avgQualityScore: number;
  totalViolations: number;
  last24hScores: number;
  topProvider?: AIProvider;
  bottomProvider?: AIProvider;
}

export interface RecentScore {
  id: string;
  workId: string;
  workType: string;
  providerId: AIProvider;
  totalScore: number;
  ruleScore: number;
  qualityScore: number;
  timestamp: Date;
  violations: string[];
}

// ============================================================================
// API Functions
// ============================================================================

async function fetchLeaderboard(): Promise<ProviderRanking[]> {
  const response = await fetch('/api/scores/leaderboard');
  if (!response.ok) throw new Error('Failed to fetch leaderboard');
  const data = await response.json();
  // API returns leaderboard array, not rankings
  return (data.leaderboard || data.rankings || []).map((r: any) => ({
    ...r,
    lastWorkAt: r.lastWorkAt ? new Date(r.lastWorkAt) : undefined,
  }));
}

async function fetchViolations(limit = 50): Promise<RuleViolation[]> {
  const response = await fetch(`/api/scores/violations?limit=${limit}`);
  if (!response.ok) throw new Error('Failed to fetch violations');
  const data = await response.json();
  return (data.violations || []).map((v: any) => ({
    id: v.id,
    workId: v.workScoreId,
    providerId: v.providerId,
    violationType: v.violationType,
    description: v.violationMessage,
    severity: v.severity as 'low' | 'medium' | 'high',
    timestamp: new Date(v.createdAt || v.timestamp),
  }));
}

async function fetchStats(): Promise<ScoringStats> {
  const response = await fetch('/api/scores/stats');
  if (!response.ok) throw new Error('Failed to fetch stats');
  const data = await response.json();
  const stats = data.stats || {};
  return {
    totalScores: stats.totalScores || 0,
    avgTotalScore: stats.avgScore || stats.avgTotalScore || 0,
    avgRuleScore: stats.avgRuleScore || 0,
    avgQualityScore: stats.avgQualityScore || 0,
    totalViolations: stats.violations24h || stats.totalViolations || 0,
    last24hScores: stats.totalScores || 0,
    topProvider: stats.topProvider,
    bottomProvider: stats.bottomProvider,
  };
}

async function fetchRecentScores(limit = 20): Promise<RecentScore[]> {
  const response = await fetch(`/api/scores/recent?limit=${limit}`);
  if (!response.ok) throw new Error('Failed to fetch recent scores');
  const data = await response.json();
  return (data.scores || []).map((s: any) => ({
    id: s.id,
    workId: s.workId,
    workType: s.workType,
    providerId: s.providerId,
    totalScore: s.totalScore,
    ruleScore: s.ruleScore,
    qualityScore: s.qualityScore,
    timestamp: new Date(s.createdAt || s.timestamp),
    violations: s.ruleViolations || [],
  }));
}

async function fetchProviderScores(
  providerId: AIProvider,
  limit = 50
): Promise<RecentScore[]> {
  const response = await fetch(`/api/scores/provider/${providerId}?limit=${limit}`);
  if (!response.ok) throw new Error('Failed to fetch provider scores');
  const data = await response.json();
  return (data.scores || []).map((s: any) => ({
    ...s,
    timestamp: new Date(s.timestamp),
  }));
}

// ============================================================================
// Main Hook
// ============================================================================

export interface UseRealtimeScoresOptions {
  /** Auto-refresh interval in ms (0 to disable) */
  refreshInterval?: number;
  /** Enable WebSocket for real-time updates */
  enableWebSocket?: boolean;
}

export interface UseRealtimeScoresResult {
  // Data
  leaderboard: ProviderRanking[];
  violations: RuleViolation[];
  stats: ScoringStats | null;
  recentScores: RecentScore[];

  // Loading states
  isLoading: boolean;
  isRefreshing: boolean;

  // Error state
  error: Error | null;

  // Actions
  refresh: () => void;
  fetchProviderScores: (providerId: AIProvider) => Promise<RecentScore[]>;
}

export function useRealtimeScores(
  options: UseRealtimeScoresOptions = {}
): UseRealtimeScoresResult {
  const { refreshInterval = 30000, enableWebSocket = true } = options;
  const queryClient = useQueryClient();
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Leaderboard query
  const leaderboardQuery = useQuery({
    queryKey: ['scores', 'leaderboard'],
    queryFn: fetchLeaderboard,
    refetchInterval: refreshInterval || undefined,
    staleTime: 10000, // 10 seconds
  });

  // Violations query
  const violationsQuery = useQuery({
    queryKey: ['scores', 'violations'],
    queryFn: () => fetchViolations(50),
    refetchInterval: refreshInterval || undefined,
    staleTime: 10000,
  });

  // Stats query
  const statsQuery = useQuery({
    queryKey: ['scores', 'stats'],
    queryFn: fetchStats,
    refetchInterval: refreshInterval || undefined,
    staleTime: 10000,
  });

  // Recent scores query
  const recentQuery = useQuery({
    queryKey: ['scores', 'recent'],
    queryFn: () => fetchRecentScores(20),
    refetchInterval: refreshInterval || undefined,
    staleTime: 5000, // 5 seconds for recent scores
  });

  // WebSocket connection for real-time updates
  useEffect(() => {
    if (!enableWebSocket) return;

    // Note: WebSocket endpoint would be at /ws/scores
    // Currently not implemented in the plugin, using polling instead
    // TODO: Add WebSocket support in vite-realtime-scoring-plugin.ts

    return () => {
      // Cleanup WebSocket connection
    };
  }, [enableWebSocket]);

  // Manual refresh function
  const refresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['scores', 'leaderboard'] }),
        queryClient.invalidateQueries({ queryKey: ['scores', 'violations'] }),
        queryClient.invalidateQueries({ queryKey: ['scores', 'stats'] }),
        queryClient.invalidateQueries({ queryKey: ['scores', 'recent'] }),
      ]);
    } finally {
      setIsRefreshing(false);
    }
  }, [queryClient]);

  // Fetch scores for specific provider
  const getProviderScores = useCallback(
    async (providerId: AIProvider): Promise<RecentScore[]> => {
      return fetchProviderScores(providerId);
    },
    []
  );

  return {
    // Data
    leaderboard: leaderboardQuery.data || [],
    violations: violationsQuery.data || [],
    stats: statsQuery.data || null,
    recentScores: recentQuery.data || [],

    // Loading states
    isLoading:
      leaderboardQuery.isLoading ||
      violationsQuery.isLoading ||
      statsQuery.isLoading ||
      recentQuery.isLoading,
    isRefreshing,

    // Error
    error:
      leaderboardQuery.error ||
      violationsQuery.error ||
      statsQuery.error ||
      recentQuery.error ||
      null,

    // Actions
    refresh,
    fetchProviderScores: getProviderScores,
  };
}

// ============================================================================
// Provider-specific Hook
// ============================================================================

export interface UseProviderScoresOptions {
  providerId: AIProvider;
  limit?: number;
  refreshInterval?: number;
}

export function useProviderScores(options: UseProviderScoresOptions) {
  const { providerId, limit = 50, refreshInterval = 30000 } = options;

  const query = useQuery({
    queryKey: ['scores', 'provider', providerId],
    queryFn: () => fetchProviderScores(providerId, limit),
    refetchInterval: refreshInterval || undefined,
    staleTime: 10000,
  });

  return {
    scores: query.data || [],
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}

// ============================================================================
// Leaderboard Hook (lightweight)
// ============================================================================

export function useScoreLeaderboard(refreshInterval = 30000) {
  const query = useQuery({
    queryKey: ['scores', 'leaderboard'],
    queryFn: fetchLeaderboard,
    refetchInterval: refreshInterval || undefined,
    staleTime: 10000,
  });

  return {
    rankings: query.data || [],
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}

export default useRealtimeScores;
