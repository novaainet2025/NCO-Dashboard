/**
import { Check, Filter, Save } from 'lucide-react';

 * NCO Learning System - Rule Engine
 *
 * Phase 3: Generates and applies prevention rules based on detected patterns.
 * - Auto-generates rules from patterns
 * - Applies rules to incoming tasks
 * - Tracks rule effectiveness
 * - Updates/deactivates rules based on performance
 *
 * @module learning/rule-engine
 * @version 1.0.0
 */

import type {
  AIProvider,
  RuleType,
  ErrorCategory,
  DetectedPatternResult,
  PreventionRule,
  RuleConditions,
  RuleAction,
  RuleActionConfig,
  PreCheckConfig,
  PromptEnhanceConfig,
  ProviderSkipConfig,
  RetryStrategyConfig,
  FallbackConfig,
  TaskContext,
  PreCheckResult,
  RuleApplicationResult,
  RuleGenerationResult,
  EffectivenessReport,
} from './types';
import { generateId } from './utils/fingerprint';

import { aiLogger } from '../logger';
// ============================================================================
// Constants
// ============================================================================

/**
 * Pattern type to rule type mapping
 */
const PATTERN_TO_RULE_MAP: Record<string, RuleType[]> = {
  rate_limit: ['retry_strategy', 'fallback'],
  quota_exceeded: ['retry_strategy', 'provider_skip', 'fallback'],
  timeout: ['retry_strategy', 'provider_skip'],
  authentication: ['pre_check', 'provider_skip'],
  context_length: ['pre_check', 'prompt_enhance'],
  service_unavailable: ['retry_strategy', 'fallback'],
  network: ['retry_strategy', 'fallback'],
  model_error: ['provider_skip', 'fallback'],
  validation: ['pre_check', 'prompt_enhance'],
  content_filter: ['pre_check', 'prompt_enhance'],
  unknown: ['retry_strategy'],
};

/**
 * Default action configs based on rule type
 */
const DEFAULT_ACTION_CONFIGS: Record<RuleType, Partial<RuleActionConfig>> = {
  pre_check: {
    checkType: 'rate_limit',
    blockOnFailure: false,
  } as PreCheckConfig,
  prompt_enhance: {
    append: '\n\nNote: Previous attempt failed. Please be more concise.',
  } as PromptEnhanceConfig,
  provider_skip: {
    durationMinutes: 5,
    reason: 'Recent errors detected',
  } as ProviderSkipConfig,
  retry_strategy: {
    maxRetries: 3,
    initialDelayMs: 1000,
    backoffMultiplier: 2,
    maxDelayMs: 30000,
    retryOn: ['rate_limit', 'timeout', 'service_unavailable'] as ErrorCategory[],
  } as RetryStrategyConfig,
  fallback: {
    providerChain: ['claude-code', 'gemini', 'ollama'] as AIProvider[],
    useCached: false,
    returnPartial: false,
  } as FallbackConfig,
};

/**
 * Rule priority by type
 */
const RULE_PRIORITY: Record<RuleType, number> = {
  pre_check: 100,
  provider_skip: 80,
  retry_strategy: 60,
  fallback: 40,
  prompt_enhance: 20,
};

/**
 * Storage file path for rules
 */
const RULES_STORAGE_PATH = '.nco-workspace/learning-rules.json';

/**
 * API endpoint for learning data
 */
const LEARNING_API_BASE = '/api/learning';

// ============================================================================
// Types
// ============================================================================

/**
 * Rule event types for event emission
 */
export type RuleEventType = 'rule:created' | 'rule:applied' | 'rule:updated' | 'rule:deactivated';

/**
 * Rule event payload
 */
export interface RuleEvent {
  type: RuleEventType;
  ruleId: string;
  timestamp: Date;
  data?: unknown;
}

/**
 * Rule event listener type
 */
export type RuleEventListener = (event: RuleEvent) => void;

/**
 * Rule generation options
 */
export interface GenerationOptions {
  /** Minimum confidence to generate a rule */
  minConfidence?: number;
  /** Maximum rules to generate per pattern */
  maxRulesPerPattern?: number;
  /** Rule types to generate */
  ruleTypes?: RuleType[];
}

/**
 * Rule filter for queries
 */
export interface RuleFilter {
  /** Filter by provider */
  providers?: AIProvider[];
  /** Filter by rule type */
  types?: RuleType[];
  /** Filter by active status */
  isActive?: boolean;
  /** Minimum effectiveness score */
  minEffectiveness?: number;
}

/**
 * Storage format for rules
 */
interface RulesStorage {
  rules: PreventionRule[];
  lastUpdated: string;
}

// ============================================================================
// RuleEngine Class
// ============================================================================

/**
 * RuleEngine class
 *
 * Generates, applies, and manages prevention rules for the learning system.
 */
export class RuleEngine {
  private listeners: Set<RuleEventListener> = new Set();
  private cachedRules: PreventionRule[] | null = null;
  private cacheTimestamp: number = 0;
  private readonly cacheValidityMs = 30000; // 30 seconds cache validity

