/**
import { Map } from 'lucide-react';

import { systemLogger } from '../logger';
 * Retry Manager - 지수 백오프 재시도 로직
 * Python 다운로더의 재시도 패턴을 TypeScript로 이식
 */

export interface RetryConfig {
  /** 최대 재시도 횟수 (기본: 3) */
  maxRetries: number;
  /** 기본 지연 시간 (ms, 기본: 1000) */
  baseDelay: number;
  /** 최대 지연 시간 (ms, 기본: 32000) */
  maxDelay: number;
  /** 지수 백오프 베이스 (기본: 2, 즉 2^n초) */
  exponentialBase: number;
  /** 재시도 가능한 HTTP 상태 코드 */
  retryableStatusCodes: number[];
  /** 재시도 가능한 에러 타입 */
  retryableErrors: string[];
  /** 진행 상황 콜백 */
  onRetry?: (attempt: number, error: Error, delay: number) => void;
}

export interface RetryAttempt {
  /** 시도 횟수 */
  attempt: number;
  /** 에러 메시지 */
  error: string;
  /** 대기 시간 (ms) */
  delay: number;
  /** 시도 시간 */
  timestamp: Date;
}

export interface RetryResult<T> {
  /** 성공 여부 */
  success: boolean;
  /** 성공시 결과 데이터 */
  data?: T;
  /** 총 시도 횟수 */
  attempts: number;
  /** 총 소요 시간 (ms) */
  totalTime: number;
  /** 각 시도별 에러 정보 */
  errors: RetryAttempt[];
  /** 마지막 에러 */
  lastError?: Error;
}

const DEFAULT_CONFIG: RetryConfig = {
  maxRetries: 3,
  baseDelay: 1000,
  maxDelay: 32000,
  exponentialBase: 2,
  retryableStatusCodes: [408, 429, 500, 502, 503, 504],
  retryableErrors: [
    'ECONNRESET',
    'ETIMEDOUT',
    'ECONNREFUSED',
    'EPIPE',
    'ENOTFOUND',
    'ENETUNREACH',
    'EAI_AGAIN',
    'FETCH_ERROR',
    'AbortError',
    'TimeoutError',
  ],
};

/**
 * HTTP 에러 클래스
 */
