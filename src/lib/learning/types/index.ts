/**
import { Check, User } from 'lucide-react';

 * NCO Auto-Learning System Types
 *
 * @module learning/types
 * @version 1.0.0
 */

import type { AIName } from '@/types/app';

// Re-export sub-modules
export * from './records';
export * from './patterns';
export * from './rules';
export * from './feedback';
export * from './metrics';

/**
 * AI Provider type alias for learning system
 * Maps to AIName from app types
 */
export type AIProvider = AIName;

/**
 * Error category classification
 */
export type ErrorCategory =
  | 'rate_limit'
  | 'quota_exceeded'
  | 'authentication'
  | 'network'
  | 'timeout'
  | 'validation'
  | 'model_error'
  | 'context_length'
  | 'content_filter'
  | 'service_unavailable'
  | 'unknown';

/**
 * Task execution status
 */
export type TaskExecutionStatus = 'success' | 'failure' | 'partial' | 'timeout';

/**
 * Rule type determines when and how it's applied
 */
export type RuleType =
  | 'pre_check'       // Check before execution, may block
  | 'prompt_enhance'  // Modify prompt before sending
  | 'provider_skip'   // Skip certain providers
  | 'retry_strategy'  // Custom retry behavior
  | 'fallback';       // Define fallback on failure

/**
 * Rule source - how the rule was created
 */
export type RuleSource = 'auto' | 'manual' | 'ai_suggested';

/**
 * Error pattern resolution status
 */
export type PatternResolutionStatus = 'unresolved' | 'has_rule' | 'auto_fixed' | 'wontfix';

/**
 * Feedback type classification
 */
export type FeedbackType =
  | 'rating'           // 1-5 star rating
  | 'correction'       // User corrected AI output
  | 'report_error'     // User reported an error
  | 'confirm_success'  // User confirmed success
  | 'suggest_rule'     // User suggested a rule
  | 'comment';         // General comment

/**
 * Reference type for feedback
 */
export type FeedbackReferenceType = 'task' | 'issue' | 'rule' | 'general';

/**
 * Severity levels
 */
export type Severity = 'low' | 'medium' | 'high' | 'critical';

/**
 * Date range for queries
 */
export interface DateRange {
  start: Date;
  end: Date;
}

/**
 * Learning system configuration
 */
export interface LearningConfig {
  /** Enable automatic pattern detection */
  autoPatternDetection: boolean;
  /** Enable automatic rule generation */
  autoRuleGeneration: boolean;
  /** Minimum occurrences before pattern is considered */
  patternThreshold: number;
  /** Minimum effectiveness score for rule to remain active */
  minRuleEffectiveness: number;
  /** Enable real-time processing via Redis */
  enableRealtime: boolean;
  /** Feedback processing batch size */
  feedbackBatchSize: number;
  /** Pattern analysis interval in minutes */
  analysisInterval: number;
  /** Rule evaluation interval in minutes */
  evaluationInterval: number;
  /** Days to keep historical data */
  dataRetentionDays: number;
}

/**
 * Default learning configuration
 */
export const DEFAULT_LEARNING_CONFIG: LearningConfig = {
  autoPatternDetection: true,
  autoRuleGeneration: true,
  patternThreshold: 5,
  minRuleEffectiveness: 0.5,
  enableRealtime: false,
  feedbackBatchSize: 50,
  analysisInterval: 15,
  evaluationInterval: 60,
  dataRetentionDays: 90,
};
