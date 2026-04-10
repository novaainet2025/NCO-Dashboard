/**
 * NCO Dashboard Model Selector
 *
 * Layer 2: AI Provider 선택 및 폴백 로직
 *
 * Features:
 * - 작업 유형별 최적 AI 선택
 * - 가용성 기반 자동 폴백
 * - Rate Limit 통합
 * - Provider 능력 매핑
 *
 * @see .nco-rules/AI-SELECTION-CRITERIA.md
 */

import type { AIProvider } from '@/types/ai-provider';
import { layeredRateLimiter } from '../rate-limit/layered-rate-limiter';
import { domainEventBus } from '../domain/event-bus';

// ============================================
// Types
// ============================================

export type TaskCategory =
  | 'code_review'
  | 'code_generation'
  | 'bug_fix'
  | 'refactoring'
  | 'documentation'
  | 'reasoning'
  | 'creative'
  | 'analysis'
  | 'translation'
  | 'general';

export interface ProviderCapability {
  provider: AIProvider;
  score: number; // 0-100
  specialties: TaskCategory[];
  maxTokens: number;
  supportsStreaming: boolean;
  supportsTools: boolean;
  costTier: 'free' | 'low' | 'medium' | 'high';
}

export interface SelectionCriteria {
  taskCategory?: TaskCategory;
  requiresTools?: boolean;
  requiresStreaming?: boolean;
  preferredProviders?: AIProvider[];
  excludedProviders?: AIProvider[];
  maxCostTier?: 'free' | 'low' | 'medium' | 'high';
  minScore?: number;
}

export interface SelectionResult {
  provider: AIProvider;
  score: number;
  fallbacks: AIProvider[];
  reason: string;
}

// ============================================
// Provider Capabilities (from AI-SELECTION-CRITERIA.md)
// ============================================

const PROVIDER_CAPABILITIES: Record<AIProvider, ProviderCapability> = {
  'claude-code': {
    provider: 'claude-code',
    score: 95,
    specialties: ['code_review', 'bug_fix', 'reasoning', 'refactoring'],
    maxTokens: 200000,
    supportsStreaming: true,
    supportsTools: true,
    costTier: 'high',
  },
  opencode: {
    provider: 'opencode',
    score: 90,
    specialties: ['code_generation', 'general', 'creative'],
    maxTokens: 128000,
    supportsStreaming: true,
    supportsTools: true,
    costTier: 'free', // antigravity rotation
  },
  gemini: {
    provider: 'gemini',
    score: 85,
    specialties: ['documentation', 'analysis', 'code_generation'],
    maxTokens: 1000000,
    supportsStreaming: true,
    supportsTools: true,
    costTier: 'free',
  },
  'gemini-api': {
    provider: 'gemini-api',
    score: 85,
    specialties: ['documentation', 'analysis', 'code_generation'],
    maxTokens: 1000000,
    supportsStreaming: true,
    supportsTools: true,
    costTier: 'low',
  },
  codex: {
    provider: 'codex',
    score: 83,
    specialties: ['code_generation', 'code_review'],
    maxTokens: 16000,
    supportsStreaming: true,
    supportsTools: false,
    costTier: 'medium',
  },
  aider: {
    provider: 'aider',
    score: 82,
    specialties: ['refactoring', 'bug_fix', 'code_generation'],
    maxTokens: 128000,
    supportsStreaming: true,
    supportsTools: false,
    costTier: 'low',
  },
  'cursor-agent': {
    provider: 'cursor-agent',
    score: 78,
    specialties: ['code_generation', 'refactoring'],
    maxTokens: 100000,
    supportsStreaming: true,
    supportsTools: true,
    costTier: 'medium',
  },
  copilot: {
    provider: 'copilot',
    score: 75,
    specialties: ['code_generation', 'general'],
    maxTokens: 8000,
    supportsStreaming: true,
    supportsTools: false,
    costTier: 'low',
  },
  ollama: {
    provider: 'ollama',
    score: 70,
    specialties: ['general', 'creative', 'translation'],
    maxTokens: 32000,
    supportsStreaming: true,
    supportsTools: false,
    costTier: 'free',
  },
};

