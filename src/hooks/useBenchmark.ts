/**
 * Benchmark System Hooks
 *
 * TanStack Query hooks for fetching and managing AI benchmark data.
 * Uses static data as fallback when API is unavailable.
 *
 * @module hooks/useBenchmark
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { AIProvider } from '@/types/ai-provider';
import type {
  BenchmarkTestCase,
  BenchmarkRun,
  BenchmarkResult,
  BenchmarkSummary,
  BenchmarkCategory,
  BenchmarkMode,
  CollaborationMode,
  CollaborationMatrix,
  ProviderBenchmarkSummary,
  LeaderboardEntry,
  StartBenchmarkInput,
  QuickTestInput,
  QuickTestResult,
  CreateTestCaseInput,
  PaginatedResponse,
} from '@/lib/benchmark/types';
import {
  getStaticLeaderboard,
  getStaticCategoryStats,
  getStaticCollaborationMatrix,
} from '@/lib/benchmark/static-data';

// ============================================================================
// API Response Types
// ============================================================================

interface TestCasesResponse {
  success: boolean;
  testCases: BenchmarkTestCase[];
  total: number;
}

interface BenchmarkRunsResponse {
  success: boolean;
  runs: BenchmarkRun[];
  total: number;
  page: number;
  pageSize: number;
}

interface BenchmarkRunDetailResponse {
  success: boolean;
  run: BenchmarkRun;
  results: BenchmarkResult[];
}

interface LeaderboardResponse {
  success: boolean;
  leaderboard: LeaderboardEntry[];
  lastUpdated: string;
}

interface CollaborationMatrixResponse {
  success: boolean;
  matrix: CollaborationMatrix;
}

interface ProviderSummaryResponse {
  success: boolean;
  summary: ProviderBenchmarkSummary;
}

interface CategoryStatsResponse {
  success: boolean;
  stats: Record<BenchmarkCategory, {
    provider: AIProvider;
    score: number;
    count: number;
  }>;
}

interface StartBenchmarkResponse {
  success: boolean;
  runId: string;
  message: string;
}

interface QuickTestResponse {
  success: boolean;
  result?: BenchmarkResult;
  error?: string;
}

// ============================================================================
// API Fetch Functions
// ============================================================================

async function fetchTestCases(
  category?: BenchmarkCategory,
  activeOnly = true
): Promise<BenchmarkTestCase[]> {
  const params = new URLSearchParams();
  if (category) params.set('category', category);
  if (activeOnly) params.set('activeOnly', 'true');

  const response = await fetch(`/api/benchmark/test-cases?${params}`);
  if (!response.ok) {
    throw new Error(`Failed to fetch test cases: ${response.status}`);
  }
  const data: TestCasesResponse = await response.json();
  if (!data.success) {
    throw new Error('API returned unsuccessful response');
  }
  return data.testCases;
}

async function fetchBenchmarkRuns(
  page = 1,
  pageSize = 20,
  status?: string
): Promise<PaginatedResponse<BenchmarkRun>> {
  const params = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
  });
  if (status) params.set('status', status);

  const response = await fetch(`/api/benchmark/runs?${params}`);
  if (!response.ok) {
    throw new Error(`Failed to fetch benchmark runs: ${response.status}`);
  }
  const data: BenchmarkRunsResponse = await response.json();
  if (!data.success) {
    throw new Error('API returned unsuccessful response');
  }
  return {
    items: data.runs,
    total: data.total,
    page: data.page,
    pageSize: data.pageSize,
    hasMore: data.page * data.pageSize < data.total,
  };
}

async function fetchBenchmarkRunDetail(
  runId: string
): Promise<{ run: BenchmarkRun; results: BenchmarkResult[] }> {
  const response = await fetch(`/api/benchmark/runs/${runId}`);
  if (!response.ok) {
    throw new Error(`Failed to fetch benchmark run: ${response.status}`);
  }
  const data: BenchmarkRunDetailResponse = await response.json();
  if (!data.success) {
    throw new Error('API returned unsuccessful response');
  }
  return { run: data.run, results: data.results };
}

async function fetchLeaderboard(): Promise<LeaderboardEntry[]> {
  const response = await fetch('/api/benchmark/leaderboard');
  if (!response.ok) {
    throw new Error(`Failed to fetch leaderboard: ${response.status}`);
  }
  const data: LeaderboardResponse = await response.json();
  if (!data.success) {
    throw new Error('API returned unsuccessful response');
  }
  return data.leaderboard;
}

async function fetchCollaborationMatrix(): Promise<CollaborationMatrix> {
  const response = await fetch('/api/benchmark/collaboration-matrix');
  if (!response.ok) {
    throw new Error(`Failed to fetch collaboration matrix: ${response.status}`);
  }
  const data: CollaborationMatrixResponse = await response.json();
  if (!data.success) {
    throw new Error('API returned unsuccessful response');
  }
  return data.matrix;
}

async function fetchProviderSummary(
  providerId: AIProvider
): Promise<ProviderBenchmarkSummary> {
  const response = await fetch(`/api/benchmark/provider-summary/${providerId}`);
  if (!response.ok) {
    throw new Error(`Failed to fetch provider summary: ${response.status}`);
  }
  const data: ProviderSummaryResponse = await response.json();
  if (!data.success) {
    throw new Error('API returned unsuccessful response');
  }
  return data.summary;
}

async function fetchCategoryStats(): Promise<
  Record<BenchmarkCategory, { provider: AIProvider; score: number; count: number }>
> {
  const response = await fetch('/api/benchmark/category-stats');
  if (!response.ok) {
    throw new Error(`Failed to fetch category stats: ${response.status}`);
  }
  const data: CategoryStatsResponse = await response.json();
  if (!data.success) {
    throw new Error('API returned unsuccessful response');
  }
  return data.stats;
}

async function startBenchmark(input: StartBenchmarkInput): Promise<string> {
  const response = await fetch('/api/benchmark/runs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw new Error(`Failed to start benchmark: ${response.status}`);
  }
  const data: StartBenchmarkResponse = await response.json();
  if (!data.success) {
    throw new Error('API returned unsuccessful response');
  }
  return data.runId;
}

async function cancelBenchmark(runId: string): Promise<void> {
  const response = await fetch(`/api/benchmark/runs/${runId}/cancel`, {
    method: 'POST',
  });
  if (!response.ok) {
    throw new Error(`Failed to cancel benchmark: ${response.status}`);
  }
}

async function runQuickTest(input: QuickTestInput): Promise<QuickTestResult> {
  const response = await fetch('/api/benchmark/quick-test', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw new Error(`Failed to run quick test: ${response.status}`);
  }
  const data: QuickTestResponse = await response.json();
  return {
    success: data.success,
    result: data.result,
    error: data.error,
  };
}

async function createTestCase(input: CreateTestCaseInput): Promise<BenchmarkTestCase> {
  const response = await fetch('/api/benchmark/test-cases', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw new Error(`Failed to create test case: ${response.status}`);
  }
  const data = await response.json();
  if (!data.success) {
    throw new Error(data.error || 'API returned unsuccessful response');
  }
  return data.testCase;
}

// ============================================================================
// React Query Hooks
// ============================================================================

/**
 * Fetch benchmark test cases
 */
