/**
import { Check, Replace } from 'lucide-react';

 * Prevention Rule Types for Learning System
 *
 * @module learning/types/rules
 */

import type { AIProvider, RuleType, RuleSource, ErrorCategory } from './index';

/**
 * Prevention rule definition
 */
export interface PreventionRule {
  id: string;
  name: string;
  description: string | null;

  /** Rule type determines when and how it's applied */
  type: RuleType;

  /** Conditions for rule application */
  conditions: RuleConditions;

  /** Action to take when conditions match */
  action: RuleAction;

  /** Effectiveness tracking */
  effectiveness: {
    triggerCount: number;
    successCount: number;
    score: number;  // 0-1
    lastTriggered: Date | null;
  };

  /** Metadata */
  metadata: {
    source: RuleSource;
    sourcePatternId: string | null;
    isActive: boolean;
    priority: number;
    createdAt: Date;
    updatedAt: Date;
  };
}

/**
 * Rule conditions - when to apply
 */
export interface RuleConditions {
  /** Apply to specific providers */
  providers: AIProvider[] | null;
  /** Apply to specific task types */
  taskTypes: string[] | null;
  /** Apply when these error patterns match */
  errorPatterns: string[] | null;
  /** Custom condition expression */
  expression: string | null;
  /** Time-based conditions */
  timeConditions: {
    activeHours?: { start: number; end: number };
    activeDays?: number[];  // 0-6, Sunday = 0
    cooldownMinutes?: number;
  } | null;
}

/**
 * Rule action - what to do
 */
export interface RuleAction {
  type: RuleType;
  config: RuleActionConfig;
}

/**
 * Union of all action config types
 */
export type RuleActionConfig =
  | PreCheckConfig
  | PromptEnhanceConfig
  | ProviderSkipConfig
  | RetryStrategyConfig
  | FallbackConfig;

/**
 * Pre-check action configuration
 */
export interface PreCheckConfig {
  /** Check to perform */
  checkType: 'rate_limit' | 'quota' | 'health' | 'custom';
  /** Block execution if check fails */
  blockOnFailure: boolean;
  /** Custom check function name */
  customCheck?: string;
  /** Warning message to show */
  warningMessage?: string;
}

/**
 * Prompt enhancement configuration
 */
export interface PromptEnhanceConfig {
  /** Prepend text to prompt */
  prepend?: string;
  /** Append text to prompt */
  append?: string;
  /** Replace patterns in prompt */
  replacements?: Array<{ pattern: string; replacement: string }>;
  /** Add system message */
  addSystemMessage?: string;
}

/**
 * Provider skip configuration
 */
export interface ProviderSkipConfig {
  /** Reason for skipping */
  reason: string;
  /** Duration to skip (minutes, 0 = permanent until manual) */
  durationMinutes: number;
  /** Alternative providers to use */
  alternatives?: AIProvider[];
}

/**
 * Retry strategy configuration
 */
export interface RetryStrategyConfig {
  /** Maximum retries */
  maxRetries: number;
  /** Retry delay (ms) */
  initialDelayMs: number;
  /** Delay multiplier for exponential backoff */
  backoffMultiplier: number;
  /** Maximum delay */
  maxDelayMs: number;
  /** Retry on these error types */
  retryOn: ErrorCategory[];
}

/**
 * Fallback configuration
 */
export interface FallbackConfig {
  /** Fallback provider chain */
  providerChain: AIProvider[];
  /** Fallback prompt modification */
  promptModification?: PromptEnhanceConfig;
  /** Use cached response if available */
  useCached: boolean;
  /** Return partial result */
  returnPartial: boolean;
}

/**
 * Task context for rule application
 */
export interface TaskContext {
  taskId: string;
  provider: AIProvider;
  taskType: string;
  prompt?: string;
  sessionId?: string;
  workspaceId?: string;
  metadata?: Record<string, unknown>;
}

/**
 * Pre-execution check result
 */
export interface PreCheckResult {
  allowed: boolean;
  blocked: boolean;
  blockReason: string | null;
  warnings: string[];
  appliedRules: string[];  // rule IDs
  modifiedContext: TaskContext | null;
}

/**
 * Rule application result
 */
export interface RuleApplicationResult {
  /** Rules that were applied */
  appliedRules: Array<{
    ruleId: string;
    type: RuleType;
    result: 'applied' | 'skipped' | 'blocked';
    modifications?: Record<string, unknown>;
  }>;

  /** Modified task context */
  modifiedContext: TaskContext | null;

  /** Should block execution */
  blocked: boolean;
  blockReason: string | null;

  /** Warnings */
  warnings: string[];
}

/**
 * Rule generation result
 */
export interface RuleGenerationResult {
  generatedRules: PreventionRule[];
  skippedPatterns: Array<{
    patternId: string;
    reason: string;
  }>;
  duration: number;
  timestamp: Date;
}

/**
 * Rule effectiveness report
 */
export interface EffectivenessReport {
  ruleId: string;
  ruleName: string;
  triggerCount: number;
  successCount: number;
  effectivenessScore: number;
  falsePositiveRate: number;
  recommendation: 'keep' | 'adjust' | 'disable' | 'review';
  suggestions: string[];
  lastEvaluated: Date;
}

/**
 * Prevention rule row from database
 */
export interface PreventionRuleRow {
  id: string;
  name: string;
  description: string | null;
  rule_type: string;
  condition_providers: string | null;      // JSON
  condition_task_types: string | null;     // JSON
  condition_error_patterns: string | null; // JSON
  condition_expression: string | null;
  action_type: string;
  action_config: string;  // JSON
  trigger_count: number;
  success_count: number;
  effectiveness_score: number;
  last_triggered_at: string | null;
  source: string;
  source_pattern_id: string | null;
  is_active: number;  // SQLite boolean
  priority: number;
  created_at: string;
  updated_at: string;
}