// Category to best providers mapping
const CATEGORY_RANKINGS: Record<TaskCategory, AIProvider[]> = {
  code_review: ['claude-code', 'gemini', 'codex', 'cursor-agent'],
  code_generation: ['gemini', 'codex', 'opencode', 'aider'],
  bug_fix: ['claude-code', 'aider', 'cursor-agent'],
  refactoring: ['aider', 'claude-code', 'cursor-agent'],
  documentation: ['gemini', 'gemini-api', 'claude-code'],
  reasoning: ['claude-code', 'gemini', 'opencode'],
  creative: ['opencode', 'ollama', 'gemini'],
  analysis: ['claude-code', 'gemini', 'gemini-api'],
  translation: ['gemini', 'gemini-api', 'ollama'],
  general: ['claude-code', 'gemini', 'opencode'],
};

// ============================================
// Model Selector Implementation
// ============================================

class ModelSelector {
  private static instance: ModelSelector;
  private usageStats: Map<AIProvider, { success: number; failure: number }>;

  private constructor() {
    this.usageStats = new Map();
    // Initialize all providers
    Object.keys(PROVIDER_CAPABILITIES).forEach((provider) => {
      this.usageStats.set(provider as AIProvider, { success: 0, failure: 0 });
    });
  }

  static getInstance(): ModelSelector {
    if (!ModelSelector.instance) {
      ModelSelector.instance = new ModelSelector();
    }
    return ModelSelector.instance;
  }

  // ============================================
  // Selection Logic
  // ============================================

  /**
   * Select the best provider for a task
   */
  select(criteria: SelectionCriteria = {}): SelectionResult {
    const candidates = this.getCandidates(criteria);

    if (candidates.length === 0) {
      // Fallback to any available provider
      const fallback = this.getAnyAvailable();
      return {
        provider: fallback,
        score: 50,
        fallbacks: [],
        reason: 'No providers match criteria, using fallback',
      };
    }

    // Sort by score
    const sorted = candidates.sort((a, b) => {
      const scoreA = this.calculateScore(a, criteria);
      const scoreB = this.calculateScore(b, criteria);
      return scoreB - scoreA;
    });

    const selected = sorted[0];
    const fallbacks = sorted.slice(1, 4).map((p) => p.provider);

    return {
      provider: selected.provider,
      score: this.calculateScore(selected, criteria),
      fallbacks,
      reason: this.getSelectionReason(selected, criteria),
    };
  }

  /**
   * Select provider for a specific task category
   */
  selectForCategory(category: TaskCategory): SelectionResult {
    return this.select({ taskCategory: category });
  }

  /**
   * Get available providers with fallback chain
   */
  selectWithFallback(criteria: SelectionCriteria = {}): AIProvider[] {
    const result = this.select(criteria);
    return [result.provider, ...result.fallbacks];
  }

  // ============================================
  // Candidate Filtering
  // ============================================

  private getCandidates(criteria: SelectionCriteria): ProviderCapability[] {
    let candidates = Object.values(PROVIDER_CAPABILITIES);

    // Filter by availability (rate limits)
    candidates = candidates.filter((cap) => {
      const check = layeredRateLimiter.checkProvider(cap.provider);
      return check.allowed;
    });

    // Filter by task category preference
    if (criteria.taskCategory) {
      const preferred = CATEGORY_RANKINGS[criteria.taskCategory] || [];
      candidates = candidates.sort((a, b) => {
        const indexA = preferred.indexOf(a.provider);
        const indexB = preferred.indexOf(b.provider);
        if (indexA === -1 && indexB === -1) return 0;
        if (indexA === -1) return 1;
        if (indexB === -1) return -1;
        return indexA - indexB;
      });
    }

    // Filter by tools requirement
    if (criteria.requiresTools) {
      candidates = candidates.filter((cap) => cap.supportsTools);
    }

    // Filter by streaming requirement
    if (criteria.requiresStreaming) {
      candidates = candidates.filter((cap) => cap.supportsStreaming);
    }

    // Filter by cost tier
    if (criteria.maxCostTier) {
      const tiers = ['free', 'low', 'medium', 'high'];
      const maxIndex = tiers.indexOf(criteria.maxCostTier);
      candidates = candidates.filter((cap) => tiers.indexOf(cap.costTier) <= maxIndex);
    }

    // Filter by minimum score
    if (criteria.minScore) {
      candidates = candidates.filter((cap) => cap.score >= criteria.minScore!);
    }

    // Apply preferred/excluded
    if (criteria.preferredProviders?.length) {
      const preferred = candidates.filter((cap) =>
        criteria.preferredProviders!.includes(cap.provider)
      );
      if (preferred.length > 0) {
        candidates = preferred;
      }
    }

    if (criteria.excludedProviders?.length) {
      candidates = candidates.filter(
        (cap) => !criteria.excludedProviders!.includes(cap.provider)
      );
    }

    return candidates;
  }

