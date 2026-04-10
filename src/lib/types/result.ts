/**
 * Result Pattern Implementation
 * 
 * 타입 안전한 에러 처리를 위한 Result 패턴
 * 예외 대신 명시적인 성공/실패 반환값 사용
 */

export type Result<T, E = Error> = 
  | { success: true; data: T }
  | { success: false; error: E; statusCode?: number };

/**
 * API Error 클래스
 * HTTP 상태 코드와 응답 데이터를 포함한 에러 처리
 */
export class APIError extends Error {
  statusCode: number;
  response?: unknown;
  data?: unknown; // Alias for response (used by file-api error handling)

  constructor(
    message: string,
    statusCode: number,
    response?: unknown
  ) {
    super(message);
    this.name = 'APIError';
    this.statusCode = statusCode;
    this.response = response;
    this.data = response; // Set data as alias for backward compatibility
    Object.setPrototypeOf(this, APIError.prototype);
  }

  /**
   * 네트워크 에러인지 확인
   */
  isNetworkError(): boolean {
    return this.statusCode === 0;
  }

  /**
   * 클라이언트 에러인지 확인 (4xx)
   */
  isClientError(): boolean {
    return this.statusCode >= 400 && this.statusCode < 500;
  }

  /**
   * 서버 에러인지 확인 (5xx)
   */
  isServerError(): boolean {
    return this.statusCode >= 500;
  }
}

/**
 * Result 헬퍼 함수들
 */
export const Result = {
  /**
   * 성공 결과 생성
   */
  ok<T>(data: T): Result<T, never> {
    return { success: true, data };
  },

  /**
   * 실패 결과 생성
   */
  err<E>(error: E, statusCode?: number): Result<never, E> {
    return { success: false, error, statusCode };
  },

  /**
   * Result에서 데이터 추출 (성공 시)
   * 실패 시 기본값 반환
   */
  unwrapOr<T>(result: Result<T, unknown>, defaultValue: T): T {
    return result.success ? result.data : defaultValue;
  },

  /**
   * Result에서 데이터 추출 (성공 시)
   * 실패 시 예외 발생
   */
  unwrap<T>(result: Result<T, unknown>): T {
    if (result.success) {
      return result.data;
    }
    throw result.error;
  },
} as const;
