/**
import { Check, Filter, Map, User, Weight } from 'lucide-react';

 * Smart Failover Algorithm
 *
 * Intelligent AI provider selection system that automatically chooses the best
 * alternative AI when one is rate-limited or unavailable.
 *
 * Features:
 * - Score-based selection considering multiple factors
 * - Provider capability matching
 * - User preference weighting
 * - Load balancing across available AIs
 * - Fallback chain configuration
 *
 * @module lib/smart-failover
 * @version 1.0.0
 */

import { ncoClient, type AIProvider } from './nco-client';
import { getRateLimitManager } from '../../.nco-workspace/plugins/rate-limits/lib/rate-limit-manager';
import type { AIProvider as RateLimitAIProvider } from '../../.nco-workspace/plugins/rate-limits/lib/types';

/**
 * Task capability types that AIs can handle
 */
export type TaskCapability =
  | 'code-generation'
  | 'code-review'
  | 'documentation'
  | 'debugging'
  | 'testing'
  | 'general'
  | 'conversation'
  | 'analysis'
  | 'refactoring';

/**
 * AI provider capabilities mapping
 */
export const AI_CAPABILITIES: Record<AIProvider, TaskCapability[]> = {
  'claude-code': [
    'code-generation',
    'code-review',
    'documentation',
    'debugging',
    'testing',
    'analysis',
    'refactoring',
    'general',
    'conversation'
  ],
  'gemini': [
    'code-generation',
    'documentation',
    'general',
    'conversation',
    'analysis'
  ],
  'codex': [
    'code-generation',
    'code-review',
    'debugging',
    'refactoring',
    'general'
  ],
  'copilot': [
    'code-generation',
    'code-review',
    'debugging',
    'testing',
    'refactoring'
  ],
  'cursor-agent': [
    'code-generation',
    'code-review',
    'debugging',
    'refactoring',
    'general'
  ],
  'ollama': [
    'general',
    'conversation',
    'documentation'
  ],
  'gemini-api': [
    'code-generation',
    'documentation',
    'general',
    'conversation',
    'analysis'
  ],
  'aider': [
    'code-generation',
    'code-review',
    'debugging',
    'refactoring',
    'general'
  ],
  'opencode': [
    'code-generation',
    'code-review',
    'documentation',
    'debugging',
    'analysis',
    'refactoring',
    'general',
    'conversation'
  ]
};

/**
 * Scoring factors for AI selection
 */
export interface FailoverScoreFactors {
  /** Queue score (0-100): lower queue = higher score */
  queueScore: number;

  /** Response time score (0-100): faster = higher score */
  responseTimeScore: number;

  /** Availability score (0-100): available = 100, cooldown = proportional */
  availabilityScore: number;

  /** Error rate score (0-100): lower error rate = higher score */
  errorRateScore: number;

  /** Preference bonus (0-50): user preference adds bonus points */
  preferenceBonus: number;

  /** Capability match score (0-50): matching capabilities = bonus */
  capabilityMatchScore: number;
}

/**
 * Complete failover score with provider info
 */
export interface FailoverScore {
  provider: AIProvider;
  score: number;
  factors: FailoverScoreFactors;
  isAvailable: boolean;
  reason?: string;
}

/**
 * Failover configuration options
 */
export interface FailoverConfig {
  /** Providers to exclude from selection */
  excludeProviders?: AIProvider[];

  /** Task capabilities to match */
  requiredCapabilities?: TaskCapability[];

  /** User preferences (provider -> weight, 1.0 = normal) */
  userPreferences?: Partial<Record<AIProvider, number>>;

  /** Enable load balancing across available AIs */
  enableLoadBalancing?: boolean;

  /** Minimum score required for selection (0-100) */
  minScoreThreshold?: number;

  /** Preferred fallback chain (if specified, tries in order) */
  fallbackChain?: AIProvider[];
}

/**
 * Provider performance metrics
 */