  constructor() {
    // Initialize with empty state
  }

  // ==========================================================================
  // Event Management
  // ==========================================================================

  /**
   * Add event listener for rule events
   */
  addEventListener(listener: RuleEventListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /**
   * Emit rule event to all listeners
   */
  private emitEvent(type: RuleEventType, ruleId: string, data?: unknown): void {
    const event: RuleEvent = {
      type,
      ruleId,
      timestamp: new Date(),
      data,
    };

    this.listeners.forEach((listener) => {
      try {
        listener(event);
      } catch {
        // Ignore listener errors
      }
    });
  }

  // ==========================================================================
  // Rule Generation
  // ==========================================================================

  /**
   * Generate rules from detected patterns
   */
  async generateRulesFromPatterns(
    patterns: DetectedPatternResult[],
    options?: GenerationOptions
  ): Promise<RuleGenerationResult> {
    const startTime = Date.now();
    const opts = {
      minConfidence: 0.5,
      maxRulesPerPattern: 2,
      ruleTypes: undefined as RuleType[] | undefined,
      ...options,
    };

    const generatedRules: PreventionRule[] = [];
    const skippedPatterns: Array<{ patternId: string; reason: string }> = [];

    for (const pattern of patterns) {
      // Check confidence threshold
      if (pattern.confidence < opts.minConfidence) {
        skippedPatterns.push({
          patternId: pattern.id,
          reason: `Confidence ${pattern.confidence.toFixed(2)} below threshold ${opts.minConfidence}`,
        });
        continue;
      }

      // Generate rules for this pattern
      const patternRules = this.generateRulesForPattern(pattern, opts);

      if (patternRules.length === 0) {
        skippedPatterns.push({
          patternId: pattern.id,
          reason: 'No applicable rule types for this pattern',
        });
        continue;
      }

      // Limit rules per pattern
      const limitedRules = patternRules.slice(0, opts.maxRulesPerPattern);
      generatedRules.push(...limitedRules);
    }

    // Save generated rules
    for (const rule of generatedRules) {
      await this.saveRule(rule);
    }

    return {
      generatedRules,
      skippedPatterns,
      duration: Date.now() - startTime,
      timestamp: new Date(),
    };
  }

  /**
   * Generate rules for a single pattern
   */
  private generateRulesForPattern(
    pattern: DetectedPatternResult,
    options: { ruleTypes?: RuleType[] }
  ): PreventionRule[] {
    const rules: PreventionRule[] = [];
    const ruleTypes = this.getRuleTypesForPattern(pattern);

    // Filter by requested types if specified
    const allowedTypes = options.ruleTypes
      ? ruleTypes.filter((t) => options.ruleTypes!.includes(t))
      : ruleTypes;

    for (const ruleType of allowedTypes) {
      const rule = this.createRule(pattern, ruleType);
      if (rule) {
        rules.push(rule);
      }
    }

    return rules;
  }

  /**
   * Generate a single rule from a pattern
   */
  generateRuleFromPattern(pattern: DetectedPatternResult): PreventionRule | null {
    const ruleTypes = this.getRuleTypesForPattern(pattern);
    if (ruleTypes.length === 0) {
      return null;
    }

    // Use the first (highest priority) rule type
    return this.createRule(pattern, ruleTypes[0]);
  }

  /**
   * Get applicable rule types for a pattern
   */
  private getRuleTypesForPattern(pattern: DetectedPatternResult): RuleType[] {
    const category = pattern.errorCategory;
    const ruleTypes = PATTERN_TO_RULE_MAP[category] || PATTERN_TO_RULE_MAP['unknown'];

    // Sort by priority (highest first)
    return [...ruleTypes].sort((a, b) => RULE_PRIORITY[b] - RULE_PRIORITY[a]);
  }

  /**
   * Create a rule for a pattern and type
   */
  private createRule(pattern: DetectedPatternResult, ruleType: RuleType): PreventionRule {
    const ruleId = generateId('rule');
    const now = new Date();

    // Build conditions based on pattern
    const conditions = this.buildConditions(pattern);

    // Build action based on rule type and pattern
    const action = this.buildAction(pattern, ruleType);

    return {
      id: ruleId,
      name: this.generateRuleName(pattern, ruleType),
      description: this.generateRuleDescription(pattern, ruleType),
      type: ruleType,
      conditions,
      action,
      effectiveness: {
        triggerCount: 0,
        successCount: 0,
        score: 0.5, // Initial neutral score
        lastTriggered: null,
      },
      metadata: {
        source: 'auto',
        sourcePatternId: pattern.id,
        isActive: true,
        priority: RULE_PRIORITY[ruleType],
        createdAt: now,
        updatedAt: now,
      },
    };
  }

  /**
   * Build conditions from pattern
   */
  private buildConditions(pattern: DetectedPatternResult): RuleConditions {
    const conditions: RuleConditions = {
      providers: pattern.provider ? [pattern.provider] : null,
      taskTypes: null,
      errorPatterns: [pattern.fingerprint],
      expression: null,
      timeConditions: null,
    };

    // Add time-based conditions for rate limit patterns
    if (pattern.errorCategory === 'rate_limit' || pattern.errorCategory === 'quota_exceeded') {
      conditions.timeConditions = {
        cooldownMinutes: 5,
      };
    }

    return conditions;
  }

  /**
   * Build action from pattern and rule type
   */
  private buildAction(pattern: DetectedPatternResult, ruleType: RuleType): RuleAction {
    const defaultConfig = DEFAULT_ACTION_CONFIGS[ruleType];
    let config: RuleActionConfig;

    switch (ruleType) {
      case 'pre_check':
        config = {
          ...defaultConfig,
          checkType: this.getCheckTypeForCategory(pattern.errorCategory),
          blockOnFailure: pattern.errorCategory === 'authentication',
          warningMessage: `Pattern detected: ${pattern.errorCategory}`,
        } as PreCheckConfig;
        break;

      case 'prompt_enhance':
        config = {
          ...defaultConfig,
          append: this.getPromptEnhancement(pattern.errorCategory),
        } as PromptEnhanceConfig;
        break;

      case 'provider_skip':
        config = {
          ...defaultConfig,
          reason: `Error pattern: ${pattern.errorCategory} (${pattern.frequency} occurrences)`,
          durationMinutes: this.getSkipDuration(pattern.errorCategory),
          alternatives: pattern.provider
            ? this.getAlternativeProviders(pattern.provider)
            : undefined,
        } as ProviderSkipConfig;
        break;

      case 'retry_strategy':
        config = {
          ...defaultConfig,
          retryOn: this.getRetryCategories(pattern.errorCategory),
          maxRetries: this.getMaxRetries(pattern.errorCategory),
        } as RetryStrategyConfig;
        break;

      case 'fallback':
        config = {
          ...defaultConfig,
          providerChain: pattern.provider
            ? this.getAlternativeProviders(pattern.provider)
            : (defaultConfig as FallbackConfig).providerChain,
        } as FallbackConfig;
        break;

      default:
        config = defaultConfig as RuleActionConfig;
    }

    return {
      type: ruleType,
      config,
    };
  }

  /**
   * Get check type for error category
   */
  private getCheckTypeForCategory(
    category: ErrorCategory
  ): 'rate_limit' | 'quota' | 'health' | 'custom' {
    switch (category) {
      case 'rate_limit':
        return 'rate_limit';
      case 'quota_exceeded':
        return 'quota';
      case 'service_unavailable':
      case 'network':
        return 'health';
      default:
        return 'custom';
    }
  }

  /**
   * Get prompt enhancement for error category
   */
  private getPromptEnhancement(category: ErrorCategory): string {
    switch (category) {
      case 'context_length':
        return '\n\nNote: Please provide a more concise response.';
      case 'validation':
        return '\n\nNote: Please ensure the response follows the expected format.';
      case 'content_filter':
        return '\n\nNote: Please ensure the response complies with content policies.';
      default:
        return '\n\nNote: Previous attempt encountered issues. Please try again.';
    }
  }

  /**
   * Get skip duration for error category
   */
  private getSkipDuration(category: ErrorCategory): number {
    switch (category) {
      case 'quota_exceeded':
        return 60; // 1 hour
      case 'rate_limit':
        return 10; // 10 minutes
      case 'authentication':
        return 0; // Permanent until fixed
      case 'service_unavailable':
        return 30; // 30 minutes
      default:
        return 5; // 5 minutes
    }
  }

  /**
   * Get alternative providers
   */
  private getAlternativeProviders(excludeProvider: AIProvider): AIProvider[] {
    const allProviders: AIProvider[] = ['claude-code', 'gemini', 'gemini-api', 'codex', 'ollama', 'copilot', 'cursor-agent', 'aider', 'opencode'];
    return allProviders.filter((p) => p !== excludeProvider);
  }

  /**
   * Get retry categories
   */
  private getRetryCategories(category: ErrorCategory): ErrorCategory[] {
    const retryable: ErrorCategory[] = ['rate_limit', 'timeout', 'service_unavailable', 'network'];
    return retryable.includes(category) ? [category] : retryable;
  }

  /**
   * Get max retries for error category
   */
  private getMaxRetries(category: ErrorCategory): number {
    switch (category) {
      case 'rate_limit':
        return 5;
      case 'timeout':
        return 3;
      case 'network':
        return 3;
      case 'service_unavailable':
        return 2;
      default:
        return 3;
    }
  }

  /**
   * Generate rule name
   */
  private generateRuleName(pattern: DetectedPatternResult, ruleType: RuleType): string {
    const provider = pattern.provider ? ` for ${pattern.provider}` : '';
    return `${this.formatRuleType(ruleType)} on ${pattern.errorCategory}${provider}`;
  }

  /**
   * Generate rule description
   */
  private generateRuleDescription(
    pattern: DetectedPatternResult,
    ruleType: RuleType
  ): string | null {
    return `Auto-generated ${this.formatRuleType(ruleType).toLowerCase()} rule for ${pattern.errorCategory} pattern (${pattern.frequency} occurrences, ${(pattern.confidence * 100).toFixed(0)}% confidence)`;
  }

  /**
   * Format rule type for display
   */
  private formatRuleType(ruleType: RuleType): string {
    switch (ruleType) {
      case 'pre_check':
        return 'Pre-Check';
      case 'prompt_enhance':
        return 'Prompt Enhancement';
      case 'provider_skip':
        return 'Provider Skip';
      case 'retry_strategy':
        return 'Retry Strategy';
      case 'fallback':
        return 'Fallback';
      default:
        return ruleType;
    }
  }

  // ==========================================================================
  // Rule Application
  // ==========================================================================

  /**
   * Apply all active rules to a task context
   */
  async applyRules(context: TaskContext): Promise<RuleApplicationResult> {
    const rules = await this.getActiveRules({
      providers: [context.provider],
    });

    const result: RuleApplicationResult = {
      appliedRules: [],
      modifiedContext: { ...context },
      blocked: false,
      blockReason: null,
      warnings: [],
    };

    // Sort rules by priority (highest first)
    rules.sort((a, b) => b.metadata.priority - a.metadata.priority);

    for (const rule of rules) {
      // Check if rule conditions match
      if (!this.matchesConditions(rule, context)) {
        continue;
      }

      // Apply the rule
      const applicationResult = this.applyRule(rule, result.modifiedContext!);

      result.appliedRules.push({
        ruleId: rule.id,
        type: rule.type,
        result: applicationResult.blocked ? 'blocked' : 'applied',
        modifications: applicationResult.modifications,
      });

      // Update context if modified
      if (applicationResult.modifiedContext) {
        result.modifiedContext = applicationResult.modifiedContext;
      }

      // Add warnings
      if (applicationResult.warning) {
        result.warnings.push(applicationResult.warning);
      }

      // Block if required
      if (applicationResult.blocked) {
        result.blocked = true;
        result.blockReason = applicationResult.blockReason ?? null;
        break;
      }

      // Emit event
      this.emitEvent('rule:applied', rule.id, { context, result: applicationResult });
    }

    return result;
  }

  /**
   * Apply a single rule
   */
  private applyRule(
    rule: PreventionRule,
    context: TaskContext
  ): {
    blocked: boolean;
    blockReason?: string;
    modifiedContext?: TaskContext;
    modifications?: Record<string, unknown>;
    warning?: string;
  } {
    switch (rule.type) {
      case 'pre_check':
        return this.applyPreCheck(rule, context);

      case 'prompt_enhance':
        return this.applyPromptEnhance(rule, context);

      case 'provider_skip':
        return this.applyProviderSkip(rule, context);

      case 'retry_strategy':
        return this.applyRetryStrategy(rule, context);

      case 'fallback':
        return this.applyFallback(rule, context);

      default:
        return { blocked: false };
    }
  }

  /**
   * Apply pre-check rule
   */
  private applyPreCheck(
    rule: PreventionRule,
    context: TaskContext
  ): {
    blocked: boolean;
    blockReason?: string;
    warning?: string;
  } {
    const config = rule.action.config as PreCheckConfig;

    // In a real implementation, this would perform actual checks
    // For now, we add a warning if there's a check message
    if (config.warningMessage) {
      if (config.blockOnFailure) {
        return {
          blocked: true,
          blockReason: config.warningMessage,
        };
      }
      return {
        blocked: false,
        warning: config.warningMessage,
      };
    }

    return { blocked: false };
  }

  /**
   * Apply prompt enhancement rule
   */
  private applyPromptEnhance(
    rule: PreventionRule,
    context: TaskContext
  ): {
    blocked: boolean;
    modifiedContext?: TaskContext;
    modifications?: Record<string, unknown>;
  } {
    const config = rule.action.config as PromptEnhanceConfig;
    const modifications: Record<string, unknown> = {};
    let modifiedPrompt = context.prompt ?? '';

    if (config.prepend) {
      modifiedPrompt = config.prepend + modifiedPrompt;
      modifications.prepended = config.prepend;
    }

    if (config.append) {
      modifiedPrompt = modifiedPrompt + config.append;
      modifications.appended = config.append;
    }

    if (config.replacements) {
      for (const { pattern, replacement } of config.replacements) {
        const regex = new RegExp(pattern, 'g');
        modifiedPrompt = modifiedPrompt.replace(regex, replacement);
      }
      modifications.replacements = config.replacements.length;
    }

    return {
      blocked: false,
      modifiedContext: { ...context, prompt: modifiedPrompt },
      modifications,
    };
  }

  /**
   * Apply provider skip rule
   */
  private applyProviderSkip(
    rule: PreventionRule,
    context: TaskContext
  ): {
    blocked: boolean;
    blockReason?: string;
    modifiedContext?: TaskContext;
    modifications?: Record<string, unknown>;
    warning?: string;
  } {
    const config = rule.action.config as ProviderSkipConfig;

    // Check if we should still skip (based on duration)
    if (config.durationMinutes > 0 && rule.effectiveness.lastTriggered) {
      const skipUntil = new Date(
        rule.effectiveness.lastTriggered.getTime() + config.durationMinutes * 60 * 1000
      );
      if (new Date() > skipUntil) {
        // Skip period has elapsed
        return { blocked: false };
      }
    }

    // If there are alternatives, modify context to use alternative
    if (config.alternatives && config.alternatives.length > 0) {
      const alternative = config.alternatives[0];
      return {
        blocked: false,
        modifiedContext: { ...context, provider: alternative },
        modifications: {
          originalProvider: context.provider,
          newProvider: alternative,
          reason: config.reason,
        },
        warning: `Provider ${context.provider} skipped: ${config.reason}. Using ${alternative} instead.`,
      };
    }

    // No alternatives, block the request
    return {
      blocked: true,
      blockReason: `Provider ${context.provider} is temporarily unavailable: ${config.reason}`,
    };
  }

  /**
   * Apply retry strategy rule
   */
  private applyRetryStrategy(
    rule: PreventionRule,
    context: TaskContext
  ): {
    blocked: boolean;
    modifications?: Record<string, unknown>;
  } {
    const config = rule.action.config as RetryStrategyConfig;

    // Attach retry configuration to metadata
    return {
      blocked: false,
      modifications: {
        retryConfig: {
          maxRetries: config.maxRetries,
          initialDelayMs: config.initialDelayMs,
          backoffMultiplier: config.backoffMultiplier,
          maxDelayMs: config.maxDelayMs,
          retryOn: config.retryOn,
        },
      },
    };
  }

  /**
   * Apply fallback rule
   */
  private applyFallback(
    rule: PreventionRule,
    context: TaskContext
  ): {
    blocked: boolean;
    modifications?: Record<string, unknown>;
  } {
    const config = rule.action.config as FallbackConfig;

    // Attach fallback configuration to metadata
    return {
      blocked: false,
      modifications: {
        fallbackConfig: {
          providerChain: config.providerChain.filter((p) => p !== context.provider),
          useCached: config.useCached,
          returnPartial: config.returnPartial,
        },
      },
    };
  }

  /**
   * Run pre-execution checks
   */
  async runPreChecks(context: TaskContext): Promise<PreCheckResult> {
    const rules = await this.getActiveRules({
      types: ['pre_check'],
      providers: [context.provider],
    });

    const result: PreCheckResult = {
      allowed: true,
      blocked: false,
      blockReason: null,
      warnings: [],
      appliedRules: [],
      modifiedContext: null,
    };

    for (const rule of rules) {
      if (!this.matchesConditions(rule, context)) {
        continue;
      }

      const checkResult = this.applyPreCheck(rule, context);
      result.appliedRules.push(rule.id);

      if (checkResult.warning) {
        result.warnings.push(checkResult.warning);
      }

      if (checkResult.blocked) {
        result.allowed = false;
        result.blocked = true;
        result.blockReason = checkResult.blockReason ?? null;
        break;
      }
    }

    return result;
  }

  // ==========================================================================
  // Rule Condition Matching
  // ==========================================================================

  /**
   * Check if a rule's conditions match a task context
   */
  matchesConditions(rule: PreventionRule, context: TaskContext): boolean {
    const conditions = rule.conditions;

    // Check provider condition
    if (conditions.providers && conditions.providers.length > 0) {
      if (!conditions.providers.includes(context.provider)) {
        return false;
      }
    }

    // Check task type condition
    if (conditions.taskTypes && conditions.taskTypes.length > 0) {
      if (!conditions.taskTypes.includes(context.taskType)) {
        return false;
      }
    }

    // Check time conditions
    if (conditions.timeConditions) {
      if (!this.matchesTimeConditions(conditions.timeConditions)) {
        return false;
      }
    }

    return true;
  }

  /**
   * Check time-based conditions
   */
  matchesTimeConditions(
    conditions: NonNullable<RuleConditions['timeConditions']>
  ): boolean {
    const now = new Date();

    // Check active hours
    if (conditions.activeHours) {
      const currentHour = now.getHours();
      const { start, end } = conditions.activeHours;

      if (start <= end) {
        if (currentHour < start || currentHour >= end) {
          return false;
        }
      } else {
        // Wraps around midnight
        if (currentHour < start && currentHour >= end) {
          return false;
        }
      }
    }

    // Check active days
    if (conditions.activeDays && conditions.activeDays.length > 0) {
      const currentDay = now.getDay();
      if (!conditions.activeDays.includes(currentDay)) {
        return false;
      }
    }

    return true;
  }

  // ==========================================================================
  // Rule Management
  // ==========================================================================

  /**
   * Save a new rule to storage
   */
  async saveRule(rule: PreventionRule): Promise<void> {
    try {
      // Try API first
      const response = await fetch(`${LEARNING_API_BASE}/rules`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(this.serializeRule(rule)),
      });

      if (response.ok) {
        this.invalidateCache();
        this.emitEvent('rule:created', rule.id, { rule });
        return;
      }
    } catch {
      // API not available, use local storage
    }

    // Fallback to local storage
    await this.saveRuleToLocalStorage(rule);
    this.invalidateCache();
    this.emitEvent('rule:created', rule.id, { rule });
  }

