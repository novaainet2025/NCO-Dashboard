/**
 * NCO Dashboard Layered Rate Limiter
 *
 * 3계층 Rate Limiting 시스템:
 * - L1: Infrastructure (IP/Route 기반, DDoS 방어)
 * - L2: Tenant/User (사용자/토큰 기반 쿼터)
 * - L3: Feature (기능별 세분화된 제한)
 *
 * 토론 결과 반영 (2026-01-19):
 * - 정책 계층화
 * - 토큰 기반 회계 (LLM 호출)
 * - 관측성 (대시보드 메트릭스)
 *
 * @see .nco-rules/NCO-ARCHITECTURE.md
 */

import type { AIProvider } from '@/types/ai-provider';
import { domainEventBus } from '../domain/event-bus';

// ============================================
// Types
// ============================================

export type RateLimitTier = 'infrastructure' | 'tenant' | 'feature';

export interface RateLimitRule {
  tier: RateLimitTier;
  key: string;
  maxRequests: number;
  windowMs: number;
  burstAllowance?: number;
  costPerRequest?: number; // For token-based accounting
}

export interface RateLimitState {
  key: string;
  tier: RateLimitTier;
  requests: number;
  windowStart: number;
  blocked: boolean;
  blockedUntil: number;
  totalCost: number; // Token cost tracking
}

export interface RateLimitCheckResult {
  allowed: boolean;
  tier: RateLimitTier | null;
  remaining: number;
  resetAt: number;
  retryAfter: number;
  reason?: string;
}

// ============================================
// Default Rules by Tier
// ============================================

const DEFAULT_INFRASTRUCTURE_RULES: RateLimitRule[] = [
  {
    tier: 'infrastructure',
    key: 'global',
    maxRequests: 1000,
    windowMs: 60 * 1000, // 1000 req/min global
    burstAllowance: 100,
  },
  {
    tier: 'infrastructure',
    key: 'api',
    maxRequests: 500,
    windowMs: 60 * 1000, // 500 API req/min
    burstAllowance: 50,
  },
];

const DEFAULT_TENANT_RULES: RateLimitRule[] = [
  {
    tier: 'tenant',
    key: 'user:default',
    maxRequests: 100,
    windowMs: 60 * 1000, // 100 req/min per user
    burstAllowance: 20,
  },
  {
    tier: 'tenant',
    key: 'token:default',
    maxRequests: 50,
    windowMs: 60 * 1000, // 50 req/min per token
    burstAllowance: 10,
  },
];

const DEFAULT_FEATURE_RULES: RateLimitRule[] = [
  // Chat features
  {
    tier: 'feature',
    key: 'chat:message',
    maxRequests: 30,
    windowMs: 60 * 1000, // 30 messages/min
    burstAllowance: 5,
  },
  {
    tier: 'feature',
    key: 'chat:session',
    maxRequests: 10,
    windowMs: 60 * 1000, // 10 sessions/min
  },
  // LLM calls (token-based)
  {
    tier: 'feature',
    key: 'llm:call',
    maxRequests: 100,
    windowMs: 60 * 1000,
    costPerRequest: 1, // 1 unit per call
  },
  {
    tier: 'feature',
    key: 'llm:tokens',
    maxRequests: 100000, // 100k tokens/min
    windowMs: 60 * 1000,
    costPerRequest: 0, // Cost set per request
  },
  // Kanban
  {
    tier: 'feature',
    key: 'kanban:sync',
    maxRequests: 60,
    windowMs: 60 * 1000, // 60 syncs/min
    burstAllowance: 10,
  },
  {
    tier: 'feature',
    key: 'kanban:task:create',
    maxRequests: 20,
    windowMs: 60 * 1000,
  },
  // Learning System
  {
    tier: 'feature',
    key: 'learning:index',
    maxRequests: 10,
    windowMs: 60 * 1000,
  },
  // Webhook
  {
    tier: 'feature',
    key: 'webhook:call',
    maxRequests: 50,
    windowMs: 60 * 1000,
  },
  // WebSocket
  {
    tier: 'feature',
    key: 'websocket:message',
    maxRequests: 100,
    windowMs: 60 * 1000,
    burstAllowance: 20,
  },
];

// ============================================
// Layered Rate Limiter Implementation
// ============================================

class LayeredRateLimiter {
  private static instance: LayeredRateLimiter;
  private states: Map<string, RateLimitState>;
  private rules: Map<string, RateLimitRule>;
  private metrics: {
    totalChecks: number;
    blockedByTier: Map<RateLimitTier, number>;
    topBlockedKeys: Map<string, number>;
  };

