/**
import { Check, Filter, Group } from 'lucide-react';

 * BenchmarkScorer - Calculate and aggregate benchmark scores
 *
 * IMPORTANT: NO Mock Data - All scores are calculated from real benchmark results
 * stored in SQLite database.
 *
 * Integrates with existing SmartFailover scoring factors for consistency.
 *
 * @module benchmark-scorer
 */

import type { AIProvider } from '@/types/ai-provider';
import type {
  BenchmarkResult,
  BenchmarkScores,
  BenchmarkSummary,
  ProviderBenchmarkSummary,
  ProviderRanking,
  CollaborationPairMetrics,
  CollaborationMode,
  BenchmarkCategory,
  BenchmarkDifficulty,
  BenchmarkScorerConfig,
  CATEGORY_WEIGHTS,
  DEFAULT_SCORE_WEIGHTS,
} from './types';

// ============================================================================
// Constants
// ============================================================================

/** Default scorer configuration */
const DEFAULT_CONFIG: BenchmarkScorerConfig = {
  weights: {
    quality: 0.30,
    accuracy: 0.20,
    completeness: 0.20,
    format: 0.10,
    speed: 0.20,
  },
  categoryWeights: {
    code_generation: 0.20,
    reasoning: 0.15,
    bug_fix: 0.15,
    code_review: 0.10,
    refactoring: 0.10,
    testing: 0.10,
    documentation: 0.05,
    general: 0.10,
    collaboration: 0.05,
  },
  speedNormalization: {
    fastThresholdMs: 5000,
    slowThresholdMs: 60000,
  },
};

/** All benchmark categories */
const ALL_CATEGORIES: BenchmarkCategory[] = [
  'code_generation',
  'code_review',
  'bug_fix',
  'refactoring',
  'documentation',
  'testing',
  'reasoning',
  'general',
  'collaboration',
];

/** All difficulty levels */
const ALL_DIFFICULTIES: BenchmarkDifficulty[] = ['easy', 'medium', 'hard', 'expert'];

// ============================================================================
// BenchmarkScorer Class
// ============================================================================

export class BenchmarkScorer {
  private config: BenchmarkScorerConfig;

  constructor(config: Partial<BenchmarkScorerConfig> = {}) {
    this.config = {
      ...DEFAULT_CONFIG,
      ...config,
      weights: { ...DEFAULT_CONFIG.weights, ...config.weights },
      categoryWeights: { ...DEFAULT_CONFIG.categoryWeights, ...config.categoryWeights },
    };
  }

  // ============================================================================
  // Score Calculation Methods
  // ============================================================================

  /**
   * Calculate weighted total score from individual scores
   */
  calculateTotalScore(scores: Omit<BenchmarkScores, 'total'>): number {
    const { weights } = this.config;

    const total =
      scores.quality * weights.quality +
      scores.accuracy * weights.accuracy +
      scores.completeness * weights.completeness +
      scores.format * weights.format +
      scores.speed * weights.speed;

    return Math.round(total * 100) / 100;
  }