  /**
   * Save rule to local storage
   */
  private async saveRuleToLocalStorage(rule: PreventionRule): Promise<void> {
    try {
      const response = await fetch(`/api/file-tree/read?path=${encodeURIComponent(RULES_STORAGE_PATH)}`);
      let storage: RulesStorage = { rules: [], lastUpdated: new Date().toISOString() };

      if (response.ok) {
        const data = await response.json();
        if (data.content) {
          storage = JSON.parse(data.content);
        }
      }

      // Check for existing rule
      const existingIndex = storage.rules.findIndex((r) => r.id === rule.id);
      if (existingIndex >= 0) {
        storage.rules[existingIndex] = rule;
      } else {
        storage.rules.push(rule);
      }

      storage.lastUpdated = new Date().toISOString();

      // Save back
      await fetch('/api/file-tree/write', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          path: RULES_STORAGE_PATH,
          content: JSON.stringify(storage, null, 2),
        }),
      });
    } catch (error) {
      aiLogger.error('[RuleEngine] Failed to save rule to local storage:', error);
      throw error;
    }
  }

  /**
   * Get all active rules
   */
  async getActiveRules(filter?: RuleFilter): Promise<PreventionRule[]> {
    let rules = await this.getAllRules();

    // Apply filters
    if (filter) {
      rules = rules.filter((rule) => {
        // Filter by active status
        if (filter.isActive !== undefined && rule.metadata.isActive !== filter.isActive) {
          return false;
        }

        // Filter by provider
        if (filter.providers && filter.providers.length > 0) {
          if (rule.conditions.providers && rule.conditions.providers.length > 0) {
            const hasMatchingProvider = rule.conditions.providers.some((p) =>
              filter.providers!.includes(p)
            );
            if (!hasMatchingProvider) {
              return false;
            }
          }
        }

        // Filter by type
        if (filter.types && filter.types.length > 0) {
          if (!filter.types.includes(rule.type)) {
            return false;
          }
        }

        // Filter by effectiveness
        if (
          filter.minEffectiveness !== undefined &&
          rule.effectiveness.score < filter.minEffectiveness
        ) {
          return false;
        }

        return true;
      });
    } else {
      // Default: only active rules
      rules = rules.filter((r) => r.metadata.isActive);
    }

    return rules;
  }

  /**
   * Get all rules from storage
   */
  private async getAllRules(): Promise<PreventionRule[]> {
    // Check cache
    if (this.cachedRules && Date.now() - this.cacheTimestamp < this.cacheValidityMs) {
      return this.cachedRules;
    }

    let rules: PreventionRule[] = [];

    try {
      // Try API first
      const response = await fetch(`${LEARNING_API_BASE}/rules`);
      if (response.ok) {
        const data = await response.json();
        rules = (data.rules ?? []).map((r: Record<string, unknown>) => this.deserializeRule(r));
      }
    } catch {
      // API not available, try local storage
    }

    if (rules.length === 0) {
      // Try local storage
      try {
        const response = await fetch(
          `/api/file-tree/read?path=${encodeURIComponent(RULES_STORAGE_PATH)}`
        );
        if (response.ok) {
          const data = await response.json();
          if (data.content) {
            const storage: RulesStorage = JSON.parse(data.content);
            rules = storage.rules.map((r) => this.deserializeRule(r as unknown as Record<string, unknown>));
          }
        }
      } catch {
        // No rules available
      }
    }

    // Update cache
    this.cachedRules = rules;
    this.cacheTimestamp = Date.now();

    return rules;
  }

  /**
   * Invalidate the rules cache
   */
  private invalidateCache(): void {
    this.cachedRules = null;
    this.cacheTimestamp = 0;
  }

  /**
   * Serialize rule for storage
   */
  private serializeRule(rule: PreventionRule): Record<string, unknown> {
    return {
      id: rule.id,
      name: rule.name,
      description: rule.description,
      rule_type: rule.type,
      condition_providers: rule.conditions.providers
        ? JSON.stringify(rule.conditions.providers)
        : null,
      condition_task_types: rule.conditions.taskTypes
        ? JSON.stringify(rule.conditions.taskTypes)
        : null,
      condition_error_patterns: rule.conditions.errorPatterns
        ? JSON.stringify(rule.conditions.errorPatterns)
        : null,
      condition_expression: rule.conditions.expression,
      condition_time: rule.conditions.timeConditions
        ? JSON.stringify(rule.conditions.timeConditions)
        : null,
      action_type: rule.action.type,
      action_config: JSON.stringify(rule.action.config),
      trigger_count: rule.effectiveness.triggerCount,
      success_count: rule.effectiveness.successCount,
      effectiveness_score: rule.effectiveness.score,
      last_triggered_at: rule.effectiveness.lastTriggered?.toISOString() ?? null,
      source: rule.metadata.source,
      source_pattern_id: rule.metadata.sourcePatternId,
      is_active: rule.metadata.isActive ? 1 : 0,
      priority: rule.metadata.priority,
      created_at: rule.metadata.createdAt.toISOString(),
      updated_at: rule.metadata.updatedAt.toISOString(),
    };
  }

  /**
   * Deserialize rule from storage
   */
  private deserializeRule(data: Record<string, unknown>): PreventionRule {
    // Handle both serialized and raw formats
    const ruleType = (data.rule_type ?? data.type) as RuleType;
    const actionType = (data.action_type ?? (data.action as { type: string })?.type) as RuleType;
    const actionConfig = data.action_config
      ? (typeof data.action_config === 'string'
          ? JSON.parse(data.action_config)
          : data.action_config)
      : (data.action as { config: unknown })?.config;

    return {
      id: data.id as string,
      name: data.name as string,
      description: (data.description as string) ?? null,
      type: ruleType,
      conditions: {
        providers: this.parseJsonField(data.condition_providers ?? (data.conditions as { providers?: unknown })?.providers),
        taskTypes: this.parseJsonField(data.condition_task_types ?? (data.conditions as { taskTypes?: unknown })?.taskTypes),
        errorPatterns: this.parseJsonField(data.condition_error_patterns ?? (data.conditions as { errorPatterns?: unknown })?.errorPatterns),
        expression: (data.condition_expression ?? (data.conditions as { expression?: unknown })?.expression) as string | null,
        timeConditions: this.parseJsonField(data.condition_time ?? (data.conditions as { timeConditions?: unknown })?.timeConditions),
      },
      action: {
        type: actionType,
        config: actionConfig as RuleActionConfig,
      },
      effectiveness: {
        triggerCount: (data.trigger_count ?? (data.effectiveness as { triggerCount?: number })?.triggerCount ?? 0) as number,
        successCount: (data.success_count ?? (data.effectiveness as { successCount?: number })?.successCount ?? 0) as number,
        score: (data.effectiveness_score ?? (data.effectiveness as { score?: number })?.score ?? 0.5) as number,
        lastTriggered: data.last_triggered_at
          ? new Date(data.last_triggered_at as string)
          : (data.effectiveness as { lastTriggered?: Date | null })?.lastTriggered ?? null,
      },
      metadata: {
        source: (data.source ?? (data.metadata as { source?: unknown })?.source ?? 'auto') as 'auto' | 'manual' | 'ai_suggested',
        sourcePatternId: (data.source_pattern_id ?? (data.metadata as { sourcePatternId?: unknown })?.sourcePatternId ?? null) as string | null,
        isActive: data.is_active !== undefined
          ? Boolean(data.is_active)
          : (data.metadata as { isActive?: boolean })?.isActive ?? true,
        priority: (data.priority ?? (data.metadata as { priority?: number })?.priority ?? 50) as number,
        createdAt: new Date((data.created_at ?? (data.metadata as { createdAt?: unknown })?.createdAt) as string),
        updatedAt: new Date((data.updated_at ?? (data.metadata as { updatedAt?: unknown })?.updatedAt) as string),
      },
    };
  }

  /**
   * Parse JSON field (handles both string and parsed values)
   */
  private parseJsonField<T>(value: unknown): T | null {
    if (value === null || value === undefined) {
      return null;
    }
    if (typeof value === 'string') {
      try {
        return JSON.parse(value) as T;
      } catch {
        return null;
      }
    }
    return value as T;
  }

  // ==========================================================================
  // Rule Effectiveness
  // ==========================================================================

  /**
   * Update rule effectiveness after task completion
   */
  async updateRuleEffectiveness(ruleId: string, success: boolean): Promise<void> {
    const rules = await this.getAllRules();
    const rule = rules.find((r) => r.id === ruleId);

    if (!rule) {
      aiLogger.warn(`[RuleEngine] Rule not found: ${ruleId}`);
      return;
    }

    // Update effectiveness
    rule.effectiveness.triggerCount++;
    if (success) {
      rule.effectiveness.successCount++;
    }
    rule.effectiveness.lastTriggered = new Date();

    // Calculate new score
    if (rule.effectiveness.triggerCount > 0) {
      rule.effectiveness.score =
        rule.effectiveness.successCount / rule.effectiveness.triggerCount;
    }

    rule.metadata.updatedAt = new Date();

    // Save updated rule
    await this.saveRule(rule);
    this.emitEvent('rule:updated', ruleId, { success, effectiveness: rule.effectiveness });
  }

  /**
   * Deactivate rules with low effectiveness
   */
  async deactivateLowEffectivenessRules(threshold: number = 0.3): Promise<string[]> {
    const rules = await this.getAllRules();
    const deactivated: string[] = [];

    for (const rule of rules) {
      if (!rule.metadata.isActive) {
        continue;
      }

      // Need minimum trigger count for evaluation
      if (rule.effectiveness.triggerCount < 5) {
        continue;
      }

      if (rule.effectiveness.score < threshold) {
        rule.metadata.isActive = false;
        rule.metadata.updatedAt = new Date();
        await this.saveRule(rule);
        deactivated.push(rule.id);
        this.emitEvent('rule:deactivated', rule.id, {
          reason: 'low_effectiveness',
          score: rule.effectiveness.score,
        });
      }
    }

    return deactivated;
  }

  /**
   * Get effectiveness report for all rules
   */
  async getEffectivenessReports(): Promise<EffectivenessReport[]> {
    const rules = await this.getAllRules();
    const reports: EffectivenessReport[] = [];

    for (const rule of rules) {
      const { triggerCount, successCount, score } = rule.effectiveness;
      const falsePositiveRate = triggerCount > 0 ? (triggerCount - successCount) / triggerCount : 0;

      // Determine recommendation
      let recommendation: 'keep' | 'adjust' | 'disable' | 'review';
      const suggestions: string[] = [];

      if (triggerCount < 5) {
        recommendation = 'review';
        suggestions.push('Insufficient data to evaluate effectiveness');
      } else if (score >= 0.8) {
        recommendation = 'keep';
        suggestions.push('Rule is performing well');
      } else if (score >= 0.5) {
        recommendation = 'adjust';
        suggestions.push('Consider refining rule conditions');
        if (falsePositiveRate > 0.3) {
          suggestions.push('High false positive rate - narrow conditions');
        }
      } else if (score >= 0.3) {
        recommendation = 'adjust';
        suggestions.push('Rule needs significant adjustment');
        suggestions.push('Consider different action type or conditions');
      } else {
        recommendation = 'disable';
        suggestions.push('Rule is not effective');
        suggestions.push('Consider disabling or replacing');
      }

      reports.push({
        ruleId: rule.id,
        ruleName: rule.name,
        triggerCount,
        successCount,
        effectivenessScore: score,
        falsePositiveRate,
        recommendation,
        suggestions,
        lastEvaluated: new Date(),
      });
    }

    return reports;
  }
}