  private constructor() {
    this.states = new Map();
    this.rules = new Map();
    this.metrics = {
      totalChecks: 0,
      blockedByTier: new Map([
        ['infrastructure', 0],
        ['tenant', 0],
        ['feature', 0],
      ]),
      topBlockedKeys: new Map(),
    };

    // Initialize default rules
    this.initializeDefaultRules();
  }

  static getInstance(): LayeredRateLimiter {
    if (!LayeredRateLimiter.instance) {
      LayeredRateLimiter.instance = new LayeredRateLimiter();
    }
    return LayeredRateLimiter.instance;
  }

  private initializeDefaultRules(): void {
    [...DEFAULT_INFRASTRUCTURE_RULES, ...DEFAULT_TENANT_RULES, ...DEFAULT_FEATURE_RULES].forEach(
      (rule) => {
        this.rules.set(rule.key, rule);
      }
    );
  }

  // ============================================
  // Rule Management
  // ============================================

  addRule(rule: RateLimitRule): void {
    this.rules.set(rule.key, rule);
  }

  removeRule(key: string): void {
    this.rules.delete(key);
    this.states.delete(key);
  }

  getRule(key: string): RateLimitRule | undefined {
    return this.rules.get(key);
  }

  // ============================================
  // Rate Limit Checking
  // ============================================

  /**
   * Check rate limit for a specific key
   * Returns allowed=false if any tier blocks the request
   */
  check(
    key: string,
    options?: { cost?: number; userId?: string; ip?: string }
  ): RateLimitCheckResult {
    this.metrics.totalChecks++;

    // Check all tiers in order (L1 → L2 → L3)
    const tierChecks: Array<{ tier: RateLimitTier; keys: string[] }> = [
      { tier: 'infrastructure', keys: ['global', 'api', options?.ip ? `ip:${options.ip}` : ''].filter(Boolean) },
      { tier: 'tenant', keys: [options?.userId ? `user:${options.userId}` : 'user:default', 'token:default'] },
      { tier: 'feature', keys: [key] },
    ];

    for (const { tier, keys } of tierChecks) {
      for (const checkKey of keys) {
        const result = this.checkSingleKey(checkKey, options?.cost);
        if (!result.allowed) {
          this.recordBlocked(tier, checkKey);
          return { ...result, tier };
        }
      }
    }

    // All tiers passed
    return {
      allowed: true,
      tier: null,
      remaining: this.getRemaining(key),
      resetAt: this.getResetAt(key),
      retryAfter: 0,
    };
  }

  private checkSingleKey(key: string, cost: number = 1): RateLimitCheckResult {
    const rule = this.rules.get(key);
    if (!rule) {
      // No rule = allowed
      return { allowed: true, tier: null, remaining: Infinity, resetAt: 0, retryAfter: 0 };
    }

    const now = Date.now();
    let state = this.states.get(key);

    // Initialize or reset window
    if (!state || now >= state.windowStart + rule.windowMs) {
      state = {
        key,
        tier: rule.tier,
        requests: 0,
        windowStart: now,
        blocked: false,
        blockedUntil: 0,
        totalCost: 0,
      };
      this.states.set(key, state);
    }

    // Check if currently blocked
    if (state.blocked && now < state.blockedUntil) {
      return {
        allowed: false,
        tier: rule.tier,
        remaining: 0,
        resetAt: state.blockedUntil,
        retryAfter: Math.ceil((state.blockedUntil - now) / 1000),
        reason: `Rate limited (${rule.tier}): ${key}`,
      };
    }

    // Unblock if time passed
    if (state.blocked && now >= state.blockedUntil) {
      state.blocked = false;
    }

    // Calculate effective limit with burst
    const effectiveLimit = rule.maxRequests + (rule.burstAllowance || 0);
    const effectiveCost = rule.costPerRequest ? cost * rule.costPerRequest : 1;

    // Check if request would exceed limit
    if (state.requests + effectiveCost > effectiveLimit) {
      const resetAt = state.windowStart + rule.windowMs;
      state.blocked = true;
      state.blockedUntil = resetAt;

      // Emit rate limit event
      this.emitRateLimitEvent(key, rule.tier, Math.ceil((resetAt - now) / 1000));

      return {
        allowed: false,
        tier: rule.tier,
        remaining: 0,
        resetAt,
        retryAfter: Math.ceil((resetAt - now) / 1000),
        reason: `Rate limited (${rule.tier}): ${key} - ${state.requests}/${rule.maxRequests}`,
      };
    }

    // Allow and increment
    state.requests += effectiveCost;
    state.totalCost += cost;

    return {
      allowed: true,
      tier: null,
      remaining: effectiveLimit - state.requests,
      resetAt: state.windowStart + rule.windowMs,
      retryAfter: 0,
    };
  }