interface ProviderMetrics {
  provider: AIProvider;
  queueLength: number;
  avgResponseTime: number;
  errorRate: number;
  isAvailable: boolean;
  cooldownRemaining: number;
}

/**
 * Default failover configuration
 */
const DEFAULT_CONFIG: Required<FailoverConfig> = {
  excludeProviders: [],
  requiredCapabilities: ['general'],
  userPreferences: {},
  enableLoadBalancing: true,
  minScoreThreshold: 30,
  fallbackChain: []
};

/**
 * Weight multipliers for scoring factors
 */
const SCORE_WEIGHTS = {
  queue: 0.25,           // 25% weight
  responseTime: 0.20,    // 20% weight
  availability: 0.35,    // 35% weight (most important)
  errorRate: 0.20,       // 20% weight
  preference: 1.0,       // Direct bonus
  capability: 1.0        // Direct bonus
};

/**
 * Get current metrics for an AI provider
 */
async function getProviderMetrics(provider: AIProvider): Promise<ProviderMetrics> {
  const rateLimitManager = getRateLimitManager();
  const info = rateLimitManager.getProviderInfo(provider as RateLimitAIProvider);

  // Try to get queue metrics from NCO API
  let queueLength = 0;
  let avgResponseTime = 5000; // Default: 5s
  let errorRate = 0;

  try {
    const metrics = await ncoClient.getQueueMetrics(provider);
    queueLength = metrics.waiting + metrics.active;

    // Estimate error rate from completed/failed ratio
    const total = metrics.completed + metrics.failed;
    if (total > 0) {
      errorRate = metrics.failed / total;
    }

    // Estimate response time based on queue size (simple heuristic)
    avgResponseTime = 3000 + (queueLength * 500); // Base 3s + 500ms per queued task
  } catch (error) {
    // If API call fails, use defaults
    // [REMOVED] console.warn(`[SmartFailover] Failed to get metrics for ${provider}:`, error);
  }

  return {
    provider,
    queueLength,
    avgResponseTime,
    errorRate,
    isAvailable: info.isAvailable,
    cooldownRemaining: info.remainingCooldown
  };
}

/**
 * Calculate queue score (0-100)
 * Lower queue = higher score
 */
function calculateQueueScore(queueLength: number): number {
  // Exponential decay: 0 queue = 100, 10+ queue = ~0
  return Math.max(0, 100 * Math.exp(-queueLength / 3));
}

/**
 * Calculate response time score (0-100)
 * Faster = higher score
 */
function calculateResponseTimeScore(avgResponseTime: number): number {
  // Exponential decay: 1s = 100, 30s = ~0
  const timeInSeconds = avgResponseTime / 1000;
  return Math.max(0, 100 * Math.exp(-timeInSeconds / 10));
}

/**
 * Calculate availability score (0-100)
 * Available = 100, in cooldown = proportional to remaining time
 */
function calculateAvailabilityScore(isAvailable: boolean, cooldownRemaining: number): number {
  if (isAvailable) {
    return 100;
  }

  // Score decreases with longer cooldown
  // 1 min remaining = 50 score, 10+ min = 0 score
  const cooldownMinutes = cooldownRemaining / 60000;
  return Math.max(0, 50 * Math.exp(-cooldownMinutes / 3));
}

/**
 * Calculate error rate score (0-100)
 * Lower error rate = higher score
 */
function calculateErrorRateScore(errorRate: number): number {
  // Linear: 0% errors = 100, 100% errors = 0
  return Math.max(0, 100 * (1 - errorRate));
}

/**
 * Calculate preference bonus (0-50)
 * User preference multiplier: 2.0 = +50, 1.0 = +25, 0.5 = +12.5
 */
function calculatePreferenceBonus(
  provider: AIProvider,
  preferences: Partial<Record<AIProvider, number>>
): number {
  const weight = preferences[provider] ?? 1.0;
  // Map weight to bonus: 0.5 -> 12.5, 1.0 -> 25, 2.0 -> 50
  return Math.min(50, weight * 25);
}

