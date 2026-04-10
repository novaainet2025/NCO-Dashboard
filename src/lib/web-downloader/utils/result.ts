import { systemLogger } from '../../logger';
/**
 * Result Pattern - 타입 안전한 에러 핸들링
 *
 * try-catch 대신 Result 타입으로 성공/실패를 명시적으로 처리
 * 함수형 프로그래밍 스타일의 에러 핸들링
 */

// ============================================
// Result Type Definition
// ============================================

export type Result<T, E = Error> =
  | { success: true; data: T; error?: never }
  | { success: false; data?: never; error: E };

// ============================================
// Result Constructors
// ============================================

/**
 * 성공 Result 생성
 */
export function ok<T>(data: T): Result<T, never> {
  return { success: true, data };
}

/**
 * 실패 Result 생성
 */
export function err<E>(error: E): Result<never, E> {
  return { success: false, error };
}

// ============================================
// Result Utilities
// ============================================

/**
 * Result가 성공인지 확인 (타입 가드)
 */
export function isOk<T, E>(result: Result<T, E>): result is { success: true; data: T } {
  return result.success === true;
}

/**
 * Result가 실패인지 확인 (타입 가드)
 */
export function isErr<T, E>(result: Result<T, E>): result is { success: false; error: E } {
  return result.success === false;
}

/**
 * Result에서 데이터 추출 (실패 시 기본값)
 */
export function unwrapOr<T, E>(result: Result<T, E>, defaultValue: T): T {
  return isOk(result) ? result.data : defaultValue;
}

/**
 * Result에서 데이터 추출 (실패 시 예외)
 */
export function unwrap<T, E>(result: Result<T, E>): T {
  if (isOk(result)) {
    return result.data;
  }
  throw result.error;
}

/**
 * Result 값 변환 (map)
 */
export function map<T, U, E>(
  result: Result<T, E>,
  fn: (data: T) => U
): Result<U, E> {
  if (isOk(result)) {
    return ok(fn(result.data));
  }
  return result;
}

/**
 * Result 에러 변환 (mapErr)
 */
export function mapErr<T, E, F>(
  result: Result<T, E>,
  fn: (error: E) => F
): Result<T, F> {
  if (isErr(result)) {
    return err(fn(result.error));
  }
  return result;
}

/**
 * Result 체이닝 (flatMap/andThen)
 */
export function flatMap<T, U, E>(
  result: Result<T, E>,
  fn: (data: T) => Result<U, E>
): Result<U, E> {
  if (isOk(result)) {
    return fn(result.data);
  }
  return result;
}

// ============================================
// Async Result Utilities
// ============================================

/**
 * Promise를 Result로 변환
 */
export async function fromPromise<T>(promise: Promise<T>): Promise<Result<T, Error>> {
  try {
    const data = await promise;
    return ok(data);
  } catch (error) {
    return err(error instanceof Error ? error : new Error(String(error)));
  }
}

/**
 * 여러 Result를 하나로 합치기 (모든 성공 시에만 성공)
 */
export function combine<T, E>(results: Result<T, E>[]): Result<T[], E> {
  const data: T[] = [];

  for (const result of results) {
    if (isErr(result)) {
      return result;
    }
    data.push(result.data);
  }

  return ok(data);
}

/**
 * try-catch를 Result로 래핑
 */
export function tryCatch<T>(fn: () => T): Result<T, Error> {
  try {
    return ok(fn());
  } catch (error) {
    return err(error instanceof Error ? error : new Error(String(error)));
  }
}

/**
 * async try-catch를 Result로 래핑
 */
export async function tryCatchAsync<T>(fn: () => Promise<T>): Promise<Result<T, Error>> {
  try {
    return ok(await fn());
  } catch (error) {
    return err(error instanceof Error ? error : new Error(String(error)));
  }
}

// ============================================
// Result Pattern for API Calls
// ============================================

export interface ApiError {
  code: string;
  message: string;
  status?: number;
  details?: unknown;
}

/**
 * API 에러 생성 헬퍼
 */
export function apiError(
  code: string,
  message: string,
  status?: number,
  details?: unknown
): ApiError {
  return { code, message, status, details };
}

/**
 * fetch 호출을 Result로 래핑
 */
export async function fetchResult<T>(
  url: string,
  options?: RequestInit
): Promise<Result<T, ApiError>> {
  try {
    const response = await fetch(url, options);

    if (!response.ok) {
      const errorBody = await response.text().catch(() => '');
      return err(
        apiError(
          'HTTP_ERROR',
          `HTTP ${response.status}: ${response.statusText}`,
          response.status,
          errorBody
        )
      );
    }

    const data = await response.json();
    return ok(data as T);
  } catch (error) {
    return err(
      apiError(
        'NETWORK_ERROR',
        error instanceof Error ? error.message : 'Network request failed'
      )
    );
  }
}

// ============================================
// Result Logging
// ============================================

/**
 * Result 로깅 (디버깅용)
 */
export function logResult<T, E>(
  result: Result<T, E>,
  tag: string = 'Result'
): Result<T, E> {
  if (isOk(result)) {
    systemLogger.info(`[${tag}] Success:`, result.data);
  } else {
    systemLogger.error(`[${tag}] Error:`, result.error);
  }
  return result;
}

// ============================================
// Export
// ============================================

export default {
  ok,
  err,
  isOk,
  isErr,
  unwrap,
  unwrapOr,
  map,
  mapErr,
  flatMap,
  fromPromise,
  combine,
  tryCatch,
  tryCatchAsync,
  fetchResult,
  apiError,
  logResult,
};