  private getAnyAvailable(): AIProvider {
    const available = Object.values(PROVIDER_CAPABILITIES)
      .filter((cap) => layeredRateLimiter.checkProvider(cap.provider).allowed)
      .sort((a, b) => b.score - a.score);

    return available[0]?.provider || 'gemini'; // Ultimate fallback
  }

  // ============================================
  // Scoring
  // ============================================

  private calculateScore(cap: ProviderCapability, criteria: SelectionCriteria): number {
    let score = cap.score;

    // Boost for specialty match
    if (criteria.taskCategory && cap.specialties.includes(criteria.taskCategory)) {
      score += 10;
    }

    // Consider historical success rate
    const stats = this.usageStats.get(cap.provider);
    if (stats && stats.success + stats.failure > 10) {
      const successRate = stats.success / (stats.success + stats.failure);
      score = score * (0.8 + 0.2 * successRate);
    }

    return Math.min(100, score);
  }

  private getSelectionReason(cap: ProviderCapability, criteria: SelectionCriteria): string {
    const reasons: string[] = [];

    if (criteria.taskCategory && cap.specialties.includes(criteria.taskCategory)) {
      reasons.push(`Specialist for ${criteria.taskCategory}`);
    }

    reasons.push(`Score: ${cap.score}`);
    reasons.push(`Cost: ${cap.costTier}`);

    return reasons.join(', ');
  }

  // ============================================
  // Usage Tracking
  // ============================================

  recordSuccess(provider: AIProvider): void {
    const stats = this.usageStats.get(provider) || { success: 0, failure: 0 };
    stats.success++;
    this.usageStats.set(provider, stats);
  }

  recordFailure(provider: AIProvider): void {
    const stats = this.usageStats.get(provider) || { success: 0, failure: 0 };
    stats.failure++;
    this.usageStats.set(provider, stats);

    // Emit event for learning system
    domainEventBus.publish({
      type: 'learning.error_pattern.detected',
      source: 'rate-limiter',
      payload: {
        patternId: `provider_failure_${provider}`,
        patternType: 'provider_failure',
        provider,
        occurrences: stats.failure,
      },
    });
  }

  getUsageStats(): Map<AIProvider, { success: number; failure: number }> {
    return new Map(this.usageStats);
  }

  // ============================================
  // Utilities
  // ============================================

  getCapability(provider: AIProvider): ProviderCapability | undefined {
    return PROVIDER_CAPABILITIES[provider];
  }

  getAllCapabilities(): ProviderCapability[] {
    return Object.values(PROVIDER_CAPABILITIES);
  }

  getAvailableProviders(): AIProvider[] {
    return Object.values(PROVIDER_CAPABILITIES)
      .filter((cap) => layeredRateLimiter.checkProvider(cap.provider).allowed)
      .map((cap) => cap.provider);
  }
}

// ============================================
// Singleton Export
// ============================================

export const modelSelector = ModelSelector.getInstance();

// ============================================
// Convenience Functions
// ============================================

export const selectModel = modelSelector.select.bind(modelSelector);
export const selectForCategory = modelSelector.selectForCategory.bind(modelSelector);
export const selectWithFallback = modelSelector.selectWithFallback.bind(modelSelector);
export const recordModelSuccess = modelSelector.recordSuccess.bind(modelSelector);
export const recordModelFailure = modelSelector.recordFailure.bind(modelSelector);

// Export class for testing
export { ModelSelector };
