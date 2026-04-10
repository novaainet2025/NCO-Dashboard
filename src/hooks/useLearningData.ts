/**
 * Learning Data Hook
 *
 * Provides TanStack Query hooks for fetching Learning Dashboard data
 * from the vite-learning-plugin API endpoints.
 *
 * @module hooks/useLearningData
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { AIProvider, DetectedPattern } from '@/lib/learning/types';
import type { ProviderErrorData, ErrorTrendDataPoint } from '@/components/learning';

// ============================================================================
// API Response Types
// ============================================================================

interface LearningOverviewResponse {
  activeRules: number;
  detectedPatterns: number;
  errorReductionRate: number;
  totalTasks: number;
  successRate: number;
  lastUpdated: number;
}

interface PatternAPIResponse {
  patterns: Array<{
    id: string;
    fingerprint: string;
    patternType: 'frequency' | 'anomaly';
    category: string;
    frequency: number;
    confidence: number;
    providers: string[];
    lastSeen: string;
    samples: string[];
  }>;
}

interface ProviderStatsAPIResponse {
  stats: Array<{
    provider: string;
    totalTasks: number;
    successRate: number;
    errorCount: number;
    avgDuration: number;
  }>;
}

interface TrendAPIResponse {
  trend: Array<{
    timestamp: string;
    success: number;
    failure: number;
    total: number;
    successRate: number;
  }>;
}

interface RulesAPIResponse {
  rules: Array<{
    id: string;
    name: string;
    taskType: string;
    effectiveness: number;
    usageCount: number;
    isActive: boolean;
    lastUsed: string;
    createdAt: string;
  }>;
}

// ============================================================================
// Transformed Types for Components
// ============================================================================

export interface PreventionRule {
  id: string;
  name: string;
  type: string;
  triggerCount: number;
  successRate: number;
  lastTriggered: Date | null;
  isActive: boolean;
}

export interface LearningOverviewData {
  activeRules: number;
  detectedPatterns: number;
  errorReductionRate: number;
  totalTasks: number;
  successRate: number;
  lastUpdated: Date;
}

// ============================================================================
// API Fetch Functions
// ============================================================================

async function fetchLearningOverview(): Promise<LearningOverviewData> {
  const response = await fetch('/api/learning/overview');
  if (!response.ok) {
    throw new Error(`Failed to fetch learning overview: ${response.status}`);
  }
  const data: LearningOverviewResponse = await response.json();
  return {
    ...data,
    lastUpdated: new Date(data.lastUpdated),
  };
}

async function fetchPatterns(limit = 20): Promise<DetectedPattern[]> {
  const response = await fetch(`/api/learning/patterns?limit=${limit}`);
  if (!response.ok) {
    throw new Error(`Failed to fetch patterns: ${response.status}`);
  }
  const data: PatternAPIResponse = await response.json();

  // Transform API response to DetectedPattern type
  return data.patterns.map((p) => ({
    id: p.id,
    signature: p.fingerprint,
    type: 'error' as const,
    matcher: {
      regex: null,
      keywords: [],
      errorCodes: [],
      providers: p.providers as AIProvider[],
      taskTypes: [p.category],
    },
    stats: {
      occurrenceCount: p.frequency,
      firstSeen: new Date(p.lastSeen),
      lastSeen: new Date(p.lastSeen),
      frequency: p.frequency,
      trend: 'stable' as const,
    },
    samples: p.samples.map((taskId) => ({
      errorMessage: `Error in task ${taskId}`,
      provider: p.providers[0] as AIProvider || 'unknown',
      taskType: p.category,
      timestamp: new Date(p.lastSeen),
      taskId,
    })),
    resolution: {
      status: 'unresolved' as const,
      ruleId: null,
      resolvedAt: null,
    },
    confidence: p.confidence,
  }));
}

async function fetchProviderStats(window = '7d'): Promise<ProviderErrorData[]> {
  const response = await fetch(`/api/learning/stats/provider?window=${window}`);
  if (!response.ok) {
    throw new Error(`Failed to fetch provider stats: ${response.status}`);
  }
  const data: ProviderStatsAPIResponse = await response.json();

  // Transform API response to ProviderErrorData type
  return data.stats.map((s) => ({
    provider: s.provider as AIProvider,
    totalErrors: s.errorCount,
    resolvedErrors: Math.floor(s.errorCount * (s.successRate / 100)),
    unresolvedErrors: s.errorCount - Math.floor(s.errorCount * (s.successRate / 100)),
    successRate: s.successRate,
  }));
}

async function fetchTrendData(
  range: '24h' | '7d' | '30d' = '7d'
): Promise<ErrorTrendDataPoint[]> {
  const windowMap = {
    '24h': '24h',
    '7d': '7d',
    '30d': '30d',
  };
  const granularity = range === '24h' ? 'hour' : 'day';

  const response = await fetch(
    `/api/learning/stats/trend?window=${windowMap[range]}&granularity=${granularity}`
  );
  if (!response.ok) {
    throw new Error(`Failed to fetch trend data: ${response.status}`);
  }
  const data: TrendAPIResponse = await response.json();

  // Transform API response to ErrorTrendDataPoint type
  return data.trend.map((t) => {
    const timestamp = new Date(t.timestamp);
    return {
      timestamp: t.timestamp,
      date:
        range === '24h'
          ? timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          : timestamp.toLocaleDateString([], { month: 'short', day: 'numeric' }),
      totalErrors: t.failure,
      resolvedErrors: Math.floor(t.failure * 0.4), // Estimate resolved as 40%
      preventedErrors: Math.floor(t.failure * 0.2), // Estimate prevented as 20%
    };
  });
}

async function fetchRules(limit = 20): Promise<PreventionRule[]> {
  const response = await fetch(`/api/learning/rules?limit=${limit}`);
  if (!response.ok) {
    throw new Error(`Failed to fetch rules: ${response.status}`);
  }
  const data: RulesAPIResponse = await response.json();

  // Transform API response to PreventionRule type
  return data.rules.map((r) => ({
    id: r.id,
    name: r.name,
    type: r.taskType,
    triggerCount: r.usageCount,
    successRate: r.effectiveness,
    lastTriggered: r.lastUsed ? new Date(r.lastUsed) : null,
    isActive: r.isActive,
  }));
}

// ============================================================================
// React Query Hooks
// ============================================================================

/**
 * Fetch learning dashboard overview data
 */
