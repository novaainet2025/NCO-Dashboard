/**
 * usePlanCompleteness Hook
 *
 * Provides completeness scoring for plans with memoization
 */

import { useMemo } from 'react';
import type { PlanItem } from '@/stores/plan-store';
import {
  calculateCompleteness,
  calculatePlanAnalytics,
  type CompletenessScore,
  type PlanAnalytics,
} from '@/lib/plan-completeness';

/**
 * Calculate completeness score for a single plan
 */
export function usePlanCompleteness(plan: PlanItem | null): CompletenessScore | null {
  return useMemo(() => {
    if (!plan) return null;
    return calculateCompleteness(plan);
  }, [plan]);
}

/**
 * Calculate completeness scores for multiple plans
 */
export function usePlansCompleteness(plans: PlanItem[]): Map<string, CompletenessScore> {
  return useMemo(() => {
    const map = new Map<string, CompletenessScore>();
    for (const plan of plans) {
      map.set(plan.id, calculateCompleteness(plan));
    }
    return map;
  }, [plans]);
}

/**
 * Calculate analytics for all plans
 */
export function usePlanAnalytics(plans: PlanItem[]): PlanAnalytics {
  return useMemo(() => {
    return calculatePlanAnalytics(plans);
  }, [plans]);
}

/**
 * Get plans sorted by completeness score
 */
export function usePlansByCompleteness(
  plans: PlanItem[],
  order: 'asc' | 'desc' = 'desc'
): Array<{ plan: PlanItem; score: CompletenessScore }> {
  return useMemo(() => {
    const withScores = plans.map(plan => ({
      plan,
      score: calculateCompleteness(plan),
    }));

    return withScores.sort((a, b) => {
      const diff = a.score.total - b.score.total;
      return order === 'desc' ? -diff : diff;
    });
  }, [plans, order]);
}

/**
 * Get plans that can be executed (pass quality gates)
 */
export function useExecutablePlans(plans: PlanItem[]): PlanItem[] {
  return useMemo(() => {
    return plans.filter(plan => {
      const score = calculateCompleteness(plan);
      return score.canExecute;
    });
  }, [plans]);
}

/**
 * Get incomplete plans with their missing fields
 */
export function useIncompletePlans(plans: PlanItem[], threshold = 60): Array<{
  plan: PlanItem;
  score: CompletenessScore;
  missingCount: number;
}> {
  return useMemo(() => {
    return plans
      .map(plan => {
        const score = calculateCompleteness(plan);
        return {
          plan,
          score,
          missingCount: score.missing.length,
        };
      })
      .filter(item => item.score.total < threshold)
      .sort((a, b) => a.score.total - b.score.total);
  }, [plans, threshold]);
}