export class HttpError extends Error {
  constructor(
    message: string,
    public statusCode: number,
    public url: string
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

/**
 * Retry Manager
 * 지수 백오프를 사용한 재시도 로직 관리
 */
export class RetryManager {
  private config: RetryConfig;

  constructor(config: Partial<RetryConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * 지연 시간 계산 (지수 백오프)
   * Python: await asyncio.sleep(2 ** retries)
   */
  getDelay(attempt: number): number {
    const delay = this.config.baseDelay * Math.pow(this.config.exponentialBase, attempt);
    return Math.min(delay, this.config.maxDelay);
  }

  /**
   * 에러가 재시도 가능한지 확인
   */
  isRetryable(error: Error): boolean {
    // HTTP 상태 코드 확인
    if (error instanceof HttpError) {
      return this.config.retryableStatusCodes.includes(error.statusCode);
    }

    // 에러 타입 확인
    const errorName = error.name || '';
    const errorMessage = error.message || '';

    return this.config.retryableErrors.some(
      (retryableError) =>
        errorName.includes(retryableError) || errorMessage.includes(retryableError)
    );
  }

  /**
   * 지연 대기
   */
  private async sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * 재시도 로직으로 함수 실행
   * Python의 while retries <= 3 패턴 이식
   */
  async executeWithRetry<T>(fn: () => Promise<T>, taskName?: string): Promise<RetryResult<T>> {
    const startTime = Date.now();
    const errors: RetryAttempt[] = [];
    let lastError: Error | undefined;
    let attempt = 0;

    while (attempt <= this.config.maxRetries) {
      try {
        const data = await fn();
        return {
          success: true,
          data,
          attempts: attempt + 1,
          totalTime: Date.now() - startTime,
          errors,
        };
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        const delay = this.getDelay(attempt);

        errors.push({
          attempt: attempt + 1,
          error: lastError.message,
          delay,
          timestamp: new Date(),
        });

        // 재시도 가능 여부 확인
        if (!this.isRetryable(lastError)) {
          systemLogger.error(
            `[RetryManager] ${taskName || 'Task'} failed with non-retryable error:`,
            lastError.message
          );
          break;
        }

        // 마지막 시도였으면 종료
        if (attempt >= this.config.maxRetries) {
          systemLogger.error(
            `[RetryManager] ${taskName || 'Task'} failed after ${attempt + 1} attempts`
          );
          break;
        }

        // 재시도 콜백 호출
        this.config.onRetry?.(attempt + 1, lastError, delay);

        systemLogger.warn(
          `[RetryManager] ${taskName || 'Task'} attempt ${attempt + 1} failed. ` +
            `Retrying in ${delay}ms... Error: ${lastError.message}`
        );

        // 지수 백오프 대기
        await this.sleep(delay);
        attempt++;
      }
    }

    return {
      success: false,
      attempts: attempt + 1,
      totalTime: Date.now() - startTime,
      errors,
      lastError,
    };
  }

  /**
   * fetch를 재시도 로직으로 래핑
   */
  async fetchWithRetry(
    url: string,
    options: RequestInit = {},
    taskName?: string
  ): Promise<RetryResult<Response>> {
    return this.executeWithRetry(
      async () => {
        const response = await fetch(url, {
          ...options,
          signal: options.signal || AbortSignal.timeout(30000),
        });

        if (!response.ok) {
          throw new HttpError(
            `HTTP ${response.status}: ${response.statusText}`,
            response.status,
            url
          );
        }

        return response;
      },
      taskName || `Fetch ${url}`
    );
  }

  /**
   * 여러 URL을 병렬로 다운로드 (세마포어 제어)
   */
  async downloadAllWithRetry<T>(
    tasks: Array<{ url: string; fn: () => Promise<T> }>,
    concurrency: number = 5
  ): Promise<Map<string, RetryResult<T>>> {
    const results = new Map<string, RetryResult<T>>();
    const semaphore = new Semaphore(concurrency);

    await Promise.all(
      tasks.map(async ({ url, fn }) => {
        await semaphore.acquire();
        try {
          const result = await this.executeWithRetry(fn, `Download ${url}`);
          results.set(url, result);
        } finally {
          semaphore.release();
        }
      })
    );

    return results;
  }

  /**
   * 설정 업데이트
   */
  updateConfig(config: Partial<RetryConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * 현재 설정 조회
   */
  getConfig(): RetryConfig {
    return { ...this.config };
  }
}

/**
 * Semaphore - 동시성 제어
 * Python의 asyncio.Semaphore 이식
 */
class Semaphore {
  private permits: number;
  private waitQueue: Array<() => void> = [];

  constructor(permits: number) {
    this.permits = permits;
  }

  async acquire(): Promise<void> {
    if (this.permits > 0) {
      this.permits--;
      return;
    }

    return new Promise<void>((resolve) => {
      this.waitQueue.push(resolve);
    });
  }

  release(): void {
    const next = this.waitQueue.shift();
    if (next) {
      next();
    } else {
      this.permits++;
    }
  }
}

/**
 * 기본 RetryManager 인스턴스 생성 헬퍼
 */
export function createRetryManager(config?: Partial<RetryConfig>): RetryManager {
  return new RetryManager(config);
}

/**
 * 단일 함수 재시도 실행 헬퍼
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  config?: Partial<RetryConfig>,
  taskName?: string
): Promise<RetryResult<T>> {
  const manager = new RetryManager(config);
  return manager.executeWithRetry(fn, taskName);
}

export { Semaphore };
