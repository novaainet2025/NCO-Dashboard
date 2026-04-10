/**
 * Error Types and Codes
 * 
 * 애플리케이션 전체에서 사용하는 에러 코드 및 타입 정의
 */

export const ErrorCode = {
  NETWORK_ERROR: 'NETWORK_ERROR',
  API_ERROR: 'API_ERROR',
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  SERVER_ERROR: 'SERVER_ERROR',
  TIMEOUT: 'TIMEOUT',
  UNKNOWN: 'UNKNOWN',
} as const;

export type ErrorCode = typeof ErrorCode[keyof typeof ErrorCode];

/**
 * 애플리케이션 에러 인터페이스
 */
export interface AppError {
  code: ErrorCode;
  message: string;
  statusCode?: number;
  details?: Record<string, unknown>;
  timestamp?: string;
}

/**
 * 에러 코드별 HTTP 상태 코드 매핑
 */
export const ERROR_STATUS_MAP: Record<ErrorCode, number> = {
  [ErrorCode.NETWORK_ERROR]: 0,
  [ErrorCode.API_ERROR]: 500,
  [ErrorCode.VALIDATION_ERROR]: 400,
  [ErrorCode.UNAUTHORIZED]: 401,
  [ErrorCode.FORBIDDEN]: 403,
  [ErrorCode.NOT_FOUND]: 404,
  [ErrorCode.SERVER_ERROR]: 500,
  [ErrorCode.TIMEOUT]: 408,
  [ErrorCode.UNKNOWN]: 500,
};

/**
 * HTTP 상태 코드를 ErrorCode로 변환
 */
export function statusCodeToErrorCode(statusCode: number): ErrorCode {
  if (statusCode === 0) return ErrorCode.NETWORK_ERROR;
  if (statusCode === 401) return ErrorCode.UNAUTHORIZED;
  if (statusCode === 403) return ErrorCode.FORBIDDEN;
  if (statusCode === 404) return ErrorCode.NOT_FOUND;
  if (statusCode === 408) return ErrorCode.TIMEOUT;
  if (statusCode >= 400 && statusCode < 500) return ErrorCode.VALIDATION_ERROR;
  if (statusCode >= 500) return ErrorCode.SERVER_ERROR;
  return ErrorCode.UNKNOWN;
}