/**
 * Calculate capability match score (0-50)
 * All capabilities matched = +50, partial = proportional
 */
function calculateCapabilityMatchScore(
  provider: AIProvider,
  requiredCapabilities: TaskCapability[]
): number {
  if (requiredCapabilities.length === 0) {
    return 25; // Default bonus if no requirements
  }

  const providerCaps = AI_CAPABILITIES[provider] || [];
  const matchedCount = requiredCapabilities.filter(cap =>
    providerCaps.includes(cap)
  ).length;

  const matchRatio = matchedCount / requiredCapabilities.length;
  return matchRatio * 50;
}

/**
 * Calculate total score for a provider
 */
function calculateProviderScore(
  metrics: ProviderMetrics,
  config: Required<FailoverConfig>
): FailoverScore {
  const factors: FailoverScoreFactors = {
    queueScore: calculateQueueScore(metrics.queueLength),
    responseTimeScore: calculateResponseTimeScore(metrics.avgResponseTime),
    availabilityScore: calculateAvailabilityScore(
      metrics.isAvailable,
      metrics.cooldownRemaining
    ),
    errorRateScore: calculateErrorRateScore(metrics.errorRate),
    preferenceBonus: calculatePreferenceBonus(
      metrics.provider,
      config.userPreferences
    ),
    capabilityMatchScore: calculateCapabilityMatchScore(
      metrics.provider,
      config.requiredCapabilities
    )
  };

  // Calculate weighted base score (0-100)
  const baseScore =
    factors.queueScore * SCORE_WEIGHTS.queue +
    factors.responseTimeScore * SCORE_WEIGHTS.responseTime +
    factors.availabilityScore * SCORE_WEIGHTS.availability +
    factors.errorRateScore * SCORE_WEIGHTS.errorRate;

  // Add bonus factors (can exceed 100)
  const totalScore =
    baseScore +
    factors.preferenceBonus * SCORE_WEIGHTS.preference +
    factors.capabilityMatchScore * SCORE_WEIGHTS.capability;

  // Determine availability and reason
  let reason: string | undefined;
  if (!metrics.isAvailable) {
    const cooldownSec = Math.ceil(metrics.cooldownRemaining / 1000);
    reason = `Rate limited (${cooldownSec}s remaining)`;
  } else if (metrics.queueLength > 10) {
    reason = `High queue load (${metrics.queueLength} tasks)`;
  } else if (metrics.errorRate > 0.5) {
    reason = `High error rate (${(metrics.errorRate * 100).toFixed(0)}%)`;
  }

  return {
    provider: metrics.provider,
    score: Math.round(totalScore * 10) / 10, // Round to 1 decimal
    factors,
    isAvailable: metrics.isAvailable,
    reason
  };
}

/**
 * Select best alternative AI provider
 *
 * @param excludeProviders - Providers to exclude (e.g., currently failing one)
 * @param config - Failover configuration
 * @returns Best alternative provider or null if none available
 */
export async function selectBestAlternative(
  excludeProviders: AIProvider[],
  config: Partial<FailoverConfig> = {}
): Promise<AIProvider | null> {
  const fullConfig: Required<FailoverConfig> = {
    ...DEFAULT_CONFIG,
    ...config,
    excludeProviders: [...(config.excludeProviders || []), ...excludeProviders]
  };

  const scores = await calculateFailoverScores(fullConfig);

  if (scores.length === 0) {
    // [REMOVED] console.warn('[SmartFailover] No AI providers available for failover');
    return null;
  }

  // Sort by score (highest first)
  const sorted = scores
    .filter(s => !fullConfig.excludeProviders.includes(s.provider))
    .filter(s => s.score >= fullConfig.minScoreThreshold)
    .sort((a, b) => b.score - a.score);

  if (sorted.length === 0) {
    // [REMOVED] console.warn('[SmartFailover] No providers meet minimum score threshold');
    return null;
  }

  // Try fallback chain first if specified
  if (fullConfig.fallbackChain.length > 0) {
    for (const provider of fullConfig.fallbackChain) {
      const score = sorted.find(s => s.provider === provider);
      if (score && score.isAvailable) {
        // [REMOVED] console.log(`[SmartFailover] Selected ${provider} from fallback chain (score: ${score.score})`);
        return provider;
      }
    }
  }

  // Select best available provider
  const best = sorted.find(s => s.isAvailable) || sorted[0];

  return best.provider;
}