  /**
   * Aggregate results for a provider into a summary
   */
  aggregateProviderResults(
    providerId: AIProvider,
    results: BenchmarkResult[],
    testCaseCategories: Map<string, BenchmarkCategory>
  ): ProviderBenchmarkSummary {
    const providerResults = results.filter((r) => r.providerId === providerId);

    if (providerResults.length === 0) {
      return this.getEmptySummary(providerId);
    }

    // Initialize category scores
    const categoryScores: Record<BenchmarkCategory, number> = {} as Record<BenchmarkCategory, number>;
    const categoryResultCounts: Record<BenchmarkCategory, number> = {} as Record<BenchmarkCategory, number>;

    for (const cat of ALL_CATEGORIES) {
      categoryScores[cat] = 0;
      categoryResultCounts[cat] = 0;
    }

    // Group results by category and calculate averages
    for (const result of providerResults) {
      const category = testCaseCategories.get(result.testCaseId) || 'general';
      categoryScores[category] += result.scores.total;
      categoryResultCounts[category]++;
    }

    // Calculate average per category
    for (const cat of ALL_CATEGORIES) {
      if (categoryResultCounts[cat] > 0) {
        categoryScores[cat] = Math.round(categoryScores[cat] / categoryResultCounts[cat]);
      }
    }

    // Calculate overall score (weighted by category importance)
    let overallScore = 0;
    let totalWeight = 0;

    for (const [cat, score] of Object.entries(categoryScores)) {
      if (categoryResultCounts[cat as BenchmarkCategory] > 0) {
        const weight = this.config.categoryWeights[cat as BenchmarkCategory];
        overallScore += score * weight;
        totalWeight += weight;
      }
    }

    if (totalWeight > 0) {
      overallScore = overallScore / totalWeight;
    }

    // Calculate speed scores by difficulty (would need difficulty info from test cases)
    const speedScores: Record<BenchmarkDifficulty, number> = {
      easy: this.calculateAverageSpeedScore(providerResults),
      medium: this.calculateAverageSpeedScore(providerResults),
      hard: this.calculateAverageSpeedScore(providerResults),
      expert: this.calculateAverageSpeedScore(providerResults),
    };

    // Calculate reliability metrics
    const successCount = providerResults.filter((r) => r.status === 'success').length;
    const timeoutCount = providerResults.filter((r) => r.status === 'timeout').length;
    const errorCount = providerResults.filter((r) => r.status === 'error').length;
    const rateLimitCount = providerResults.filter((r) => r.status === 'rate_limited').length;

    // Find best and worst categories
    let bestCategory: BenchmarkCategory = 'general';
    let worstCategory: BenchmarkCategory = 'general';
    let bestScore = -1;
    let worstScore = 101;

    for (const cat of ALL_CATEGORIES) {
      if (categoryResultCounts[cat] > 0) {
        if (categoryScores[cat] > bestScore) {
          bestScore = categoryScores[cat];
          bestCategory = cat;
        }
        if (categoryScores[cat] < worstScore) {
          worstScore = categoryScores[cat];
          worstCategory = cat;
        }
      }
    }

    return {
      providerId,
      overallScore: Math.round(overallScore),
      overallRank: 0, // Set during comparison
      categoryScores,
      speedScores,
      successRate: (successCount / providerResults.length) * 100,
      timeoutRate: (timeoutCount / providerResults.length) * 100,
      errorRate: (errorCount / providerResults.length) * 100,
      rateLimitRate: (rateLimitCount / providerResults.length) * 100,
      totalBenchmarks: providerResults.length,
      lastBenchmarkAt: new Date(),
      bestCategory,
      worstCategory,
      strengths: bestScore >= 80 ? [bestCategory] : [],
      weaknesses: worstScore < 50 ? [worstCategory] : [],
    };
  }

  /**
   * Create a benchmark summary from results
   */
  createSummary(
    results: BenchmarkResult[],
    testCaseCategories: Map<string, BenchmarkCategory>
  ): BenchmarkSummary {
    // Group by provider
    const providerMap = new Map<AIProvider, BenchmarkResult[]>();
    for (const result of results) {
      if (!providerMap.has(result.providerId)) {
        providerMap.set(result.providerId, []);
      }
      providerMap.get(result.providerId)!.push(result);
    }

    // Calculate rankings
    const rankings: ProviderRanking[] = [];
    for (const [provider, providerResults] of providerMap) {
      const successResults = providerResults.filter((r) => r.status === 'success');
      const avgScore =
        successResults.length > 0
          ? successResults.reduce((sum, r) => sum + r.scores.total, 0) / successResults.length
          : 0;
      const avgLatency =
        successResults.length > 0
          ? successResults.reduce((sum, r) => sum + r.latencyMs, 0) / successResults.length
          : 0;

      rankings.push({
        provider,
        averageScore: Math.round(avgScore * 10) / 10,
        testCount: providerResults.length,
        successRate: (successResults.length / providerResults.length) * 100,
        avgLatencyMs: Math.round(avgLatency),
      });
    }

    // Sort by score descending
    rankings.sort((a, b) => b.averageScore - a.averageScore);

    // Find category winners
    const categoryWinners: Partial<Record<BenchmarkCategory, AIProvider>> = {};

    for (const cat of ALL_CATEGORIES) {
      const categoryResults = results.filter(
        (r) => testCaseCategories.get(r.testCaseId) === cat && r.status === 'success'
      );

      if (categoryResults.length > 0) {
        // Group by provider and find best
        const providerScores = new Map<AIProvider, number[]>();
        for (const r of categoryResults) {
          if (!providerScores.has(r.providerId)) {
            providerScores.set(r.providerId, []);
          }
          providerScores.get(r.providerId)!.push(r.scores.total);
        }

        let bestProvider: AIProvider | null = null;
        let bestAvg = -1;
        for (const [provider, scores] of providerScores) {
          const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
          if (avg > bestAvg) {
            bestAvg = avg;
            bestProvider = provider;
          }
        }

        if (bestProvider) {
          categoryWinners[cat] = bestProvider;
        }
      }
    }

    // Calculate overall stats
    const successResults = results.filter((r) => r.status === 'success');
    const avgLatency =
      successResults.length > 0
        ? successResults.reduce((sum, r) => sum + r.latencyMs, 0) / successResults.length
        : 0;

    return {
      topProvider: rankings[0]?.provider || ('gemini' as AIProvider),
      providerRankings: rankings,
      categoryWinners,
      averageLatencyMs: Math.round(avgLatency),
      totalTests: results.length,
      successfulTests: successResults.length,
      failedTests: results.length - successResults.length,
    };
  }

