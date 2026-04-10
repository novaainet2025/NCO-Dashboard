/**
 * NCO AI Benchmark System Types
 *
 * NO Mock Data - All types represent real data structures
 * stored in SQLite and retrieved from actual API calls.
 */

import type { AIProvider } from '@/types/ai-provider';

// ============================================================================
// Enums and Constants
// ============================================================================

/** Benchmark test category types */
export type BenchmarkCategory =
  | 'code_generation'
  | 'code_review'
  | 'bug_fix'
  | 'refactoring'
  | 'documentation'
  | 'testing'
  | 'reasoning'
  | 'general'
  | 'collaboration';

/** Test difficulty levels */
export type BenchmarkDifficulty = 'easy' | 'medium' | 'hard' | 'expert';

/** Benchmark execution modes */
export type BenchmarkMode = 'individual' | 'parallel' | 'collaboration';

/** Benchmark run status */
export type BenchmarkStatus = 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';

/** Test result status */
export type BenchmarkResultStatus = 'success' | 'failure' | 'timeout' | 'error' | 'rate_limited';

/** Collaboration modes for multi-AI benchmarks */
export type CollaborationMode = 'parallel' | 'discussion' | 'consensus';

/** Category weights for overall score calculation */
export const CATEGORY_WEIGHTS: Record<BenchmarkCategory, number> = {
  code_generation: 0.20,
  reasoning: 0.15,
  bug_fix: 0.15,
  code_review: 0.10,
  refactoring: 0.10,
  testing: 0.10,
  documentation: 0.05,
  general: 0.10,
  collaboration: 0.05,
};

/** Default score weights for evaluation */
export const DEFAULT_SCORE_WEIGHTS = {
  quality: 0.30,
  accuracy: 0.20,
  completeness: 0.20,
  format: 0.10,
  speed: 0.20,
};

// ============================================================================
// Test Case Types
// ============================================================================

/** Evaluation criteria for a test case */
export interface EvaluationCriteria {
  qualityWeight: number;      // Weight for quality score (0-1)
  accuracyWeight: number;     // Weight for accuracy score
  completenessWeight: number; // Weight for completeness
  formatWeight: number;       // Weight for format adherence
  speedWeight: number;        // Weight for speed
  rubric: string[];           // Evaluation rubric items
}