  private getRemaining(key: string): number {
    const state = this.states.get(key);
    const rule = this.rules.get(key);
    if (!state || !rule) return Infinity;

    const effectiveLimit = rule.maxRequests + (rule.burstAllowance || 0);
    return Math.max(0, effectiveLimit - state.requests);
  }

  private getResetAt(key: string): number {
    const state = this.states.get(key);
    const rule = this.rules.get(key);
    if (!state || !rule) return 0;
    return state.windowStart + rule.windowMs;
  }

  // ============================================
  // Provider-Specific Methods
  // ============================================

  /**
   * Check if an AI provider is rate limited
   */
  checkProvider(provider: AIProvider): RateLimitCheckResult {
    return this.check(`llm:provider:${provider}`);
  }

  /**
   * Record provider rate limit from external source (API response)
   */
  recordProviderLimit(provider: AIProvider, retryAfterMs: number): void {
    const key = `llm:provider:${provider}`;
    const now = Date.now();

    this.states.set(key, {
      key,
      tier: 'feature',
      requests: 0,
      windowStart: now,
      blocked: true,
      blockedUntil: now + retryAfterMs,
      totalCost: 0,
    });

    this.emitRateLimitEvent(key, 'feature', Math.ceil(retryAfterMs / 1000));
  }

  /**
   * Get available providers (not rate limited)
   */
  getAvailableProviders(providers: AIProvider[]): AIProvider[] {
    return providers.filter((p) => this.checkProvider(p).allowed);
  }

  // ============================================
  // Metrics & Observability
  // ============================================

  private recordBlocked(tier: RateLimitTier, key: string): void {
    const tierCount = this.metrics.blockedByTier.get(tier) || 0;
    this.metrics.blockedByTier.set(tier, tierCount + 1);

    const keyCount = this.metrics.topBlockedKeys.get(key) || 0;
    this.metrics.topBlockedKeys.set(key, keyCount + 1);
  }

  private emitRateLimitEvent(key: string, tier: RateLimitTier, retryAfter: number): void {
    domainEventBus.publish({
      type: 'rate_limit.triggered',
      source: 'rate-limiter',
      payload: {
        provider: key,
        tier,
        limit: this.rules.get(key)?.maxRequests || 0,
        current: this.states.get(key)?.requests || 0,
        retryAfter,
      },
    });
  }

  getMetrics(): {
    totalChecks: number;
    blockedByTier: Record<RateLimitTier, number>;
    topBlockedKeys: Array<{ key: string; count: number }>;
    activeStates: number;
  } {
    return {
      totalChecks: this.metrics.totalChecks,
      blockedByTier: Object.fromEntries(this.metrics.blockedByTier) as Record<RateLimitTier, number>,
      topBlockedKeys: Array.from(this.metrics.topBlockedKeys.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10)
        .map(([key, count]) => ({ key, count })),
      activeStates: this.states.size,
    };
  }

  /**
   * Get all current rate limit states
   */
  getAllStates(): RateLimitState[] {
    return Array.from(this.states.values());
  }

  /**
   * Reset all states (for testing)
   */
  reset(): void {
    this.states.clear();
    this.metrics.totalChecks = 0;
    this.metrics.blockedByTier = new Map([
      ['infrastructure', 0],
      ['tenant', 0],
      ['feature', 0],
    ]);
    this.metrics.topBlockedKeys.clear();
  }
}

// ============================================
// Singleton Export
// ============================================

export const layeredRateLimiter = LayeredRateLimiter.getInstance();

// ============================================
// Convenience Functions
// ============================================

export const checkRateLimit = layeredRateLimiter.check.bind(layeredRateLimiter);
export const checkProviderLimit = layeredRateLimiter.checkProvider.bind(layeredRateLimiter);
export const recordProviderLimit = layeredRateLimiter.recordProviderLimit.bind(layeredRateLimiter);
export const getAvailableProviders = layeredRateLimiter.getAvailableProviders.bind(layeredRateLimiter);
export const getRateLimitMetrics = layeredRateLimiter.getMetrics.bind(layeredRateLimiter);

// Export class for testing
export { LayeredRateLimiter };