export function useBenchmarkTestCases(
  category?: BenchmarkCategory,
  activeOnly = true
) {
  return useQuery({
    queryKey: ['benchmark', 'test-cases', category, activeOnly],
    queryFn: () => fetchTestCases(category, activeOnly),
    staleTime: 60 * 1000, // 1 minute
  });
}

/**
 * Fetch benchmark runs with pagination
 */
export function useBenchmarkRuns(page = 1, pageSize = 20, status?: string) {
  return useQuery({
    queryKey: ['benchmark', 'runs', page, pageSize, status],
    queryFn: () => fetchBenchmarkRuns(page, pageSize, status),
    staleTime: 5 * 1000, // 5 seconds
    refetchInterval: (query) => {
      // Auto-refresh every 3 seconds if there are running benchmarks
      const items = query.state.data?.items ?? [];
      const hasRunning = items.some((run) => run.status === 'running');
      return hasRunning ? 3000 : false;
    },
  });
}

/**
 * Fetch a single benchmark run with results
 */
export function useBenchmarkRunDetail(runId: string | null) {
  return useQuery({
    queryKey: ['benchmark', 'run', runId],
    queryFn: () => fetchBenchmarkRunDetail(runId!),
    enabled: !!runId,
    staleTime: 5 * 1000, // 5 seconds (for real-time progress)
    refetchInterval: (query) => {
      // Refetch every 2 seconds if the run is still in progress
      const data = query.state.data;
      if (data?.run?.status === 'running') {
        return 2000;
      }
      return false;
    },
  });
}

