/**
import { Check, Filter, Group, Save } from 'lucide-react';

 * NCO Learning System - Feedback Analyzer
 *
 * Analyzes task results to evaluate rule effectiveness, identify patterns
 * in successful/failed tasks, and suggest rule improvements.
 *
 * @module learning/feedback-analyzer
 * @version 1.0.0
 */

import type {
  AIProvider,
  ErrorCategory,
  RuleType,
  EffectivenessReport,
  PreventionRule,
  DetectedPatternResult,
} from './types';
import type { RuleActionConfig } from './types/rules';
import { generateId } from './utils/fingerprint';

import { aiLogger } from '../logger';
// ============================================================================
// Types
// ============================================================================

/**
 * Task feedback record
 */
export interface TaskFeedback {
  taskId: string;
  provider: AIProvider;
  taskType: string;
  success: boolean;
  appliedRules: string[]; // rule IDs
  error?: {
    message: string;
    category: ErrorCategory;
    code?: string;
  };
  duration: number;
  timestamp: Date;
}

/**
 * Learning system metrics
 */
export interface LearningSystemMetrics {
  totalTasksAnalyzed: number;
  successRate: number;
  errorReductionRate: number;
  activeRuleCount: number;
  patternsCovered: number;
  patternsUncovered: number;
  avgRuleEffectiveness: number;
  preventedErrors: number;
  lastAnalysis: Date;
}

/**
 * Rule suggestion for improvement
 */
export interface RuleSuggestionItem {
  type:
    | 'modify_condition'
    | 'modify_action'
    | 'increase_priority'
    | 'decrease_priority'
    | 'deactivate';
  description: string;
  confidence: number;
  suggestedChange?: {
    field: string;
    currentValue: unknown;
    suggestedValue: unknown;
  };
}

/**
 * Failure pattern analysis
 */
export interface FailurePattern {
  commonCharacteristics: {
    providers?: AIProvider[];
    taskTypes?: string[];
    errorPatterns?: string[];
    timeOfDay?: number[];
  };
  failureCount: number;
  examples: string[]; // task IDs
}

/**
 * Trend data point
 */
export interface TrendData {
  timestamp: string;
  value: number;
  label?: string;
}

/**
 * Learning insight
 */
export interface LearningInsightItem {
  id: string;
  type: 'improvement' | 'warning' | 'recommendation' | 'achievement';
  title: string;
  description: string;
  metric?: {
    name: string;
    value: number;
    change: number; // percentage change
  };
  relatedRuleIds?: string[];
  generatedAt: Date;
}

/**
 * Rule recommendation for new rule creation
 */
export interface RuleRecommendation {
  patternSignature: string;
  suggestedRuleType: RuleType;
  suggestedAction: Partial<RuleActionConfig>;
  confidence: number;
  basedOnPatterns: string[]; // pattern IDs
  estimatedImpact: number; // estimated error reduction %
}

/**
 * Feedback event types
 */
export type FeedbackEventType =
  | 'feedback:recorded'
  | 'analysis:complete'
  | 'insight:generated';

/**
 * Feedback event payload
 */
export interface FeedbackEvent {
  type: FeedbackEventType;
  data:
    | TaskFeedback
    | EffectivenessReport[]
    | LearningInsightItem;
  timestamp: Date;
}

/**
 * Feedback event listener
 */
export type FeedbackEventListener = (event: FeedbackEvent) => void;

/**
 * Stored feedback data structure
 */
interface FeedbackStorage {
  feedbackRecords: TaskFeedback[];
  metrics: LearningSystemMetrics;
  lastUpdated: string;
}

// ============================================================================
// Constants
// ============================================================================

const FEEDBACK_STORAGE_PATH = '.nco-workspace/learning-feedback.json';
const LEARNING_API_BASE = '/api/learning';
const CACHE_TTL_MS = 60000; // 1 minute cache TTL

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Calculate rule effectiveness score
 */
function calculateEffectiveness(
  triggerCount: number,
  successCount: number
): number {
  if (triggerCount === 0) return 0;
  return successCount / triggerCount;
}

/**
 * Get recommendation based on effectiveness score and false positive rate
 */
function getRecommendation(
  score: number,
  falsePositiveRate: number
): EffectivenessReport['recommendation'] {
  if (score >= 0.8 && falsePositiveRate < 0.1) return 'keep';
  if (score >= 0.5) return 'adjust';
  if (score < 0.3 || falsePositiveRate > 0.3) return 'disable';
  return 'review';
}

/**
 * Calculate trend from data points
 */
function calculateTrend(
  dataPoints: TrendData[]
): 'increasing' | 'stable' | 'decreasing' {
  if (dataPoints.length < 2) return 'stable';

  const midpoint = Math.ceil(dataPoints.length / 2);
  const recent = dataPoints.slice(-midpoint);
  const older = dataPoints.slice(0, Math.floor(dataPoints.length / 2));

  if (older.length === 0 || recent.length === 0) return 'stable';

  const recentAvg = recent.reduce((s, d) => s + d.value, 0) / recent.length;
  const olderAvg = older.reduce((s, d) => s + d.value, 0) / older.length;

  if (olderAvg === 0) {
    return recentAvg > 0 ? 'increasing' : 'stable';
  }

  const change = (recentAvg - olderAvg) / olderAvg;

  if (change > 0.1) return 'increasing';
  if (change < -0.1) return 'decreasing';
  return 'stable';
}