export function useLearningOverview() {
  return useQuery({
    queryKey: ['learning', 'overview'],
    queryFn: fetchLearningOverview,
    staleTime: 30 * 1000, // 30 seconds
    refetchInterval: 60 * 1000, // Refetch every minute
  });
}

/**
 * Fetch detected patterns
 */
export function useLearningPatterns(limit = 20) {
  return useQuery({
    queryKey: ['learning', 'patterns', limit],
    queryFn: () => fetchPatterns(limit),
    staleTime: 30 * 1000,
  });
}

/**
 * Fetch provider error statistics
 */
export function useProviderStats(window: '24h' | '7d' | '30d' = '7d') {
  return useQuery({
    queryKey: ['learning', 'provider-stats', window],
    queryFn: () => fetchProviderStats(window),
    staleTime: 30 * 1000,
  });
}

/**
 * Fetch error trend data
 */
export function useErrorTrend(range: '24h' | '7d' | '30d' = '7d') {
  return useQuery({
    queryKey: ['learning', 'trend', range],
    queryFn: () => fetchTrendData(range),
    staleTime: 30 * 1000,
  });
}

/**
 * Fetch prevention rules
 */
export function usePreventionRules(limit = 20) {
  return useQuery({
    queryKey: ['learning', 'rules', limit],
    queryFn: () => fetchRules(limit),
    staleTime: 30 * 1000,
  });
}

/**
 * Combined hook for all learning dashboard data
 */
export function useLearningDashboard(timeRange: '24h' | '7d' | '30d' = '7d') {
  const overview = useLearningOverview();
  const patterns = useLearningPatterns();
  const providerStats = useProviderStats(timeRange);
  const trend = useErrorTrend(timeRange);
  const rules = usePreventionRules();

  const isLoading =
    overview.isLoading ||
    patterns.isLoading ||
    providerStats.isLoading ||
    trend.isLoading ||
    rules.isLoading;

  const isError =
    overview.isError ||
    patterns.isError ||
    providerStats.isError ||
    trend.isError ||
    rules.isError;

  const refetch = () => {
    overview.refetch();
    patterns.refetch();
    providerStats.refetch();
    trend.refetch();
    rules.refetch();
  };

  return {
    overview: overview.data,
    patterns: patterns.data ?? [],
    providerStats: providerStats.data ?? [],
    trendData: trend.data ?? [],
    rules: rules.data ?? [],
    isLoading,
    isError,
    refetch,
  };
}

// ============================================================================
// Phase 5.2: Health & Scheduler Hooks
// ============================================================================