/**
 * Fetch AI leaderboard rankings
 */
export function useBenchmarkLeaderboard() {
  return useQuery({
    queryKey: ['benchmark', 'leaderboard'],
    queryFn: fetchLeaderboard,
    staleTime: 30 * 1000, // 30 seconds
    refetchInterval: 60 * 1000, // Refetch every minute
  });
}

/**
 * Fetch collaboration compatibility matrix
 */
export function useCollaborationMatrix() {
  return useQuery({
    queryKey: ['benchmark', 'collaboration-matrix'],
    queryFn: fetchCollaborationMatrix,
    staleTime: 60 * 1000, // 1 minute
  });
}

/**
 * Fetch detailed summary for a specific provider
 */
export function useProviderBenchmarkSummary(providerId: AIProvider | null) {
  return useQuery({
    queryKey: ['benchmark', 'provider-summary', providerId],
    queryFn: () => fetchProviderSummary(providerId!),
    enabled: !!providerId,
    staleTime: 30 * 1000,
  });
}

/**
 * Fetch category statistics (best provider per category)
 */
export function useBenchmarkCategoryStats() {
  return useQuery({
    queryKey: ['benchmark', 'category-stats'],
    queryFn: fetchCategoryStats,
    staleTime: 30 * 1000,
  });
}

/**
 * Start a new benchmark run
 */
export function useStartBenchmark() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: startBenchmark,
    onSuccess: () => {
      // Invalidate runs list to show new run
      queryClient.invalidateQueries({ queryKey: ['benchmark', 'runs'] });
    },
  });
}

/**
 * Cancel a running benchmark
 */
export function useCancelBenchmark() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: cancelBenchmark,
    onSuccess: (_data, runId) => {
      // Invalidate the specific run and the runs list
      queryClient.invalidateQueries({ queryKey: ['benchmark', 'run', runId] });
      queryClient.invalidateQueries({ queryKey: ['benchmark', 'runs'] });
    },
  });
}

/**
 * Run a quick single test
 */
export function useQuickTest() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: runQuickTest,
    onSuccess: () => {
      // Invalidate leaderboard as scores may have changed
      queryClient.invalidateQueries({ queryKey: ['benchmark', 'leaderboard'] });
    },
  });
}

/**
 * Create a new test case
 */
export function useCreateTestCase() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createTestCase,
    onSuccess: () => {
      // Invalidate test cases list
      queryClient.invalidateQueries({ queryKey: ['benchmark', 'test-cases'] });
    },
  });
}

// ============================================================================
// Combined Dashboard Hook
// ============================================================================

/**
 * Combined hook for benchmark dashboard with all essential data
 * Falls back to static data when API is unavailable
 */
