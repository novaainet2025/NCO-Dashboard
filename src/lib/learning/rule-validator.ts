/**
 * NCO Self-Learning System - Rule Validator
 * A/B testing and effectiveness tracking for prevention rules
 */

import type { GeneratedRule } from './rule-generator';

export interface ValidationResult {
  ruleId: string;
  status: 'valid' | 'invalid' | 'insufficient_data' | 'deactivated';
  triggerCount: number;
  successCount: number;
  effectivenessScore: number;
  controlGroup?: {
    errorRate: number;
    avgDuration: number;
    sampleSize: number;
  };
  testGroup?: {
    errorRate: number;
    avgDuration: number;
    sampleSize: number;
  };
  recommendation: 'keep' | 'improve' | 'deactivate' | 'needs_more_data';
  reasons: string[];
}

export interface RuleMetrics {
  ruleId: string;
  triggerCount: number;
  successCount: number;
  lastTriggeredAt: number | null;
  avgResponseTime: number;
  errorPrevented: number;
  falsePositives: number;
}

// Thresholds for rule validation
const VALIDATION_THRESHOLDS = {
  MIN_TRIGGERS_FOR_VALIDATION: 10,
  MIN_EFFECTIVENESS_TO_KEEP: 0.3,
  HIGH_EFFECTIVENESS: 0.7,
  MAX_FALSE_POSITIVE_RATE: 0.2,
  DEACTIVATION_THRESHOLD: 0.2,
};

/**
 * Validate a rule based on its metrics
 */
export function validateRule(
  rule: GeneratedRule,
  metrics: RuleMetrics
): ValidationResult {
  const reasons: string[] = [];

  // Check if enough data
  if (metrics.triggerCount < VALIDATION_THRESHOLDS.MIN_TRIGGERS_FOR_VALIDATION) {
    return {
      ruleId: rule.id,
      status: 'insufficient_data',
      triggerCount: metrics.triggerCount,
      successCount: metrics.successCount,
      effectivenessScore: 0,
      recommendation: 'needs_more_data',
      reasons: [`Only ${metrics.triggerCount} triggers (need ${VALIDATION_THRESHOLDS.MIN_TRIGGERS_FOR_VALIDATION})`]
    };
  }

  // Calculate effectiveness
  const effectiveness = metrics.triggerCount > 0
    ? metrics.successCount / metrics.triggerCount
    : 0;

  // Calculate false positive rate
  const falsePositiveRate = metrics.triggerCount > 0
    ? metrics.falsePositives / metrics.triggerCount
    : 0;

  // Determine recommendation
  let recommendation: ValidationResult['recommendation'] = 'keep';
  let status: ValidationResult['status'] = 'valid';

  if (effectiveness < VALIDATION_THRESHOLDS.DEACTIVATION_THRESHOLD) {
    recommendation = 'deactivate';
    status = 'deactivated';
    reasons.push(`Effectiveness ${(effectiveness * 100).toFixed(0)}% below threshold`);
  } else if (effectiveness < VALIDATION_THRESHOLDS.MIN_EFFECTIVENESS_TO_KEEP) {
    recommendation = 'improve';
    reasons.push(`Low effectiveness: ${(effectiveness * 100).toFixed(0)}%`);
  } else if (effectiveness >= VALIDATION_THRESHOLDS.HIGH_EFFECTIVENESS) {
    reasons.push(`High effectiveness: ${(effectiveness * 100).toFixed(0)}%`);
  }

  if (falsePositiveRate > VALIDATION_THRESHOLDS.MAX_FALSE_POSITIVE_RATE) {
    if (recommendation === 'keep') {
      recommendation = 'improve';
    }
    reasons.push(`High false positive rate: ${(falsePositiveRate * 100).toFixed(0)}%`);
  }

  if (reasons.length === 0) {
    reasons.push('Rule performing within acceptable parameters');
  }

  return {
    ruleId: rule.id,
    status,
    triggerCount: metrics.triggerCount,
    successCount: metrics.successCount,
    effectivenessScore: effectiveness,
    recommendation,
    reasons
  };
}

/**
 * Compare rule performance against control group (A/B test)
 */