/**
 * Get time range bounds in milliseconds
 */
function getTimeRangeBounds(
  timeRange: '24h' | '7d' | '30d'
): { start: number; end: number } {
  const now = Date.now();
  const msPerHour = 3600000;
  const msPerDay = 24 * msPerHour;

  let start: number;
  switch (timeRange) {
    case '24h':
      start = now - msPerDay;
      break;
    case '7d':
      start = now - 7 * msPerDay;
      break;
    case '30d':
      start = now - 30 * msPerDay;
      break;
  }

  return { start, end: now };
}

// ============================================================================
// FeedbackAnalyzer Class
// ============================================================================

/**
 * FeedbackAnalyzer class
 *
 * Analyzes task feedback to evaluate rule effectiveness and generate insights.
 */
export class FeedbackAnalyzer {
  private listeners: Set<FeedbackEventListener> = new Set();
  private feedbackCache: TaskFeedback[] = [];
  private metricsCache: LearningSystemMetrics | null = null;
  private insightsCache: LearningInsightItem[] = [];
  private lastCacheUpdate: number = 0;
  private initialized: boolean = false;

  constructor() {
    // Initialize with empty state
  }

  /**
   * Initialize the analyzer by loading stored feedback
   */
  async initialize(): Promise<void> {
    if (this.initialized) return;

    try {
      const stored = await this.loadFeedbackStorage();
      if (stored) {
        this.feedbackCache = stored.feedbackRecords.map((r) => ({
          ...r,
          timestamp: new Date(r.timestamp),
        }));
        this.metricsCache = {
          ...stored.metrics,
          lastAnalysis: new Date(stored.metrics.lastAnalysis),
        };
      }
      this.initialized = true;
    } catch {
      // Start with empty state if loading fails
      this.feedbackCache = [];
      this.metricsCache = null;
      this.initialized = true;
    }
  }

