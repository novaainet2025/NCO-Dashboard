/**
import { Combine, Group } from 'lucide-react';

 * Score Aggregator
 *
 * Combines rule compliance (40%) and work quality (60%) scores.
 * Provides aggregation and ranking functionality.
 *
 * @module realtime-scoring/score-aggregator
 */

import type { AIProvider } from '../../types/ai-provider';
import type {
  RuleComplianceScore,
  WorkQualityScore,
  AIWorkScore,
  ProviderRanking,
  ProviderSummary,
} from './types';
import { SCORE_WEIGHTS } from './types';

// ============================================================================
// Score Aggregator Class
// ============================================================================

export class ScoreAggregator {
  // ============================================================================
  // Score Combination
  // ============================================================================

  /**
   * Combine rule compliance and quality scores into total score
   * Formula: 40% rules + 60% quality
   */
  aggregate(ruleScore: RuleComplianceScore, qualityScore: WorkQualityScore): number {
    const ruleComponent = ruleScore.total * SCORE_WEIGHTS.rules;
    const qualityComponent = qualityScore.total * SCORE_WEIGHTS.quality;
    return Math.round(ruleComponent + qualityComponent);
  }

  /**
   * Create full AIWorkScore object
   */
  createWorkScore(params: {
    id: string;
    workId: string;
    workType: AIWorkScore['workType'];
    providerId: AIProvider;
    ruleCompliance: RuleComplianceScore;
    workQuality: WorkQualityScore;
    metadata: AIWorkScore['metadata'];
  }): AIWorkScore {
    const totalScore = this.aggregate(params.ruleCompliance, params.workQuality);

    return {
      id: params.id,
      workId: params.workId,
      workType: params.workType,
      providerId: params.providerId,
      ruleCompliance: params.ruleCompliance,
      workQuality: params.workQuality,
      totalScore,
      timestamp: new Date(),
      metadata: params.metadata,
    };
  }

  // ============================================================================
  // Provider Aggregation
  // ============================================================================

  /**
   * Aggregate scores for a single provider
   */
  aggregateProviderScores(providerId: AIProvider, scores: AIWorkScore[]): ProviderSummary {
    const providerScores = scores.filter((s) => s.providerId === providerId);

    if (providerScores.length === 0) {
      return this.getEmptyProviderSummary(providerId);
    }

    const totalWorks = providerScores.length;
    const avgTotalScore = this.average(providerScores.map((s) => s.totalScore));
    const avgRuleScore = this.average(providerScores.map((s) => s.ruleCompliance.total));
    const avgQualityScore = this.average(providerScores.map((s) => s.workQuality.total));

    // Success rate: scores >= 60
    const successCount = providerScores.filter((s) => s.totalScore >= 60).length;
    const successRate = (successCount / totalWorks) * 100;

    // Violation rate: scores with violations
    const violationCount = providerScores.filter(
      (s) => s.ruleCompliance.violations.length > 0
    ).length;
    const violationRate = (violationCount / totalWorks) * 100;

    // Find best/worst task types
    const taskTypeScores = this.groupByTaskType(providerScores);
    const bestTaskType = this.findBestTaskType(taskTypeScores);
    const worstTaskType = this.findWorstTaskType(taskTypeScores);

    // Last work timestamp
    const sortedByTime = [...providerScores].sort(
      (a, b) => b.timestamp.getTime() - a.timestamp.getTime()
    );
    const lastWorkAt = sortedByTime[0]?.timestamp;

    return {
      providerId,
      totalWorks,
      avgTotalScore: Math.round(avgTotalScore * 10) / 10,
      avgRuleScore: Math.round(avgRuleScore * 10) / 10,
      avgQualityScore: Math.round(avgQualityScore * 10) / 10,
      successRate: Math.round(successRate * 10) / 10,
      violationRate: Math.round(violationRate * 10) / 10,
      currentRank: 0, // Will be set during ranking
      bestTaskType,
      worstTaskType,
      lastWorkAt,
    };
  }