// ============================================================================
// Singleton and Convenience Functions
// ============================================================================

let engineInstance: RuleEngine | null = null;

/**
 * Get the RuleEngine singleton instance
 */
export function getRuleEngine(): RuleEngine {
  if (!engineInstance) {
    engineInstance = new RuleEngine();
  }
  return engineInstance;
}

/**
 * Rule engine convenience object
 */
export const ruleEngine = {
  /**
   * Generate rules from patterns
   */
  generate: (patterns: DetectedPatternResult[], options?: GenerationOptions) =>
    getRuleEngine().generateRulesFromPatterns(patterns, options),

  /**
   * Generate a single rule from a pattern
   */
  generateFromPattern: (pattern: DetectedPatternResult) =>
    getRuleEngine().generateRuleFromPattern(pattern),

  /**
   * Apply rules to a task context
   */
  apply: (context: TaskContext) => getRuleEngine().applyRules(context),

  /**
   * Run pre-execution checks
   */
  preCheck: (context: TaskContext) => getRuleEngine().runPreChecks(context),

  /**
   * Save a rule
   */
  save: (rule: PreventionRule) => getRuleEngine().saveRule(rule),

  /**
   * Get active rules
   */
  getActive: (filter?: RuleFilter) => getRuleEngine().getActiveRules(filter),

  /**
   * Update rule effectiveness
   */
  updateEffectiveness: (ruleId: string, success: boolean) =>
    getRuleEngine().updateRuleEffectiveness(ruleId, success),

  /**
   * Deactivate low-effectiveness rules
   */
  deactivateLowEffectiveness: (threshold?: number) =>
    getRuleEngine().deactivateLowEffectivenessRules(threshold),

  /**
   * Get effectiveness reports
   */
  getReports: () => getRuleEngine().getEffectivenessReports(),

  /**
   * Add event listener
   */
  addEventListener: (listener: RuleEventListener) =>
    getRuleEngine().addEventListener(listener),

  /**
   * Check if conditions match
   */
  matchesConditions: (rule: PreventionRule, context: TaskContext) =>
    getRuleEngine().matchesConditions(rule, context),

  /**
   * Check time conditions
   */
  matchesTimeConditions: (conditions: NonNullable<RuleConditions['timeConditions']>) =>
    getRuleEngine().matchesTimeConditions(conditions),
};

export default ruleEngine;