/**
 * Calculate failover scores for all available providers
 *
 * @param config - Failover configuration
 * @returns Array of scores sorted by score (highest first)
 */
export async function calculateFailoverScores(
  config: Partial<FailoverConfig> = {}
): Promise<FailoverScore[]> {
  const fullConfig: Required<FailoverConfig> = {
    ...DEFAULT_CONFIG,
    ...config
  };

  // Get all providers
  const allProviders: AIProvider[] = [
    'gemini',
    'claude-code',
    'codex',
    'copilot',
    'cursor-agent',
    'ollama'
  ];

  // Filter excluded providers
  const providersToCheck = allProviders.filter(
    p => !fullConfig.excludeProviders.includes(p)
  );

  // Get metrics for all providers in parallel
  const metricsPromises = providersToCheck.map(p => getProviderMetrics(p));
  const allMetrics = await Promise.all(metricsPromises);

  // Calculate scores
  const scores = allMetrics.map(metrics =>
    calculateProviderScore(metrics, fullConfig)
  );

  // Sort by score (highest first)
  return scores.sort((a, b) => b.score - a.score);
}

/**
 * Get recommended fallback chain based on current state
 *
 * Returns ordered list of providers to try in sequence
 *
 * @param config - Failover configuration
 * @returns Ordered array of recommended providers
 */
export async function getRecommendedFallbackChain(
  config: Partial<FailoverConfig> = {}
): Promise<AIProvider[]> {
  const scores = await calculateFailoverScores(config);

  // Return top 3-5 available providers
  return scores
    .filter(s => s.isAvailable)
    .slice(0, 5)
    .map(s => s.provider);
}

/**
 * Check if task type matches provider capabilities
 *
 * @param provider - AI provider to check
 * @param taskType - Task type or capability
 * @returns True if provider can handle the task
 */
export function canHandleTask(
  provider: AIProvider,
  taskType?: TaskCapability
): boolean {
  if (!taskType) {
    return true; // Any provider can handle general tasks
  }

  const capabilities = AI_CAPABILITIES[provider] || [];
  return capabilities.includes(taskType);
}

/**
 * Get all providers that can handle a specific task type
 *
 * @param taskType - Task type or capability
 * @param excludeProviders - Providers to exclude
 * @returns Array of capable providers
 */
export function getCapableProviders(
  taskType: TaskCapability,
  excludeProviders: AIProvider[] = []
): AIProvider[] {
  const allProviders: AIProvider[] = [
    'gemini',
    'claude-code',
    'codex',
    'copilot',
    'cursor-agent',
    'ollama'
  ];

  return allProviders.filter(provider => {
    if (excludeProviders.includes(provider)) {
      return false;
    }
    return canHandleTask(provider, taskType);
  });
}

/**
 * Format score for display
 */
export function formatScore(score: FailoverScore): string {
  const parts = [
    `Score: ${score.score.toFixed(1)}`,
    `Queue: ${score.factors.queueScore.toFixed(0)}`,
    `Speed: ${score.factors.responseTimeScore.toFixed(0)}`,
    `Avail: ${score.factors.availabilityScore.toFixed(0)}`,
    `Error: ${score.factors.errorRateScore.toFixed(0)}`
  ];

  if (score.factors.preferenceBonus > 0) {
    parts.push(`Pref: +${score.factors.preferenceBonus.toFixed(0)}`);
  }

  if (score.factors.capabilityMatchScore > 0) {
    parts.push(`Cap: +${score.factors.capabilityMatchScore.toFixed(0)}`);
  }

  return parts.join(' | ');
}