/** Benchmark test case definition */
export interface BenchmarkTestCase {
  id: string;
  name: string;
  category: BenchmarkCategory;
  difficulty: BenchmarkDifficulty;
  prompt: string;
  systemPrompt?: string;
  expectedKeywords?: string[];
  expectedFormat?: Record<string, unknown>;
  evaluationCriteria: EvaluationCriteria;
  maxTokens: number;
  timeoutMs: number;
  isActive: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

/** Input for creating a new test case */
export interface CreateTestCaseInput {
  name: string;
  category: BenchmarkCategory;
  difficulty: BenchmarkDifficulty;
  prompt: string;
  systemPrompt?: string;
  expectedKeywords?: string[];
  expectedFormat?: Record<string, unknown>;
  evaluationCriteria?: Partial<EvaluationCriteria>;
  maxTokens?: number;
  timeoutMs?: number;
}

// ============================================================================
// Benchmark Run Types
// ============================================================================

/** Benchmark run configuration and state */
export interface BenchmarkRun {
  id: string;
  name: string;
  description?: string;
  testCaseIds: string[];
  providerIds: AIProvider[];
  mode: BenchmarkMode;
  collaborationMode?: CollaborationMode;
  status: BenchmarkStatus;
  progressPercent: number;
  currentTestCase?: string;
  currentProvider?: string;
  startedAt?: Date;
  completedAt?: Date;
  totalDurationMs?: number;
  resultsSummary?: BenchmarkSummary;
  createdAt: Date;
  createdBy: string;
}

/** Input for starting a new benchmark run */
export interface StartBenchmarkInput {
  name?: string;
  description?: string;
  testCaseIds: string[];
  providerIds: AIProvider[];
  mode: BenchmarkMode;
  collaborationMode?: CollaborationMode;
}

// ============================================================================
// Benchmark Result Types
// ============================================================================

/** Individual score components (0-100 scale) */
export interface BenchmarkScores {
  quality: number;       // Output quality and coherence
  accuracy: number;      // Correctness and expected keywords
  completeness: number;  // Coverage of requirements
  format: number;        // Adherence to expected format
  speed: number;         // Normalized latency score
  total: number;         // Weighted average of all scores
}

/** Single benchmark result for one provider on one test case */
export interface BenchmarkResult {
  id: string;
  runId: string;
  testCaseId: string;
  providerId: AIProvider;
  status: BenchmarkResultStatus;
  response?: string;
  errorMessage?: string;
  latencyMs: number;
  firstTokenMs?: number;
  tokenCount?: number;
  scores: BenchmarkScores;
  evaluationNotes?: Record<string, string>;
  evaluatedBy: 'auto' | 'human' | AIProvider;
  createdAt: Date;
}

// ============================================================================
// Summary Types
// ============================================================================

/** Provider ranking entry */
export interface ProviderRanking {
  provider: AIProvider;
  averageScore: number;
  testCount: number;
  successRate: number;
  avgLatencyMs: number;
}

/** Summary of a benchmark run */
export interface BenchmarkSummary {
  topProvider: AIProvider;
  providerRankings: ProviderRanking[];
  categoryWinners: Partial<Record<BenchmarkCategory, AIProvider>>;
  averageLatencyMs: number;
  totalTests: number;
  successfulTests: number;
  failedTests: number;
}

// ============================================================================
// Collaboration Matrix Types
// ============================================================================

/** Metrics for a pair of AI providers working together */
export interface CollaborationPairMetrics {
  id?: string;
  providerA: AIProvider;
  providerB: AIProvider;
  mode: CollaborationMode;
  sampleCount: number;
  synergyScore: number;           // 0-100: How well they work together
  responseQualityAvg: number;     // 0-100: Average quality when paired
  agreementRate: number;          // 0-100: % agreement in consensus
  completionRate: number;         // 0-100: % successful completions
  avgCombinedLatencyMs: number;
  latencyVariance?: number;
  conflictCount?: number;
  contradictionRate?: number;
  recommendedFor: string[];       // Task types this pair excels at
  avoidFor: string[];             // Task types to avoid
  lastUpdated?: Date;
}

/** Collaboration matrix for all provider pairs */
export interface CollaborationMatrix {
  pairs: CollaborationPairMetrics[];
  bestPairs: {
    parallel: [AIProvider, AIProvider] | null;
    discussion: [AIProvider, AIProvider] | null;
    consensus: [AIProvider, AIProvider] | null;
  };
  lastUpdated: Date;
}

// ============================================================================
// Provider Summary Types
// ============================================================================

/** Comprehensive benchmark summary for a single provider */
export interface ProviderBenchmarkSummary {
  providerId: AIProvider;
  overallScore: number;
  overallRank: number;
  categoryScores: Record<BenchmarkCategory, number>;
  speedScores: Record<BenchmarkDifficulty, number>;
  successRate: number;
  timeoutRate: number;
  errorRate: number;
  rateLimitRate?: number;
  totalBenchmarks: number;
  lastBenchmarkAt?: Date;
  strengths?: string[];
  weaknesses?: string[];
  bestCategory?: BenchmarkCategory;
  worstCategory?: BenchmarkCategory;
}

/** Leaderboard entry (simplified summary) */
export interface LeaderboardEntry {
  providerId: AIProvider;
  overallScore: number;
  overallRank: number;
  codeGenerationScore: number;
  reasoningScore: number;
  collaborationScore: number;
  successRate: number;
  totalBenchmarks: number;
  lastBenchmarkAt?: Date;
  bestCategory?: string;
  worstCategory?: string;
}

// ============================================================================
// Comparison History Types
// ============================================================================

/** Historical snapshot of provider performance */
export interface ComparisonSnapshot {
  id: string;
  snapshotDate: Date;
  providerId: AIProvider;
  overallScore: number;
  overallRank: number;
  categoryScores: Record<BenchmarkCategory, number>;
  scoreChange?: number;
  rankChange?: number;
}

/** Trend data for a provider over time */
export interface ProviderTrend {
  providerId: AIProvider;
  snapshots: ComparisonSnapshot[];
  trendDirection: 'up' | 'down' | 'stable';
  averageChange: number;
}

// ============================================================================
// Quick Test Types
// ============================================================================

/** Input for running a quick single test */
export interface QuickTestInput {
  provider: AIProvider;
  prompt: string;
  category?: BenchmarkCategory;
  systemPrompt?: string;
  timeoutMs?: number;
}

/** Result of a quick test */
export interface QuickTestResult {
  success: boolean;
  result?: BenchmarkResult;
  error?: string;
}

// ============================================================================
// API Response Types
// ============================================================================

/** Generic API response wrapper */
export interface BenchmarkApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  timestamp: string;
}

/** Paginated list response */
export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

// ============================================================================
// Event Types
// ============================================================================

/** Benchmark progress event */
export interface BenchmarkProgressEvent {
  runId: string;
  progress: number;
  currentTestCase?: string;
  currentProvider?: string;
  message: string;
  timestamp: Date;
}

/** Benchmark completion event */
export interface BenchmarkCompletionEvent {
  runId: string;
  status: BenchmarkStatus;
  summary?: BenchmarkSummary;
  duration: number;
  timestamp: Date;
}

// ============================================================================
// Configuration Types
// ============================================================================

/** Benchmark runner configuration */
export interface BenchmarkRunnerConfig {
  parallelExecutions: number;     // Max concurrent AI calls
  retryOnTimeout: boolean;        // Retry timed out tests
  maxRetries: number;             // Max retry attempts
  defaultTimeoutMs: number;       // Default timeout
  recordToLearningSystem: boolean; // Also record to learning tables
}

/** Benchmark scorer configuration */
export interface BenchmarkScorerConfig {
  weights: typeof DEFAULT_SCORE_WEIGHTS;
  categoryWeights: typeof CATEGORY_WEIGHTS;
  speedNormalization: {
    fastThresholdMs: number;      // Below this = 100 speed score
    slowThresholdMs: number;      // Above this = 0 speed score
  };
}

/** Default configurations */
export const DEFAULT_RUNNER_CONFIG: BenchmarkRunnerConfig = {
  parallelExecutions: 3,
  retryOnTimeout: true,
  maxRetries: 2,
  defaultTimeoutMs: 60000,
  recordToLearningSystem: true,
};

export const DEFAULT_SCORER_CONFIG: BenchmarkScorerConfig = {
  weights: DEFAULT_SCORE_WEIGHTS,
  categoryWeights: CATEGORY_WEIGHTS,
  speedNormalization: {
    fastThresholdMs: 5000,   // 5 seconds = 100 points
    slowThresholdMs: 60000,  // 60 seconds = 0 points
  },
};
