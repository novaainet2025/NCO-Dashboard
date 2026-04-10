/**
 * useSafeIframe Hook
 *
 * iframe 로드 전 서버 도달 가능 여부를 확인하여
 * "localhost에서 연결을 거부했습니다" 오류를 방지합니다.
 *
 * 개선 사항 (2026-01-18):
 * - WebContainer URL 자동 감지 및 신뢰 처리
 * - GET 메서드 폴백 (HEAD 미지원 서버 대응)
 * - 더 긴 타임아웃 (dev server 시작 대기)
 * - 상세한 에러 메시지
 *
 * @example
 * const { isReachable, isChecking, error, retry } = useSafeIframe({
 *   url: 'http://localhost:5678',
 *   enabled: true
 * });
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { apiLogger } from '@/lib/logger';

export interface UseSafeIframeOptions {
  /** 확인할 URL */
  url: string | null;
  /** 체크 활성화 여부 */
  enabled?: boolean;
  /** 최대 재시도 횟수 (기본: 5) */
  maxRetries?: number;
  /** 초기 재시도 간격 ms (기본: 1000) */
  initialRetryDelay?: number;
  /** 최대 재시도 간격 ms (기본: 10000) */
  maxRetryDelay?: number;
  /** 타임아웃 ms (기본: 5000) */
  timeout?: number;
  /** 헬스체크 경로 (기본: 빈 문자열 - 루트 사용) */
  healthCheckPath?: string;
  /** 연결 성공 시 콜백 */
  onReachable?: () => void;
  /** 연결 실패 시 콜백 */
  onUnreachable?: (error: string) => void;
  /** 신뢰된 URL 패턴 (체크 스킵) - WebContainer URL 등 */
  trustedPatterns?: RegExp[];
  /** WebContainer URL 자동 신뢰 (기본: true) */
  trustWebContainerUrls?: boolean;
}

export interface UseSafeIframeResult {
  /** 서버 도달 가능 여부 */
  isReachable: boolean;
  /** 현재 체크 중인지 여부 */
  isChecking: boolean;
  /** 에러 메시지 */
  error: string | null;
  /** 재시도 횟수 */
  retryCount: number;
  /** 수동 재시도 함수 */
  retry: () => void;
  /** 체크 리셋 함수 */
  reset: () => void;
}

/**
 * WebContainer URL 패턴들
 * - StackBlitz WebContainer: https://*.webcontainer.api.stackblitz.com
 * - Local WebContainer: localhost with high ports (typically 3000-5999)
 */
const WEBCONTAINER_PATTERNS = [
  /\.webcontainer\.api\.stackblitz\.com$/,
  /\.webcontainer\.io$/,
  /^https?:\/\/localhost:\d{4,5}$/,  // localhost with 4-5 digit port
];

/**
 * URL이 WebContainer URL인지 확인
 */
function isWebContainerUrl(url: string): boolean {
  try {
    const urlObj = new URL(url);
    return WEBCONTAINER_PATTERNS.some(pattern => {
      if (pattern.source.includes('localhost')) {
        return pattern.test(url);
      }
      return pattern.test(urlObj.hostname);
    });
  } catch {
    return false;
  }
}

/**
 * 서버 도달 가능 여부를 확인하는 함수
 *
 * 개선된 체크 로직:
 * 1. HEAD 요청 시도 (가장 가벼움)
 * 2. HEAD 실패 시 GET 요청 시도 (일부 서버는 HEAD 미지원)
 * 3. CORS 에러 시 no-cors 모드로 재시도
 * 4. 상세한 에러 메시지 제공
 */
