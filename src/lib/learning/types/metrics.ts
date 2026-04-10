/**
 * Metrics Types for Learning System
 *
 * @module learning/types/metrics
 */

import type { AIProvider } from './index';

/**
 * Learning metrics for a day/provider/task-type combination
 */
export interface LearningMetrics {
  id: string;
  metricDate: Date;
  aiProvider: AIProvider;
  taskType: string | null;

  /** Task metrics */
  taskMetrics: {
    total: number;
    successful: number;
    failed: number;
    partial: number;
    timeout: number;
    avgDurationMs: number | null;
    totalTokens: number;
  };

  /** Error metrics */
  errorMetrics: {
    uniquePatterns: number;
    totalErrors: number;
    preventedErrors: number;
  };

  /** Rule metrics */
  ruleMetrics: {
    triggered: number;
    effective: number;
  };

  /** Quality metrics */
  qualityMetrics: {
    avgUserRating: number | null;
    feedbackCount: number;
    positiveFeedback: number;
    negativeFeedback: number;
  };

  createdAt: Date;
  updatedAt: Date;
}

/**
 * Provider quality score
 */
export interface ProviderQualityScore {
  provider: AIProvider;
  overall: number;  // 0-100

  metrics: {
    successRate: number;
    avgResponseTime: number;
    errorRate: number;
    userSatisfaction: number;
    availability: number;
  };

  trends: {
    direction: 'improving' | 'stable' | 'declining';
    change: number;  // percentage change
    period: string;
  };

  recommendations: string[];
}

/**
 * Task quality score
 */
export interface TaskQualityScore {
  overall: number;  // 0-100

  components: {
    success: number;      // Did the task succeed?
    efficiency: number;   // Time and resource usage
    accuracy: number;     // Based on feedback
    reliability: number;  // Based on retry rate
  };

  factors: {
    positive: string[];
    negative: string[];
  };
}

/**
 * Rule quality score
 */
export interface RuleQualityScore {
  ruleId: string;
  effectiveness: number;  // 0-100

  metrics: {
    triggerRate: number;
    preventionRate: number;
    falsePositiveRate: number;
  };

  recommendation: 'keep' | 'adjust' | 'disable' | 'review';
  adjustmentSuggestions: string[];
}

/**
 * System health score
 */
export interface SystemHealthScore {
  overall: number;  // 0-100

  components: {
    taskSuccess: number;
    errorPrevention: number;
    ruleEffectiveness: number;
    userSatisfaction: number;
    learningProgress: number;
  };

  alerts: Array<{
    level: 'info' | 'warning' | 'critical';
    message: string;
    component: string;
  }>;

  insights: string[];
}

/**
 * Learning insight
 */
export interface LearningInsight {
  id: string;
  type: 'pattern' | 'trend' | 'anomaly' | 'suggestion' | 'warning';
  title: string;
  description: string;
  severity: 'info' | 'warning' | 'critical';
  data: Record<string, unknown>;
  actionable: boolean;
  suggestedAction: string | null;
  createdAt: Date;
}

/**
 * Insight filter options
 */
export interface InsightFilter {
  types?: Array<'pattern' | 'trend' | 'anomaly' | 'suggestion' | 'warning'>;
  severity?: Array<'info' | 'warning' | 'critical'>;
  since?: Date;
  limit?: number;
}

/**
 * Metrics row from database
 */
export interface MetricsRow {
  id: string;
  metric_date: string;
  ai_provider: string;
  task_type: string | null;
  total_tasks: number;
  successful_tasks: number;
  failed_tasks: number;
  partial_tasks: number;
  timeout_tasks: number;
  avg_duration_ms: number | null;
  total_tokens: number;
  unique_error_patterns: number;
  total_errors: number;
  prevented_errors: number;
  rules_triggered: number;
  rules_effective: number;
  avg_user_rating: number | null;
  feedback_count: number;
  positive_feedback: number;
  negative_feedback: number;
  created_at: string;
  updated_at: string;
}