export function useBenchmarkDashboard() {
  const leaderboard = useBenchmarkLeaderboard();
  const collaborationMatrix = useCollaborationMatrix();
  const categoryStats = useBenchmarkCategoryStats();
  const recentRuns = useBenchmarkRuns(1, 5);

  const isLoading =
    leaderboard.isLoading ||
    collaborationMatrix.isLoading ||
    categoryStats.isLoading ||
    recentRuns.isLoading;

  // Use static data as fallback when API fails
  const useStaticFallback =
    leaderboard.isError ||
    collaborationMatrix.isError ||
    categoryStats.isError;

  const refetchAll = () => {
    leaderboard.refetch();
    collaborationMatrix.refetch();
    categoryStats.refetch();
    recentRuns.refetch();
  };

  return {
    // Fall back to static data when API fails
    leaderboard: leaderboard.data ?? (useStaticFallback ? getStaticLeaderboard() : []),
    collaborationMatrix: collaborationMatrix.data ?? (useStaticFallback ? getStaticCollaborationMatrix() : null),
    categoryStats: categoryStats.data ?? (useStaticFallback ? getStaticCategoryStats() : null),
    recentRuns: recentRuns.data?.items ?? [],
    isLoading,
    isError: false, // Don't show error when using static fallback
    isUsingStaticData: useStaticFallback,
    refetchAll,
  };
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Get color for score value
 */
export function getScoreColor(score: number): string {
  if (score >= 90) return '#10B981'; // green-500
  if (score >= 75) return '#3B82F6'; // blue-500
  if (score >= 60) return '#F59E0B'; // amber-500
  if (score >= 40) return '#F97316'; // orange-500
  return '#EF4444'; // red-500
}

/**
 * Get color for rank
 */
export function getRankColor(rank: number): string {
  if (rank === 1) return '#FFD700'; // gold
  if (rank === 2) return '#C0C0C0'; // silver
  if (rank === 3) return '#CD7F32'; // bronze
  return '#6B7280'; // gray-500
}

/**
 * Get medal emoji for rank
 */
export function getRankMedal(rank: number): string {
  if (rank === 1) return '🥇';
  if (rank === 2) return '🥈';
  if (rank === 3) return '🥉';
  return `#${rank}`;
}

/**
 * Format category name for display
 */
export function formatCategoryName(category: BenchmarkCategory): string {
  const names: Record<BenchmarkCategory, string> = {
    code_generation: '코드 생성',
    code_review: '코드 리뷰',
    bug_fix: '버그 수정',
    refactoring: '리팩토링',
    documentation: '문서화',
    testing: '테스팅',
    reasoning: '추론',
    general: '일반',
    collaboration: '협업',
  };
  return names[category] || category;
}

/**
 * Format collaboration mode for display
 */
export function formatCollaborationMode(mode: CollaborationMode): string {
  const names: Record<CollaborationMode, string> = {
    parallel: '병렬',
    discussion: '토론',
    consensus: '합의',
  };
  return names[mode] || mode;
}

/**
 * Format benchmark mode for display
 */
export function formatBenchmarkMode(mode: BenchmarkMode): string {
  const names: Record<BenchmarkMode, string> = {
    individual: '개별',
    parallel: '병렬',
    collaboration: '협업',
  };
  return names[mode] || mode;
}

/**
 * Get synergy color for collaboration matrix
 */
export function getSynergyColor(score: number): string {
  if (score >= 80) return 'rgba(16, 185, 129, 0.8)'; // green
  if (score >= 60) return 'rgba(59, 130, 246, 0.8)'; // blue
  if (score >= 40) return 'rgba(245, 158, 11, 0.8)'; // amber
  if (score >= 20) return 'rgba(249, 115, 22, 0.8)'; // orange
  return 'rgba(239, 68, 68, 0.6)'; // red
}

/**
 * Format provider name for display
 */
export function formatProviderName(provider: AIProvider): string {
  const names: Record<AIProvider, string> = {
    gemini: 'Gemini',
    'gemini-api': 'Gemini API',
    codex: 'Codex',
    ollama: 'Ollama',
    'claude-code': 'Claude',
    copilot: 'Copilot',
    'cursor-agent': 'Cursor',
    aider: 'Aider',
    opencode: 'OpenCode',
  };
  return names[provider] || provider;
}

/**
 * Calculate time since date
 */
export function getTimeSince(date: Date | string | undefined): string {
  if (!date) return '알 수 없음';
  const now = new Date();
  const then = new Date(date);
  const diffMs = now.getTime() - then.getTime();

  const minutes = Math.floor(diffMs / 60000);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (days > 0) return `${days}일 전`;
  if (hours > 0) return `${hours}시간 전`;
  if (minutes > 0) return `${minutes}분 전`;
  return '방금 전';
}