export function compareWithControl(
  ruleMetrics: RuleMetrics,
  controlMetrics: {
    totalTasks: number;
    errors: number;
    avgDuration: number;
  }
): {
  improvement: number;
  isStatisticallySignificant: boolean;
  recommendation: string;
} {
  // Calculate error rates
  const ruleErrorRate = ruleMetrics.triggerCount > 0
    ? 1 - (ruleMetrics.successCount / ruleMetrics.triggerCount)
    : 1;

  const controlErrorRate = controlMetrics.totalTasks > 0
    ? controlMetrics.errors / controlMetrics.totalTasks
    : 0;

  // Calculate improvement
  const improvement = controlErrorRate > 0
    ? ((controlErrorRate - ruleErrorRate) / controlErrorRate) * 100
    : 0;

  // Simple significance check (need more samples for proper statistical test)
  const totalSamples = ruleMetrics.triggerCount + controlMetrics.totalTasks;
  const isStatisticallySignificant = totalSamples >= 30 && Math.abs(improvement) > 10;

  let recommendation = 'Continue monitoring';
  if (improvement > 20 && isStatisticallySignificant) {
    recommendation = 'Rule is effective, keep active';
  } else if (improvement < -10 && isStatisticallySignificant) {
    recommendation = 'Rule may be counterproductive, consider deactivation';
  } else if (!isStatisticallySignificant) {
    recommendation = 'Need more data for conclusive results';
  }

  return {
    improvement,
    isStatisticallySignificant,
    recommendation
  };
}

/**
 * Batch validate multiple rules
 */
export function batchValidateRules(
  rules: GeneratedRule[],
  metricsMap: Map<string, RuleMetrics>
): ValidationResult[] {
  return rules.map(rule => {
    const metrics = metricsMap.get(rule.id) || {
      ruleId: rule.id,
      triggerCount: 0,
      successCount: 0,
      lastTriggeredAt: null,
      avgResponseTime: 0,
      errorPrevented: 0,
      falsePositives: 0
    };
    return validateRule(rule, metrics);
  });
}

/**
 * Get rules that should be deactivated
 */
export function getRulesToDeactivate(
  validationResults: ValidationResult[]
): string[] {
  return validationResults
    .filter(r => r.recommendation === 'deactivate')
    .map(r => r.ruleId);
}

/**
 * Get rules that need improvement
 */
export function getRulesToImprove(
  validationResults: ValidationResult[]
): ValidationResult[] {
  return validationResults.filter(r => r.recommendation === 'improve');
}

/**
 * Calculate overall system effectiveness
 */
export function calculateSystemEffectiveness(
  validationResults: ValidationResult[]
): {
  avgEffectiveness: number;
  activeRules: number;
  totalTriggers: number;
  totalSuccesses: number;
  healthScore: number;
} {
  const validResults = validationResults.filter(r => r.status !== 'insufficient_data');

  if (validResults.length === 0) {
    return {
      avgEffectiveness: 0,
      activeRules: 0,
      totalTriggers: 0,
      totalSuccesses: 0,
      healthScore: 0
    };
  }

  const totalTriggers = validResults.reduce((sum, r) => sum + r.triggerCount, 0);
  const totalSuccesses = validResults.reduce((sum, r) => sum + r.successCount, 0);
  const avgEffectiveness = totalTriggers > 0 ? totalSuccesses / totalTriggers : 0;

  // Health score based on effectiveness distribution
  const highEffectivenessCount = validResults.filter(
    r => r.effectivenessScore >= VALIDATION_THRESHOLDS.HIGH_EFFECTIVENESS
  ).length;

  const lowEffectivenessCount = validResults.filter(
    r => r.effectivenessScore < VALIDATION_THRESHOLDS.MIN_EFFECTIVENESS_TO_KEEP
  ).length;

  const healthScore = validResults.length > 0
    ? ((highEffectivenessCount - lowEffectivenessCount) / validResults.length + 1) / 2
    : 0;

  return {
    avgEffectiveness,
    activeRules: validResults.length,
    totalTriggers,
    totalSuccesses,
    healthScore: Math.max(0, Math.min(1, healthScore))
  };
}
