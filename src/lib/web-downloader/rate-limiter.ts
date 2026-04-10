/**
 * Web Downloader Rate Limiter
 * [SECURITY] P10-D 보안 취약점 수정 - Rate Limiting 구현
 *
 * IP 기반 요청 제한으로 DoS 공격 방지
 */

import { RATE_LIMIT_CONFIG, ALLOWED_ORIGINS } from './constants';
import type { RateLimitEntry } from './types';

import { systemLogger } from '../logger';
// [SECURITY] Rate limiting 상태 저장 (IP 기반)
const rateLimitStore = new Map<string, RateLimitEntry>();

// [SECURITY] 정리 타이머 ID
let cleanupTimerId: ReturnType<typeof setInterval> | null = null;

/**
 * [SECURITY] 클라이언트 IP 추출
 * X-Forwarded-For, X-Real-IP 헤더 또는 소켓 주소에서 IP 추출
 */
export function getClientIP(req: { headers: Record<string, string | string[] | undefined>; socket?: { remoteAddress?: string } }): string {
  // X-Forwarded-For 헤더 확인 (프록시 뒤에 있는 경우)
  const forwardedFor = req.headers['x-forwarded-for'];
  if (forwardedFor) {
    const ip = Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor.split(',')[0];
    return ip.trim();
  }

  // X-Real-IP 헤더 확인
  const realIP = req.headers['x-real-ip'];
  if (realIP) {
    return Array.isArray(realIP) ? realIP[0] : realIP;
  }

  // 소켓에서 직접 추출
  return req.socket?.remoteAddress || 'unknown';
}

/**
 * [SECURITY] Rate limiting 체크
 * @returns true if request is allowed, false if rate limited
 */
export function checkRateLimit(clientIP: string): { allowed: boolean; remaining: number; resetTime: number } {
  const now = Date.now();
  const entry = rateLimitStore.get(clientIP);

  if (!entry) {
    // 새 클라이언트
    rateLimitStore.set(clientIP, {
      count: 1,
      resetTime: now + RATE_LIMIT_CONFIG.windowMs,
    });
    return {
      allowed: true,
      remaining: RATE_LIMIT_CONFIG.maxRequests - 1,
      resetTime: now + RATE_LIMIT_CONFIG.windowMs,
    };
  }

  // 윈도우 만료 체크
  if (now > entry.resetTime) {
    // 윈도우 리셋
    rateLimitStore.set(clientIP, {
      count: 1,
      resetTime: now + RATE_LIMIT_CONFIG.windowMs,
    });
    return {
      allowed: true,
      remaining: RATE_LIMIT_CONFIG.maxRequests - 1,
      resetTime: now + RATE_LIMIT_CONFIG.windowMs,
    };
  }

  // 요청 수 체크
  if (entry.count >= RATE_LIMIT_CONFIG.maxRequests) {
    return {
      allowed: false,
      remaining: 0,
      resetTime: entry.resetTime,
    };
  }

  // 요청 카운트 증가
  entry.count++;
  return {
    allowed: true,
    remaining: RATE_LIMIT_CONFIG.maxRequests - entry.count,
    resetTime: entry.resetTime,
  };
}

/**
 * [SECURITY] Rate limit 미들웨어 헤더 생성
 */
export function getRateLimitHeaders(result: { remaining: number; resetTime: number }): Record<string, string> {
  return {
    'X-RateLimit-Limit': String(RATE_LIMIT_CONFIG.maxRequests),
    'X-RateLimit-Remaining': String(result.remaining),
    'X-RateLimit-Reset': String(Math.ceil(result.resetTime / 1000)),
  };
}

/**
 * [SECURITY] Origin 검증
 * ALLOWED_ORIGINS에 포함된 origin만 허용
 */
export function isAllowedOrigin(origin: string | undefined): boolean {
  if (!origin) return false;
  return ALLOWED_ORIGINS.includes(origin as (typeof ALLOWED_ORIGINS)[number]);
}

/**
 * [SECURITY] CORS Origin 결정
 * 허용된 origin이면 해당 origin 반환, 아니면 기본값 반환
 */
export function getCorsOrigin(origin: string | undefined): string {
  if (origin && isAllowedOrigin(origin)) {
    return origin;
  }
  // 기본값: 첫 번째 허용된 origin
  return ALLOWED_ORIGINS[0];
}

/**
 * [SECURITY] CORS 헤더 생성
 */
export function getCorsHeaders(origin: string | undefined): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': getCorsOrigin(origin),
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Max-Age': '86400',
  };
}

/**
 * [SECURITY] 만료된 rate limit 엔트리 정리
 */
export function cleanupExpiredEntries(): number {
  const now = Date.now();
  let cleaned = 0;

  for (const [ip, entry] of rateLimitStore.entries()) {
    if (now > entry.resetTime) {
      rateLimitStore.delete(ip);
      cleaned++;
    }
  }

  return cleaned;
}

/**
 * [SECURITY] 자동 정리 시작
 */
export function startCleanupTimer(): void {
  if (cleanupTimerId) return;

  cleanupTimerId = setInterval(() => {
    const cleaned = cleanupExpiredEntries();
    if (cleaned > 0) {
      systemLogger.info(`[RateLimiter] Cleaned up ${cleaned} expired entries`);
    }
  }, RATE_LIMIT_CONFIG.cleanupInterval);
}

/**
 * [SECURITY] 자동 정리 중지
 */
export function stopCleanupTimer(): void {
  if (cleanupTimerId) {
    clearInterval(cleanupTimerId);
    cleanupTimerId = null;
  }
}

/**
 * [SECURITY] Rate limit 상태 초기화 (테스트용)
 */
export function resetRateLimits(): void {
  rateLimitStore.clear();
}

/**
 * [SECURITY] Rate limit 상태 조회 (디버깅용)
 */
export function getRateLimitStats(): { totalClients: number; entries: Array<{ ip: string; count: number; resetTime: number }> } {
  const entries: Array<{ ip: string; count: number; resetTime: number }> = [];

  for (const [ip, entry] of rateLimitStore.entries()) {
    entries.push({
      ip,
      count: entry.count,
      resetTime: entry.resetTime,
    });
  }

  return {
    totalClients: rateLimitStore.size,
    entries,
  };
}