  /**
   * Add event listener for feedback events
   */
  addEventListener(listener: FeedbackEventListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /**
   * Emit feedback event to all listeners
   */
  private emitEvent(
    type: FeedbackEventType,
    data: TaskFeedback | EffectivenessReport[] | LearningInsightItem
  ): void {
    const event: FeedbackEvent = {
      type,
      data,
      timestamp: new Date(),
    };

    this.listeners.forEach((listener) => {
      try {
        listener(event);
      } catch {
        // Ignore listener errors
      }
    });
  }

  // ============================================================================
  // Feedback Collection
  // ============================================================================

  /**
   * Record task completion feedback
   */
  async recordFeedback(feedback: TaskFeedback): Promise<void> {
    await this.initialize();

    // Add to cache
    this.feedbackCache.push(feedback);

    // Invalidate metrics cache
    this.metricsCache = null;
    this.lastCacheUpdate = 0;

    // Persist to storage
    await this.saveFeedbackStorage();

    // Emit event
    this.emitEvent('feedback:recorded', feedback);
  }

  // ============================================================================
  // Effectiveness Analysis
  // ============================================================================

  /**
   * Analyze rule effectiveness based on collected feedback
   */
  async analyzeRuleEffectiveness(
    ruleId?: string | null
  ): Promise<EffectivenessReport[]> {
    await this.initialize();

    // Get all rules
    const rules = await this.fetchRules(ruleId ?? undefined);

    if (rules.length === 0) {
      return [];
    }

    const reports: EffectivenessReport[] = [];

    for (const rule of rules) {
      // Get feedback for this rule
      const ruleFeedback = this.feedbackCache.filter((f) =>
        f.appliedRules.includes(rule.id)
      );

      const triggerCount = ruleFeedback.length;
      const successCount = ruleFeedback.filter((f) => f.success).length;
      const failureCount = triggerCount - successCount;

      // Calculate false positive rate (rule applied but task still failed)
      const falsePositiveRate =
        triggerCount > 0 ? failureCount / triggerCount : 0;

      // Calculate effectiveness score
      const effectivenessScore = calculateEffectiveness(
        triggerCount,
        successCount
      );

      // Generate suggestions
      const suggestions = this.generateSuggestionsForRule(
        rule,
        effectivenessScore,
        falsePositiveRate,
        ruleFeedback
      );

      reports.push({
        ruleId: rule.id,
        ruleName: rule.name,
        triggerCount,
        successCount,
        effectivenessScore,
        falsePositiveRate,
        recommendation: getRecommendation(effectivenessScore, falsePositiveRate),
        suggestions,
        lastEvaluated: new Date(),
      });
    }

    // Emit analysis complete event
    this.emitEvent('analysis:complete', reports);

    return reports;
  }

  /**
   * Calculate overall learning system effectiveness
   */
  async calculateSystemMetrics(): Promise<LearningSystemMetrics> {
    await this.initialize();

    // Return cached metrics if still valid
    if (
      this.metricsCache &&
      Date.now() - this.lastCacheUpdate < CACHE_TTL_MS
    ) {
      return this.metricsCache;
    }

    const totalTasks = this.feedbackCache.length;
    const successfulTasks = this.feedbackCache.filter((f) => f.success).length;
    const successRate = totalTasks > 0 ? successfulTasks / totalTasks : 0;

    // Get rules
    const rules = await this.fetchRules();
    const activeRuleCount = rules.filter(
      (r) => r.metadata.isActive
    ).length;

    // Get patterns
    const patterns = await this.fetchPatterns();
    const patternsCovered = patterns.filter(
      (p) => p.metadata?.hasRule === true
    ).length;
    const patternsUncovered = patterns.length - patternsCovered;

    // Calculate average rule effectiveness
    const ruleEffectivenessReports = await this.analyzeRuleEffectiveness();
    const avgRuleEffectiveness =
      ruleEffectivenessReports.length > 0
        ? ruleEffectivenessReports.reduce(
            (sum, r) => sum + r.effectivenessScore,
            0
          ) / ruleEffectivenessReports.length
        : 0;

    // Calculate error reduction rate
    // Compare errors with rules applied vs without
    const tasksWithRules = this.feedbackCache.filter(
      (f) => f.appliedRules.length > 0
    );
    const tasksWithoutRules = this.feedbackCache.filter(
      (f) => f.appliedRules.length === 0
    );

    const errorRateWithRules =
      tasksWithRules.length > 0
        ? tasksWithRules.filter((f) => !f.success).length / tasksWithRules.length
        : 0;
    const errorRateWithoutRules =
      tasksWithoutRules.length > 0
        ? tasksWithoutRules.filter((f) => !f.success).length /
          tasksWithoutRules.length
        : 0;

    const errorReductionRate =
      errorRateWithoutRules > 0
        ? Math.max(
            0,
            (errorRateWithoutRules - errorRateWithRules) / errorRateWithoutRules
          )
        : 0;

    // Count prevented errors (successful tasks with rules that would have failed)
    const preventedErrors = Math.round(
      tasksWithRules.filter((f) => f.success).length * errorRateWithoutRules
    );

    const metrics: LearningSystemMetrics = {
      totalTasksAnalyzed: totalTasks,
      successRate,
      errorReductionRate,
      activeRuleCount,
      patternsCovered,
      patternsUncovered,
      avgRuleEffectiveness,
      preventedErrors,
      lastAnalysis: new Date(),
    };

    // Update cache
    this.metricsCache = metrics;
    this.lastCacheUpdate = Date.now();

    return metrics;
  }

  /**
   * Identify rules that need adjustment
   */
  async identifyUnderperformingRules(): Promise<EffectivenessReport[]> {
    const reports = await this.analyzeRuleEffectiveness();

    // Filter for underperforming rules
    return reports.filter(
      (r) =>
        r.recommendation === 'disable' ||
        r.recommendation === 'review' ||
        r.effectivenessScore < 0.5 ||
        r.falsePositiveRate > 0.3
    );
  }

  // ============================================================================
  // Improvement Suggestions
  // ============================================================================

  /**
   * Generate improvement suggestions for a rule
   */
  async generateRuleSuggestions(ruleId: string): Promise<RuleSuggestionItem[]> {
    await this.initialize();

    const suggestions: RuleSuggestionItem[] = [];

    // Get the rule
    const rules = await this.fetchRules(ruleId);
    if (rules.length === 0) {
      return suggestions;
    }

    const rule = rules[0];

    // Get feedback for this rule
    const ruleFeedback = this.feedbackCache.filter((f) =>
      f.appliedRules.includes(ruleId)
    );

    const successCount = ruleFeedback.filter((f) => f.success).length;
    const failureCount = ruleFeedback.length - successCount;
    const effectivenessScore = calculateEffectiveness(
      ruleFeedback.length,
      successCount
    );
    const falsePositiveRate =
      ruleFeedback.length > 0 ? failureCount / ruleFeedback.length : 0;

    // Analyze failure patterns
    const failurePatterns = await this.analyzeFailurePatterns(ruleId);

    // Suggestion: Deactivate if very ineffective
    if (effectivenessScore < 0.2 && ruleFeedback.length >= 10) {
      suggestions.push({
        type: 'deactivate',
        description:
          'Rule has very low effectiveness and should be deactivated',
        confidence: 0.9,
      });
    }

    // Suggestion: Modify conditions if high false positive rate
    if (falsePositiveRate > 0.3 && ruleFeedback.length >= 5) {
      // Check if failures are concentrated on specific providers
      const failedByProvider = new Map<AIProvider, number>();
      ruleFeedback
        .filter((f) => !f.success)
        .forEach((f) => {
          failedByProvider.set(
            f.provider,
            (failedByProvider.get(f.provider) ?? 0) + 1
          );
        });

      const maxFailedProvider = Array.from(failedByProvider.entries()).sort(
        (a, b) => b[1] - a[1]
      )[0];

      if (
        maxFailedProvider &&
        maxFailedProvider[1] > failureCount * 0.5
      ) {
        suggestions.push({
          type: 'modify_condition',
          description: `Consider excluding provider "${maxFailedProvider[0]}" from rule conditions`,
          confidence: 0.7,
          suggestedChange: {
            field: 'conditions.providers',
            currentValue: rule.conditions.providers,
            suggestedValue: (rule.conditions.providers ?? []).filter(
              (p) => p !== maxFailedProvider[0]
            ),
          },
        });
      }
    }

    // Suggestion: Adjust priority based on effectiveness
    if (effectivenessScore >= 0.8 && rule.metadata.priority < 80) {
      suggestions.push({
        type: 'increase_priority',
        description: 'Rule is highly effective and should have higher priority',
        confidence: 0.8,
        suggestedChange: {
          field: 'metadata.priority',
          currentValue: rule.metadata.priority,
          suggestedValue: Math.min(100, rule.metadata.priority + 20),
        },
      });
    } else if (effectivenessScore < 0.4 && rule.metadata.priority > 50) {
      suggestions.push({
        type: 'decrease_priority',
        description: 'Rule has low effectiveness and should have lower priority',
        confidence: 0.7,
        suggestedChange: {
          field: 'metadata.priority',
          currentValue: rule.metadata.priority,
          suggestedValue: Math.max(10, rule.metadata.priority - 20),
        },
      });
    }

    // Suggestion: Modify action based on failure patterns
    if (failurePatterns.length > 0) {
      const primaryPattern = failurePatterns[0];

      // If failures are concentrated at specific times
      if (
        primaryPattern.commonCharacteristics.timeOfDay &&
        primaryPattern.commonCharacteristics.timeOfDay.length > 0
      ) {
        suggestions.push({
          type: 'modify_condition',
          description: `Consider adding time-based conditions to avoid failures during hours: ${primaryPattern.commonCharacteristics.timeOfDay.join(', ')}`,
          confidence: 0.6,
          suggestedChange: {
            field: 'conditions.timeConditions',
            currentValue: rule.conditions.timeConditions,
            suggestedValue: {
              ...rule.conditions.timeConditions,
              activeHours: {
                start: 0,
                end: 24,
              },
            },
          },
        });
      }
    }

    return suggestions;
  }

  /**
   * Identify patterns in rule failures
   */
  async analyzeFailurePatterns(ruleId: string): Promise<FailurePattern[]> {
    await this.initialize();

    const patterns: FailurePattern[] = [];

    // Get feedback for this rule
    const ruleFeedback = this.feedbackCache.filter(
      (f) => f.appliedRules.includes(ruleId) && !f.success
    );

    if (ruleFeedback.length === 0) {
      return patterns;
    }

    // Group by provider
    const byProvider = new Map<AIProvider, TaskFeedback[]>();
    ruleFeedback.forEach((f) => {
      const existing = byProvider.get(f.provider) ?? [];
      existing.push(f);
      byProvider.set(f.provider, existing);
    });

    // Group by task type
    const byTaskType = new Map<string, TaskFeedback[]>();
    ruleFeedback.forEach((f) => {
      const existing = byTaskType.get(f.taskType) ?? [];
      existing.push(f);
      byTaskType.set(f.taskType, existing);
    });

    // Group by error pattern
    const byErrorPattern = new Map<string, TaskFeedback[]>();
    ruleFeedback.forEach((f) => {
      if (f.error) {
        const key = `${f.error.category}:${f.error.code ?? 'unknown'}`;
        const existing = byErrorPattern.get(key) ?? [];
        existing.push(f);
        byErrorPattern.set(key, existing);
      }
    });

    // Group by time of day (hour)
    const byHour = new Map<number, TaskFeedback[]>();
    ruleFeedback.forEach((f) => {
      const hour = f.timestamp.getHours();
      const existing = byHour.get(hour) ?? [];
      existing.push(f);
      byHour.set(hour, existing);
    });

    // Find concentrated patterns
    const totalFailures = ruleFeedback.length;
    const threshold = 0.4; // 40% concentration

    // Provider-based pattern
    for (const [provider, failures] of byProvider) {
      if (failures.length / totalFailures >= threshold) {
        patterns.push({
          commonCharacteristics: {
            providers: [provider],
          },
          failureCount: failures.length,
          examples: failures.slice(0, 5).map((f) => f.taskId),
        });
      }
    }

    // Task type-based pattern
    for (const [taskType, failures] of byTaskType) {
      if (failures.length / totalFailures >= threshold) {
        patterns.push({
          commonCharacteristics: {
            taskTypes: [taskType],
          },
          failureCount: failures.length,
          examples: failures.slice(0, 5).map((f) => f.taskId),
        });
      }
    }

    // Error pattern-based
    for (const [errorPattern, failures] of byErrorPattern) {
      if (failures.length / totalFailures >= threshold) {
        patterns.push({
          commonCharacteristics: {
            errorPatterns: [errorPattern],
          },
          failureCount: failures.length,
          examples: failures.slice(0, 5).map((f) => f.taskId),
        });
      }
    }

    // Time-based pattern (find peak hours)
    const peakHours: number[] = [];
    for (const [hour, failures] of byHour) {
      if (failures.length / totalFailures >= threshold / 3) {
        // Lower threshold for time
        peakHours.push(hour);
      }
    }
    if (peakHours.length > 0 && peakHours.length < 8) {
      // Only if concentrated
      patterns.push({
        commonCharacteristics: {
          timeOfDay: peakHours.sort((a, b) => a - b),
        },
        failureCount: peakHours.reduce(
          (sum, h) => sum + (byHour.get(h)?.length ?? 0),
          0
        ),
        examples: ruleFeedback.slice(0, 5).map((f) => f.taskId),
      });
    }

    // Sort by failure count
    patterns.sort((a, b) => b.failureCount - a.failureCount);

    return patterns;
  }

  // ============================================================================
  // Trend Analysis
  // ============================================================================

  /**
   * Calculate error trend over time
   */
  async calculateErrorTrend(
    timeRange: '24h' | '7d' | '30d'
  ): Promise<TrendData[]> {
    await this.initialize();

    const { start, end } = getTimeRangeBounds(timeRange);
    const data: TrendData[] = [];

    // Determine bucket size based on time range
    let bucketMs: number;
    let dateFormat: (d: Date) => string;

    switch (timeRange) {
      case '24h':
        bucketMs = 3600000; // 1 hour
        dateFormat = (d) =>
          `${d.getHours().toString().padStart(2, '0')}:00`;
        break;
      case '7d':
        bucketMs = 86400000; // 1 day
        dateFormat = (d) =>
          `${d.getMonth() + 1}/${d.getDate()}`;
        break;
      case '30d':
        bucketMs = 86400000; // 1 day
        dateFormat = (d) =>
          `${d.getMonth() + 1}/${d.getDate()}`;
        break;
    }

    // Filter feedback within time range
    const rangeFiltered = this.feedbackCache.filter(
      (f) =>
        f.timestamp.getTime() >= start && f.timestamp.getTime() <= end
    );

    // Group by bucket
    const buckets = new Map<number, { total: number; errors: number }>();

    for (let t = start; t <= end; t += bucketMs) {
      buckets.set(t, { total: 0, errors: 0 });
    }

    rangeFiltered.forEach((f) => {
      const bucketKey =
        Math.floor(f.timestamp.getTime() / bucketMs) * bucketMs;
      const bucket = buckets.get(bucketKey) ?? { total: 0, errors: 0 };
      bucket.total++;
      if (!f.success) {
        bucket.errors++;
      }
      buckets.set(bucketKey, bucket);
    });

    // Convert to trend data
    for (const [timestamp, bucket] of buckets) {
      const errorRate =
        bucket.total > 0 ? bucket.errors / bucket.total : 0;
      data.push({
        timestamp: new Date(timestamp).toISOString(),
        value: errorRate * 100, // percentage
        label: dateFormat(new Date(timestamp)),
      });
    }

    return data;
  }

  /**
   * Calculate rule effectiveness trend
   */
  async calculateEffectivenessTrend(
    ruleId: string,
    timeRange: '24h' | '7d' | '30d'
  ): Promise<TrendData[]> {
    await this.initialize();

    const { start, end } = getTimeRangeBounds(timeRange);
    const data: TrendData[] = [];

    // Determine bucket size
    let bucketMs: number;
    let dateFormat: (d: Date) => string;

    switch (timeRange) {
      case '24h':
        bucketMs = 3600000 * 4; // 4 hours
        dateFormat = (d) =>
          `${d.getHours().toString().padStart(2, '0')}:00`;
        break;
      case '7d':
        bucketMs = 86400000; // 1 day
        dateFormat = (d) =>
          `${d.getMonth() + 1}/${d.getDate()}`;
        break;
      case '30d':
        bucketMs = 86400000 * 3; // 3 days
        dateFormat = (d) =>
          `${d.getMonth() + 1}/${d.getDate()}`;
        break;
    }

    // Filter feedback for this rule within time range
    const rangeFiltered = this.feedbackCache.filter(
      (f) =>
        f.appliedRules.includes(ruleId) &&
        f.timestamp.getTime() >= start &&
        f.timestamp.getTime() <= end
    );

    // Group by bucket
    const buckets = new Map<number, { total: number; success: number }>();

    for (let t = start; t <= end; t += bucketMs) {
      buckets.set(t, { total: 0, success: 0 });
    }

    rangeFiltered.forEach((f) => {
      const bucketKey =
        Math.floor(f.timestamp.getTime() / bucketMs) * bucketMs;
      const bucket = buckets.get(bucketKey) ?? { total: 0, success: 0 };
      bucket.total++;
      if (f.success) {
        bucket.success++;
      }
      buckets.set(bucketKey, bucket);
    });

    // Convert to trend data
    for (const [timestamp, bucket] of buckets) {
      const effectiveness =
        bucket.total > 0 ? bucket.success / bucket.total : 0;
      data.push({
        timestamp: new Date(timestamp).toISOString(),
        value: effectiveness * 100, // percentage
        label: dateFormat(new Date(timestamp)),
      });
    }

    return data;
  }

  /**
   * Get prevention rate (errors prevented / total potential errors)
   */
  async getPreventionRate(
    timeRange?: '24h' | '7d' | '30d'
  ): Promise<number> {
    await this.initialize();

    let feedback = this.feedbackCache;

    // Apply time filter if specified
    if (timeRange) {
      const { start, end } = getTimeRangeBounds(timeRange);
      feedback = feedback.filter(
        (f) =>
          f.timestamp.getTime() >= start && f.timestamp.getTime() <= end
      );
    }

    const tasksWithRules = feedback.filter(
      (f) => f.appliedRules.length > 0
    );
    const tasksWithoutRules = feedback.filter(
      (f) => f.appliedRules.length === 0
    );

    // Calculate error rates
    const errorRateWithRules =
      tasksWithRules.length > 0
        ? tasksWithRules.filter((f) => !f.success).length /
          tasksWithRules.length
        : 0;
    const errorRateWithoutRules =
      tasksWithoutRules.length > 0
        ? tasksWithoutRules.filter((f) => !f.success).length /
          tasksWithoutRules.length
        : 0;

    // Prevention rate
    if (errorRateWithoutRules === 0) {
      return 0;
    }

    return Math.max(
      0,
      (errorRateWithoutRules - errorRateWithRules) / errorRateWithoutRules
    );
  }

  // ============================================================================
  // Learning Insights
  // ============================================================================

  /**
   * Generate learning insights summary
   */
  async generateInsights(): Promise<LearningInsightItem[]> {
    await this.initialize();

    // Return cached insights if still valid
    if (
      this.insightsCache.length > 0 &&
      Date.now() - this.lastCacheUpdate < CACHE_TTL_MS
    ) {
      return this.insightsCache;
    }

    const insights: LearningInsightItem[] = [];
    const metrics = await this.calculateSystemMetrics();

    // Success rate insight
    if (metrics.successRate >= 0.9) {
      insights.push({
        id: generateId('ins'),
        type: 'achievement',
        title: 'High Success Rate',
        description: `System is achieving ${(metrics.successRate * 100).toFixed(1)}% success rate`,
        metric: {
          name: 'Success Rate',
          value: metrics.successRate * 100,
          change: 0, // TODO: Calculate actual change
        },
        generatedAt: new Date(),
      });
    } else if (metrics.successRate < 0.7) {
      insights.push({
        id: generateId('ins'),
        type: 'warning',
        title: 'Low Success Rate',
        description: `Success rate is at ${(metrics.successRate * 100).toFixed(1)}%. Consider reviewing underperforming rules.`,
        metric: {
          name: 'Success Rate',
          value: metrics.successRate * 100,
          change: 0,
        },
        generatedAt: new Date(),
      });
    }

    // Error reduction insight
    if (metrics.errorReductionRate > 0.2) {
      insights.push({
        id: generateId('ins'),
        type: 'improvement',
        title: 'Effective Error Reduction',
        description: `Rules are reducing errors by ${(metrics.errorReductionRate * 100).toFixed(1)}%`,
        metric: {
          name: 'Error Reduction',
          value: metrics.errorReductionRate * 100,
          change: 0,
        },
        generatedAt: new Date(),
      });
    }

    // Uncovered patterns warning
    if (metrics.patternsUncovered > 0) {
      insights.push({
        id: generateId('ins'),
        type: 'recommendation',
        title: 'Uncovered Error Patterns',
        description: `${metrics.patternsUncovered} error patterns don't have prevention rules. Consider creating new rules.`,
        metric: {
          name: 'Uncovered Patterns',
          value: metrics.patternsUncovered,
          change: 0,
        },
        generatedAt: new Date(),
      });
    }

    // Rule effectiveness insight
    if (metrics.avgRuleEffectiveness < 0.5 && metrics.activeRuleCount > 0) {
      insights.push({
        id: generateId('ins'),
        type: 'warning',
        title: 'Low Rule Effectiveness',
        description: `Average rule effectiveness is ${(metrics.avgRuleEffectiveness * 100).toFixed(1)}%. Review and adjust rules.`,
        metric: {
          name: 'Avg Effectiveness',
          value: metrics.avgRuleEffectiveness * 100,
          change: 0,
        },
        generatedAt: new Date(),
      });
    }

    // Get underperforming rules
    const underperformingRules = await this.identifyUnderperformingRules();
    if (underperformingRules.length > 0) {
      insights.push({
        id: generateId('ins'),
        type: 'recommendation',
        title: 'Rules Need Attention',
        description: `${underperformingRules.length} rules are underperforming and may need adjustment or deactivation`,
        relatedRuleIds: underperformingRules.map((r) => r.ruleId),
        generatedAt: new Date(),
      });
    }

    // Calculate error trend
    const errorTrend = await this.calculateErrorTrend('7d');
    const trendDirection = calculateTrend(errorTrend);

    if (trendDirection === 'increasing') {
      insights.push({
        id: generateId('ins'),
        type: 'warning',
        title: 'Increasing Error Rate',
        description:
          'Error rate has been increasing over the past week. Investigate new error patterns.',
        generatedAt: new Date(),
      });
    } else if (trendDirection === 'decreasing') {
      insights.push({
        id: generateId('ins'),
        type: 'improvement',
        title: 'Decreasing Error Rate',
        description:
          'Error rate has been decreasing over the past week. Prevention rules are working.',
        generatedAt: new Date(),
      });
    }

    // Cache insights
    this.insightsCache = insights;

    // Emit insight events
    for (const insight of insights) {
      this.emitEvent('insight:generated', insight);
    }

    return insights;
  }

  /**
   * Get recommendations for new rules
   */
  async getNewRuleRecommendations(): Promise<RuleRecommendation[]> {
    await this.initialize();

    const recommendations: RuleRecommendation[] = [];

    // Get uncovered patterns
    const patterns = await this.fetchPatterns();
    const uncoveredPatterns = patterns.filter(
      (p) => p.metadata?.hasRule !== true
    );

    // Get failed feedback without rules
    const failedWithoutRules = this.feedbackCache.filter(
      (f) => !f.success && f.appliedRules.length === 0
    );

    // Group by error category
    const errorCategories = new Map<ErrorCategory, TaskFeedback[]>();
    failedWithoutRules.forEach((f) => {
      if (f.error) {
        const existing = errorCategories.get(f.error.category) ?? [];
        existing.push(f);
        errorCategories.set(f.error.category, existing);
      }
    });

    // Create recommendations for common errors
    for (const [category, failures] of errorCategories) {
      if (failures.length >= 3) {
        // Minimum 3 occurrences
        const providers = [
          ...new Set(failures.map((f) => f.provider)),
        ];
        const taskTypes = [...new Set(failures.map((f) => f.taskType))];

        // Determine rule type based on error category
        let suggestedRuleType: RuleType;
        let suggestedAction: Partial<RuleActionConfig>;

        switch (category) {
          case 'rate_limit':
          case 'quota_exceeded':
            suggestedRuleType = 'pre_check';
            suggestedAction = {
              checkType: 'rate_limit',
              blockOnFailure: true,
              warningMessage: `Rate limit detected for ${category}`,
            };
            break;
          case 'timeout':
          case 'network':
          case 'service_unavailable':
            suggestedRuleType = 'retry_strategy';
            suggestedAction = {
              maxRetries: 3,
              initialDelayMs: 1000,
              backoffMultiplier: 2,
              maxDelayMs: 30000,
              retryOn: [category],
            };
            break;
          default:
            suggestedRuleType = 'fallback';
            suggestedAction = {
              providerChain: providers.slice(1),
              useCached: false,
              returnPartial: false,
            };
        }

        // Calculate confidence based on frequency and consistency
        const confidence = Math.min(
          0.9,
          0.3 + failures.length * 0.05 + (providers.length === 1 ? 0.2 : 0)
        );

        // Estimate impact based on failure frequency
        const estimatedImpact = Math.min(
          50,
          (failures.length / Math.max(1, failedWithoutRules.length)) * 100
        );

        recommendations.push({
          patternSignature: `${category}_${providers.join('_')}_${taskTypes.join('_')}`,
          suggestedRuleType,
          suggestedAction,
          confidence,
          basedOnPatterns: uncoveredPatterns
            .filter((p) => p.errorCategory === category)
            .slice(0, 3)
            .map((p) => p.id),
          estimatedImpact,
        });
      }
    }

    // Sort by estimated impact
    recommendations.sort((a, b) => b.estimatedImpact - a.estimatedImpact);

    return recommendations.slice(0, 10); // Return top 10
  }

  // ============================================================================
  // Private Methods
  // ============================================================================

  /**
   * Generate suggestions for a specific rule
   */
  private generateSuggestionsForRule(
    rule: PreventionRule,
    effectivenessScore: number,
    falsePositiveRate: number,
    _feedback: TaskFeedback[]
  ): string[] {
    const suggestions: string[] = [];

    if (effectivenessScore < 0.3) {
      suggestions.push('Consider deactivating this rule due to low effectiveness');
    }

    if (falsePositiveRate > 0.3) {
      suggestions.push('High false positive rate - consider narrowing conditions');
    }

    if (effectivenessScore >= 0.8 && rule.metadata.priority < 80) {
      suggestions.push('Rule is effective - consider increasing priority');
    }

    if (rule.effectiveness.triggerCount < 5) {
      suggestions.push('Insufficient data - continue monitoring');
    }

    return suggestions;
  }

  /**
   * Load feedback storage from file
   */
  private async loadFeedbackStorage(): Promise<FeedbackStorage | null> {
    try {
      const response = await fetch(`/api/file?path=${encodeURIComponent(FEEDBACK_STORAGE_PATH)}`);
      if (!response.ok) {
        return null;
      }
      const data = await response.json();
      return data;
    } catch {
      return null;
    }
  }

  /**
   * Save feedback storage to file
   */
  private async saveFeedbackStorage(): Promise<void> {
    const storage: FeedbackStorage = {
      feedbackRecords: this.feedbackCache,
      metrics: this.metricsCache ?? {
        totalTasksAnalyzed: 0,
        successRate: 0,
        errorReductionRate: 0,
        activeRuleCount: 0,
        patternsCovered: 0,
        patternsUncovered: 0,
        avgRuleEffectiveness: 0,
        preventedErrors: 0,
        lastAnalysis: new Date(),
      },
      lastUpdated: new Date().toISOString(),
    };

    try {
      await fetch('/api/file', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          path: FEEDBACK_STORAGE_PATH,
          content: JSON.stringify(storage, null, 2),
        }),
      });
    } catch (error) {
      aiLogger.error('[FeedbackAnalyzer] Failed to save storage:', error);
    }
  }

  /**
   * Fetch rules from API
   */
  private async fetchRules(ruleId?: string): Promise<PreventionRule[]> {
    try {
      const url = ruleId
        ? `${LEARNING_API_BASE}/rules/${ruleId}`
        : `${LEARNING_API_BASE}/rules`;

      const response = await fetch(url);
      if (!response.ok) {
        return [];
      }

      const data = await response.json();

      if (ruleId) {
        return data.rule ? [this.parseRule(data.rule)] : [];
      }

      return (data.rules ?? []).map((r: unknown) => this.parseRule(r));
    } catch {
      return [];
    }
  }

  /**
   * Parse rule from API response
   */
  private parseRule(row: unknown): PreventionRule {
    const r = row as Record<string, unknown>;
    return {
      id: String(r.id ?? ''),
      name: String(r.name ?? ''),
      description: r.description ? String(r.description) : null,
      type: (r.rule_type ?? r.type ?? 'pre_check') as RuleType,
      conditions: {
        providers: r.condition_providers
          ? JSON.parse(String(r.condition_providers))
          : null,
        taskTypes: r.condition_task_types
          ? JSON.parse(String(r.condition_task_types))
          : null,
        errorPatterns: r.condition_error_patterns
          ? JSON.parse(String(r.condition_error_patterns))
          : null,
        expression: r.condition_expression
          ? String(r.condition_expression)
          : null,
        timeConditions: null,
      },
      action: {
        type: (r.action_type ?? r.type ?? 'pre_check') as RuleType,
        config: r.action_config
          ? JSON.parse(String(r.action_config))
          : { checkType: 'health', blockOnFailure: false },
      },
      effectiveness: {
        triggerCount: Number(r.trigger_count ?? 0),
        successCount: Number(r.success_count ?? 0),
        score: Number(r.effectiveness_score ?? 0),
        lastTriggered: r.last_triggered_at
          ? new Date(String(r.last_triggered_at))
          : null,
      },
      metadata: {
        source: (r.source ?? 'auto') as 'auto' | 'manual' | 'ai_suggested',
        sourcePatternId: r.source_pattern_id
          ? String(r.source_pattern_id)
          : null,
        isActive: Boolean(r.is_active ?? true),
        priority: Number(r.priority ?? 50),
        createdAt: r.created_at ? new Date(String(r.created_at)) : new Date(),
        updatedAt: r.updated_at ? new Date(String(r.updated_at)) : new Date(),
      },
    };
  }

  /**
   * Fetch patterns from API
   */
  private async fetchPatterns(): Promise<DetectedPatternResult[]> {
    try {
      const response = await fetch(`${LEARNING_API_BASE}/patterns`);
      if (!response.ok) {
        return [];
      }

      const data = await response.json();
      return (data.patterns ?? []).map((p: unknown) => {
        const row = p as Record<string, unknown>;
        return {
          id: String(row.id ?? ''),
          fingerprint: String(row.pattern_signature ?? row.fingerprint ?? ''),
          patternType: (row.pattern_type ?? 'frequency') as 'frequency' | 'sequence' | 'correlation' | 'anomaly',
          errorCategory: (row.error_type ?? 'unknown') as ErrorCategory,
          provider: row.provider as AIProvider | undefined,
          frequency: Number(row.occurrence_count ?? 0),
          confidence: Number(row.confidence ?? 0),
          samples: row.sample_errors
            ? JSON.parse(String(row.sample_errors))
            : [],
          metadata: {
            hasRule: Boolean(row.resolution_rule_id),
            keywords: row.pattern_keywords
              ? JSON.parse(String(row.pattern_keywords))
              : [],
          },
          detectedAt: row.last_seen_at
            ? new Date(String(row.last_seen_at))
            : new Date(),
        };
      });
    } catch {
      return [];
    }
  }
}