  /**
   * Create provider rankings from scores
   */
  createRankings(scores: AIWorkScore[]): ProviderRanking[] {
    // Group by provider
    const providerMap = new Map<AIProvider, AIWorkScore[]>();
    for (const score of scores) {
      if (!providerMap.has(score.providerId)) {
        providerMap.set(score.providerId, []);
      }
      providerMap.get(score.providerId)!.push(score);
    }

    // Calculate summaries
    const summaries: ProviderSummary[] = [];
    for (const [providerId, providerScores] of providerMap) {
      summaries.push(this.aggregateProviderScores(providerId, providerScores));
    }

    // Sort by average total score descending
    summaries.sort((a, b) => b.avgTotalScore - a.avgTotalScore);

    // Assign ranks and create rankings
    const rankings: ProviderRanking[] = summaries.map((summary, index) => {
      const violations24h = this.countRecentViolations(
        providerMap.get(summary.providerId) || [],
        24 * 60 * 60 * 1000 // 24 hours
      );

      return {
        providerId: summary.providerId,
        rank: index + 1,
        totalWorks: summary.totalWorks,
        avgTotalScore: summary.avgTotalScore,
        avgRuleScore: summary.avgRuleScore,
        avgQualityScore: summary.avgQualityScore,
        successRate: summary.successRate,
        violationRate: summary.violationRate,
        bestTaskType: summary.bestTaskType,
        lastWorkAt: summary.lastWorkAt,
        violations24h,
      };
    });

    return rankings;
  }

  /**
   * Get leaderboard (top N providers)
   */
  getLeaderboard(scores: AIWorkScore[], limit = 10): ProviderRanking[] {
    const rankings = this.createRankings(scores);
    return rankings.slice(0, limit);
  }

  // ============================================================================
  // Helper Methods
  // ============================================================================

  private average(values: number[]): number {
    if (values.length === 0) return 0;
    return values.reduce((sum, v) => sum + v, 0) / values.length;
  }

  private groupByTaskType(
    scores: AIWorkScore[]
  ): Map<string, { count: number; totalScore: number }> {
    const groups = new Map<string, { count: number; totalScore: number }>();

    for (const score of scores) {
      const taskType = score.metadata.taskType || 'general';
      const current = groups.get(taskType) || { count: 0, totalScore: 0 };
      groups.set(taskType, {
        count: current.count + 1,
        totalScore: current.totalScore + score.totalScore,
      });
    }

    return groups;
  }

  private findBestTaskType(
    taskTypeScores: Map<string, { count: number; totalScore: number }>
  ): AIWorkScore['metadata']['taskType'] | undefined {
    let best: string | undefined;
    let bestAvg = -1;

    for (const [taskType, data] of taskTypeScores) {
      if (data.count >= 2) {
        // At least 2 samples
        const avg = data.totalScore / data.count;
        if (avg > bestAvg) {
          bestAvg = avg;
          best = taskType;
        }
      }
    }

    return best as AIWorkScore['metadata']['taskType'];
  }

  private findWorstTaskType(
    taskTypeScores: Map<string, { count: number; totalScore: number }>
  ): AIWorkScore['metadata']['taskType'] | undefined {
    let worst: string | undefined;
    let worstAvg = 101;

    for (const [taskType, data] of taskTypeScores) {
      if (data.count >= 2) {
        // At least 2 samples
        const avg = data.totalScore / data.count;
        if (avg < worstAvg) {
          worstAvg = avg;
          worst = taskType;
        }
      }
    }

    return worst as AIWorkScore['metadata']['taskType'];
  }

  private countRecentViolations(scores: AIWorkScore[], windowMs: number): number {
    const cutoff = Date.now() - windowMs;
    return scores.filter(
      (s) => s.timestamp.getTime() > cutoff && s.ruleCompliance.violations.length > 0
    ).length;
  }

  private getEmptyProviderSummary(providerId: AIProvider): ProviderSummary {
    return {
      providerId,
      totalWorks: 0,
      avgTotalScore: 0,
      avgRuleScore: 0,
      avgQualityScore: 0,
      successRate: 0,
      violationRate: 0,
      currentRank: 0,
    };
  }
}

// ============================================================================
// Singleton Export
// ============================================================================

export const scoreAggregator = new ScoreAggregator();
