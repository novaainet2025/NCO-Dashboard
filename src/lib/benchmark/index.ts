/**
 * NCO AI Benchmark System
 *
 * Complete benchmark system for evaluating AI provider performance.
 * Uses static data as fallback when API is unavailable.
 *
 * @module benchmark
 */

// Types
export * from './types';

// Runner
export { BenchmarkRunner, benchmarkRunner, createBenchmarkRunner } from './benchmark-runner';

// Scorer
export { BenchmarkScorer, benchmarkScorer, createBenchmarkScorer } from './benchmark-scorer';

// Static Data (fallback when API unavailable)
export {
  STATIC_LEADERBOARD,
  STATIC_CATEGORY_STATS,
  STATIC_COLLABORATION_MATRIX,
  PROVIDER_DETAILS,
  RECOMMENDED_COMBINATIONS,
  getStaticLeaderboard,
  getStaticCategoryStats,
  getStaticCollaborationMatrix,
  getProviderDetail,
  getBestProviderForCategory,
  getRecommendedCombination,
  type ProviderDetail,
  type RecommendedCombination,
} from './static-data';