// ============================================================================
// Singleton and Convenience Functions
// ============================================================================

let analyzerInstance: FeedbackAnalyzer | null = null;

/**
 * Get the FeedbackAnalyzer singleton instance
 */
export function getFeedbackAnalyzer(): FeedbackAnalyzer {
  if (!analyzerInstance) {
    analyzerInstance = new FeedbackAnalyzer();
  }
  return analyzerInstance;
}

/**
 * Feedback analyzer convenience object
 */
export const feedbackAnalyzer = {
  /**
   * Record task feedback
   */
  record: (feedback: TaskFeedback) =>
    getFeedbackAnalyzer().recordFeedback(feedback),

  /**
   * Analyze rule effectiveness
   */
  analyzeEffectiveness: (ruleId?: string | null) =>
    getFeedbackAnalyzer().analyzeRuleEffectiveness(ruleId),

  /**
   * Get system metrics
   */
  getMetrics: () => getFeedbackAnalyzer().calculateSystemMetrics(),

  /**
   * Get error trend
   */
  getTrend: (timeRange: '24h' | '7d' | '30d') =>
    getFeedbackAnalyzer().calculateErrorTrend(timeRange),

  /**
   * Get effectiveness trend for a rule
   */
  getEffectivenessTrend: (ruleId: string, timeRange: '24h' | '7d' | '30d') =>
    getFeedbackAnalyzer().calculateEffectivenessTrend(ruleId, timeRange),

  /**
   * Get prevention rate
   */
  getPreventionRate: (timeRange?: '24h' | '7d' | '30d') =>
    getFeedbackAnalyzer().getPreventionRate(timeRange),

  /**
   * Get learning insights
   */
  getInsights: () => getFeedbackAnalyzer().generateInsights(),

  /**
   * Get underperforming rules
   */
  getUnderperformingRules: () =>
    getFeedbackAnalyzer().identifyUnderperformingRules(),

  /**
   * Get rule suggestions
   */
  getRuleSuggestions: (ruleId: string) =>
    getFeedbackAnalyzer().generateRuleSuggestions(ruleId),

  /**
   * Analyze failure patterns
   */
  analyzeFailurePatterns: (ruleId: string) =>
    getFeedbackAnalyzer().analyzeFailurePatterns(ruleId),

  /**
   * Get new rule recommendations
   */
  getNewRuleRecommendations: () =>
    getFeedbackAnalyzer().getNewRuleRecommendations(),

  /**
   * Add event listener
   */
  addEventListener: (listener: FeedbackEventListener) =>
    getFeedbackAnalyzer().addEventListener(listener),

  /**
   * Initialize the analyzer
   */
  initialize: () => getFeedbackAnalyzer().initialize(),
};

export default feedbackAnalyzer;