  // ============================================================================
  // Collaboration Scoring
  // ============================================================================

  /**
   * Calculate collaboration metrics for a pair of providers
   */
  calculateCollaborationMetrics(
    providerA: AIProvider,
    providerB: AIProvider,
    mode: CollaborationMode,
    pairResults: BenchmarkResult[][]
  ): CollaborationPairMetrics {
    // Filter results where both providers participated
    const validPairs = pairResults.filter(
      (pair) =>
        pair.length >= 2 &&
        pair.some((r) => r.providerId === providerA) &&
        pair.some((r) => r.providerId === providerB)
    );

    if (validPairs.length === 0) {
      return this.getEmptyCollaborationMetrics(providerA, providerB, mode);
    }

    let totalSynergy = 0;
    let totalQuality = 0;
    let agreementCount = 0;
    let completionCount = 0;
    let totalLatency = 0;
    const latencies: number[] = [];

    for (const pair of validPairs) {
      const resultA = pair.find((r) => r.providerId === providerA);
      const resultB = pair.find((r) => r.providerId === providerB);

      if (!resultA || !resultB) continue;

      // Quality comparison
      const avgQuality = (resultA.scores.quality + resultB.scores.quality) / 2;
      totalQuality += avgQuality;

      // Check completion
      const bothSucceeded = resultA.status === 'success' && resultB.status === 'success';
      if (bothSucceeded) {
        completionCount++;

        // Calculate agreement (similarity in responses)
        const agreement = this.calculateResponseAgreement(resultA.response, resultB.response);
        if (agreement > 0.5) agreementCount++;

        // Synergy bonus for complementary responses
        const qualityScore = avgQuality / 100;
        totalSynergy += qualityScore * (1 + agreement * 0.5);
      }

      // Track latency
      const combinedLatency = Math.max(resultA.latencyMs, resultB.latencyMs);
      totalLatency += combinedLatency;
      latencies.push(combinedLatency);
    }

    const sampleCount = validPairs.length;
    const synergyScore = Math.min(100, (totalSynergy / sampleCount) * 100);

    // Calculate latency variance
    const avgLatency = totalLatency / sampleCount;
    const variance =
      latencies.reduce((sum, l) => sum + Math.pow(l - avgLatency, 2), 0) / sampleCount;

    // Determine recommended tasks based on synergy score
    const recommendedFor: string[] = [];
    const avoidFor: string[] = [];

    if (synergyScore >= 80) {
      recommendedFor.push('complex_analysis', 'architecture');
    } else if (synergyScore >= 60) {
      recommendedFor.push('code_review', 'documentation');
    }

    if (synergyScore < 40) {
      avoidFor.push('consensus_decisions', 'critical_tasks');
    }

    return {
      providerA,
      providerB,
      mode,
      sampleCount,
      synergyScore: Math.round(synergyScore),
      responseQualityAvg: Math.round(totalQuality / sampleCount),
      agreementRate: (agreementCount / sampleCount) * 100,
      completionRate: (completionCount / sampleCount) * 100,
      avgCombinedLatencyMs: Math.round(avgLatency),
      latencyVariance: Math.round(variance),
      conflictCount: sampleCount - agreementCount,
      contradictionRate: ((sampleCount - agreementCount) / sampleCount) * 100,
      recommendedFor,
      avoidFor,
    };
  }