interface LearningHealthData {
  status: 'healthy' | 'error';
  tasks24h: number;
  failures24h: number;
  unresolvedPatterns: number;
  activeRules: number;
  pendingFeedback: number;
  avgRuleEffectiveness: number;
  errorsPrevented7d: number;
  dbConnected: boolean;
  lastChecked: string;
}

interface SchedulerJob {
  name: string;
  intervalMs: number;
  lastRun: string | null;
  nextRun: string;
  isRunning: boolean;
  runCount: number;
  errorCount: number;
}

interface SchedulerStatus {
  status: 'running' | 'stopped';
  jobs: SchedulerJob[];
  lastChecked: string;
}

async function fetchLearningHealth(): Promise<LearningHealthData> {
  const response = await fetch('/api/learning/health');
  if (!response.ok) {
    throw new Error(`Failed to fetch learning health: ${response.status}`);
  }
  return response.json();
}

async function fetchSchedulerStatus(): Promise<SchedulerStatus> {
  const response = await fetch('/api/learning/scheduler');
  if (!response.ok) {
    throw new Error(`Failed to fetch scheduler status: ${response.status}`);
  }
  return response.json();
}

async function triggerSchedulerJob(jobName: string): Promise<{ success: boolean; message?: string; error?: string }> {
  const response = await fetch(`/api/learning/scheduler/run?job=${jobName}`, {
    method: 'POST',
  });
  return response.json();
}

/**
 * Fetch learning system health status
 */
export function useLearningHealth() {
  return useQuery({
    queryKey: ['learning', 'health'],
    queryFn: fetchLearningHealth,
    staleTime: 10 * 1000, // 10 seconds
    refetchInterval: 30 * 1000, // Refetch every 30 seconds
  });
}

/**
 * Fetch scheduler status
 */
export function useLearningScheduler() {
  return useQuery({
    queryKey: ['learning', 'scheduler'],
    queryFn: fetchSchedulerStatus,
    staleTime: 30 * 1000,
    refetchInterval: 60 * 1000,
  });
}

/**
 * Trigger a scheduler job manually
 */
export function useTriggerSchedulerJob() {
  return {
    trigger: triggerSchedulerJob,
  };
}

// ============================================================================
// Provider Summary Hook (SQLite-based)
// ============================================================================

interface ProviderSummary {
  ai_provider: string;
  total_tasks: number;
  successful_tasks: number;
  failed_tasks: number;
  success_rate: number;
  avg_duration_ms: number;
  last_activity: string;
}

async function fetchProviderSummary(): Promise<ProviderSummary[]> {
  const response = await fetch('/api/learning/provider-summary');
  if (!response.ok) {
    throw new Error(`Failed to fetch provider summary: ${response.status}`);
  }
  const data = await response.json();
  return data.providers;
}

/**
 * Fetch provider summary from SQLite
 */
export function useProviderSummary() {
  return useQuery({
    queryKey: ['learning', 'provider-summary'],
    queryFn: fetchProviderSummary,
    staleTime: 30 * 1000,
  });
}

// ============================================================================
// Phase 6: Interactive Learning Hooks (Self-Perfection Project)
// ============================================================================

export interface RuleProposal {
  proposalId: string;
  basedOnEvents: string[];
  rule: {
    name: string;
    description: string;
    action: string;
  };
  confidence: number;
  createdAt: string;
}

async function fetchRuleProposals(): Promise<RuleProposal[]> {
  const response = await fetch('/api/learning/proposals');
  if (!response.ok) {
    throw new Error(`Failed to fetch rule proposals: ${response.status}`);
  }
  return response.json();
}

async function activateRule(ruleId: string): Promise<{ success: boolean }> {
  const response = await fetch(`/api/learning/rules/activate/${ruleId}`, {
    method: 'POST',
  });
  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.message || 'Failed to activate rule');
  }
  return response.json();
}

/**
 * Fetch pending rule proposals for approval
 */
export function useRuleProposals() {
  return useQuery({
    queryKey: ['learning', 'proposals'],
    queryFn: fetchRuleProposals,
    staleTime: 5 * 1000, // 5 seconds
    refetchInterval: 15 * 1000, // Refetch every 15 seconds
  });
}

/**
 * Activate a proposed rule
 */
export function useActivateRule() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: activateRule,
    onSuccess: () => {
      // Invalidate and refetch active rules and proposals
      queryClient.invalidateQueries({ queryKey: ['learning', 'rules'] });
      queryClient.invalidateQueries({ queryKey: ['learning', 'proposals'] });
    },
  });
}
