/**
 * NCO Dashboard Rate Limiting Module
 *
 * 통합 Rate Limiting 시스템
 * - Layered Rate Limiter (3계층)
 * - Parser (에러 메시지 파싱)
 * - Storage (히스토리 저장)
 * - Checker (중앙화된 체크)
 */

// Layered Rate Limiter (Primary)
export {
  layeredRateLimiter,
  checkRateLimit,
  checkProviderLimit,
  recordProviderLimit,
  getAvailableProviders,
  getRateLimitMetrics,
  LayeredRateLimiter,
  type RateLimitTier,
  type RateLimitRule,
  type RateLimitState,
  type RateLimitCheckResult,
} from './layered-rate-limiter';

// Re-export legacy modules for backwards compatibility
export { parseRateLimitError, extractRetryAfter, parseRateLimitFromResponse } from '../rate-limit-parser';
export type { ParsedRateLimit, RateLimitInfo } from '../rate-limit-parser';