  /**
   * Calculate agreement/similarity between two responses
   */
  private calculateResponseAgreement(responseA?: string, responseB?: string): number {
    if (!responseA || !responseB) return 0;

    // Tokenize responses
    const wordsA = new Set(
      responseA
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w.length > 3)
    );
    const wordsB = new Set(
      responseB
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w.length > 3)
    );

    if (wordsA.size === 0 || wordsB.size === 0) return 0;

    // Calculate Jaccard similarity
    let overlap = 0;
    for (const word of wordsA) {
      if (wordsB.has(word)) overlap++;
    }

    const union = wordsA.size + wordsB.size - overlap;
    return union > 0 ? overlap / union : 0;
  }

  // ============================================================================
  // Ranking Methods
  // ============================================================================

  /**
   * Assign ranks to provider summaries
   */
  assignRanks(summaries: ProviderBenchmarkSummary[]): ProviderBenchmarkSummary[] {
    // Sort by overall score descending
    const sorted = [...summaries].sort((a, b) => b.overallScore - a.overallScore);

    // Assign ranks
    let currentRank = 1;
    for (let i = 0; i < sorted.length; i++) {
      if (i > 0 && sorted[i].overallScore < sorted[i - 1].overallScore) {
        currentRank = i + 1;
      }
      sorted[i].overallRank = currentRank;
    }

    return sorted;
  }

  // ============================================================================
  // Helper Methods
  // ============================================================================

  /**
   * Calculate average speed score from results
   */
  private calculateAverageSpeedScore(results: BenchmarkResult[]): number {
    const successResults = results.filter((r) => r.status === 'success');
    if (successResults.length === 0) return 0;

    const avgSpeed =
      successResults.reduce((sum, r) => sum + r.scores.speed, 0) / successResults.length;
    return Math.round(avgSpeed);
  }

  /**
   * Get empty summary for a provider with no results
   */
  private getEmptySummary(providerId: AIProvider): ProviderBenchmarkSummary {
    const emptyScores: Record<BenchmarkCategory, number> = {} as Record<BenchmarkCategory, number>;
    const emptySpeedScores: Record<BenchmarkDifficulty, number> = {} as Record<BenchmarkDifficulty, number>;

    for (const cat of ALL_CATEGORIES) {
      emptyScores[cat] = 0;
    }
    for (const diff of ALL_DIFFICULTIES) {
      emptySpeedScores[diff] = 0;
    }

    return {
      providerId,
      overallScore: 0,
      overallRank: 0,
      categoryScores: emptyScores,
      speedScores: emptySpeedScores,
      successRate: 0,
      timeoutRate: 0,
      errorRate: 0,
      rateLimitRate: 0,
      totalBenchmarks: 0,
    };
  }

  /**
   * Get empty collaboration metrics
   */
  private getEmptyCollaborationMetrics(
    providerA: AIProvider,
    providerB: AIProvider,
    mode: CollaborationMode
  ): CollaborationPairMetrics {
    return {
      providerA,
      providerB,
      mode,
      sampleCount: 0,
      synergyScore: 0,
      responseQualityAvg: 0,
      agreementRate: 0,
      completionRate: 0,
      avgCombinedLatencyMs: 0,
      recommendedFor: [],
      avoidFor: [],
    };
  }
}

// ============================================================================
// Singleton Export
// ============================================================================

export const benchmarkScorer = new BenchmarkScorer();

/**
 * Create a new scorer with custom config
 */
export function createBenchmarkScorer(
  config?: Partial<BenchmarkScorerConfig>
): BenchmarkScorer {
  return new BenchmarkScorer(config);
}