async function checkServerReachability(
  url: string,
  healthCheckPath: string,
  timeout: number
): Promise<{ reachable: boolean; error?: string; method?: string }> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);

  try {
    const checkUrl = healthCheckPath
      ? `${url.replace(/\/$/, '')}${healthCheckPath}`
      : url;

    // 1단계: 일반 HEAD 요청 시도
    try {
      const response = await fetch(checkUrl, {
        method: 'HEAD',
        cache: 'no-cache',
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (response.ok || response.status === 405 || response.status === 204) {
        return { reachable: true, method: 'HEAD' };
      }
    } catch (headError) {
      // HEAD 실패 - 다음 단계로
    }

    // 2단계: GET 요청 시도 (일부 dev server는 HEAD 미지원)
    try {
      const response = await fetch(checkUrl, {
        method: 'GET',
        cache: 'no-cache',
        signal: controller.signal,
        headers: {
          'Accept': 'text/html,*/*',
        },
      });
      clearTimeout(timeoutId);

      if (response.ok || response.status === 304) {
        return { reachable: true, method: 'GET' };
      }
    } catch (getError) {
      // GET도 실패 - CORS 문제일 수 있음
    }

    // 3단계: no-cors 모드로 재시도 (opaque 응답이지만 연결은 확인 가능)
    // 이 방법은 서버가 응답하면 성공으로 간주
    try {
      await fetch(checkUrl, {
        method: 'HEAD',
        mode: 'no-cors',
        cache: 'no-cache',
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      return { reachable: true, method: 'no-cors' };
    } catch (noCorsError) {
      // 모든 방법 실패
      clearTimeout(timeoutId);

      if (noCorsError instanceof Error) {
        if (noCorsError.name === 'AbortError') {
          return { reachable: false, error: '연결 시간 초과 - 서버가 시작 중일 수 있습니다' };
        }
        if (noCorsError.message.includes('Failed to fetch')) {
          return { reachable: false, error: '서버에 연결할 수 없습니다 - 서버가 실행 중인지 확인하세요' };
        }
        if (noCorsError.message.includes('NetworkError')) {
          return { reachable: false, error: '네트워크 오류 - 방화벽 또는 네트워크 설정을 확인하세요' };
        }
      }

      return { reachable: false, error: '서버 연결 실패' };
    }
  } catch (err) {
    clearTimeout(timeoutId);

    if (err instanceof Error) {
      if (err.name === 'AbortError') {
        return { reachable: false, error: '연결 시간 초과 - 서버가 시작 중일 수 있습니다' };
      }
      if (err.message.includes('Failed to fetch') || err.message.includes('NetworkError')) {
        return { reachable: false, error: '서버에 연결할 수 없습니다 - 서버가 실행 중인지 확인하세요' };
      }
      return { reachable: false, error: err.message };
    }

    return { reachable: false, error: '알 수 없는 오류' };
  }
}

export function useSafeIframe(options: UseSafeIframeOptions): UseSafeIframeResult {
  const {
    url,
    enabled = true,
    maxRetries = 5,
    initialRetryDelay = 1000,
    maxRetryDelay = 10000,
    timeout = 5000,
    healthCheckPath = '',
    onReachable,
    onUnreachable,
    trustedPatterns = [],
    trustWebContainerUrls = true,
  } = options;

  const [isReachable, setIsReachable] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const isMountedRef = useRef(true);
  const retryTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastUrlRef = useRef<string | null>(null);

  /**
   * URL이 신뢰된 패턴인지 확인
   * 신뢰된 URL은 reachability 체크 없이 바로 렌더링
   */
  const isTrustedUrl = useCallback((urlToCheck: string): boolean => {
    // 사용자 정의 패턴 체크
    if (trustedPatterns.some(pattern => pattern.test(urlToCheck))) {
      return true;
    }

    // WebContainer URL 자동 신뢰
    if (trustWebContainerUrls && isWebContainerUrl(urlToCheck)) {
      apiLogger.info('[useSafeIframe] WebContainer URL detected, trusting:', urlToCheck);
      return true;
    }

    return false;
  }, [trustedPatterns, trustWebContainerUrls]);

  // 클린업
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (retryTimeoutRef.current) {
        clearTimeout(retryTimeoutRef.current);
      }
    };
  }, []);

  // URL 변경 시 리셋
  useEffect(() => {
    if (url !== lastUrlRef.current) {
      lastUrlRef.current = url;
      setIsReachable(false);
      setError(null);
      setRetryCount(0);
    }
  }, [url]);

  const checkReachability = useCallback(async (currentRetry: number = 0) => {
    if (!url || !enabled || !isMountedRef.current) {
      return;
    }

    setIsChecking(true);
    setError(null);

    const result = await checkServerReachability(url, healthCheckPath, timeout);

    if (!isMountedRef.current) return;

    if (result.reachable) {
      setIsReachable(true);
      setIsChecking(false);
      setError(null);
      onReachable?.();
    } else {
      setIsReachable(false);
      setError(result.error || '연결 실패');

      if (currentRetry < maxRetries) {
        // Exponential backoff with jitter
        const delay = Math.min(
          initialRetryDelay * Math.pow(2, currentRetry) + Math.random() * 500,
          maxRetryDelay
        );

        setRetryCount(currentRetry + 1);

        retryTimeoutRef.current = setTimeout(() => {
          if (isMountedRef.current) {
            checkReachability(currentRetry + 1);
          }
        }, delay);
      } else {
        setIsChecking(false);
        onUnreachable?.(result.error || '연결 실패');
      }
    }
  }, [url, enabled, healthCheckPath, timeout, maxRetries, initialRetryDelay, maxRetryDelay, onReachable, onUnreachable]);

  // 초기 체크 및 URL/enabled 변경 시 재체크
  useEffect(() => {
    if (retryTimeoutRef.current) {
      clearTimeout(retryTimeoutRef.current);
    }

    if (url && enabled) {
      // 신뢰된 URL인 경우 체크 없이 바로 reachable로 설정
      if (isTrustedUrl(url)) {
        apiLogger.info('[useSafeIframe] Trusted URL, skipping reachability check:', url);
        setIsReachable(true);
        setIsChecking(false);
        setError(null);
        setRetryCount(0);
        onReachable?.();
        return;
      }

      checkReachability(0);
    } else {
      setIsReachable(false);
      setIsChecking(false);
      setError(null);
      setRetryCount(0);
    }

    return () => {
      if (retryTimeoutRef.current) {
        clearTimeout(retryTimeoutRef.current);
      }
    };
  }, [url, enabled, checkReachability, isTrustedUrl, onReachable]);

  const retry = useCallback(() => {
    if (retryTimeoutRef.current) {
      clearTimeout(retryTimeoutRef.current);
    }
    setRetryCount(0);
    checkReachability(0);
  }, [checkReachability]);

  const reset = useCallback(() => {
    if (retryTimeoutRef.current) {
      clearTimeout(retryTimeoutRef.current);
    }
    setIsReachable(false);
    setIsChecking(false);
    setError(null);
    setRetryCount(0);
  }, []);

  return {
    isReachable,
    isChecking,
    error,
    retryCount,
    retry,
    reset,
  };
}

export { isWebContainerUrl };
export default useSafeIframe;
