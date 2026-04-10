/**
 * HTTP Utilities - HTTP 응답 및 CORS 처리 유틸리티
 * vite-web-downloader-plugin.ts에서 추출
 * [P7-A] NCO AI 협업 모듈화
 *
 * 기능:
 * - JSON 응답 전송
 * - CORS 헤더 설정
 * - HTTP 상태 코드 처리
 * - 에러 응답 생성
 */

import type { ServerResponse, IncomingMessage } from 'http';
import { ALLOWED_ORIGINS, CORS_HEADERS, MIME_TYPES } from './constants';

// ============================================
// 타입 정의
// ============================================

export interface JsonResponse {
  success?: boolean;
  data?: unknown;
  error?: string;
  message?: string;
  [key: string]: unknown;
}

export interface CorsOptions {
  origin?: string;
  credentials?: boolean;
  methods?: string;
  headers?: string;
  maxAge?: number;
}

// ============================================
// JSON 응답 유틸리티
// ============================================

/**
 * JSON 응답 전송
 * @param res HTTP 응답 객체
 * @param data 응답 데이터
 * @param status HTTP 상태 코드 (기본값: 200)
 */
export function sendJsonResponse(
  res: ServerResponse,
  data: JsonResponse,
  status = 200
): void {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

/**
 * 성공 응답 전송
 * @param res HTTP 응답 객체
 * @param data 응답 데이터
 * @param message 성공 메시지
 */
export function sendSuccess(
  res: ServerResponse,
  data?: unknown,
  message?: string
): void {
  sendJsonResponse(res, {
    success: true,
    data,
    message,
  });
}

/**
 * 에러 응답 전송
 * @param res HTTP 응답 객체
 * @param error 에러 메시지
 * @param status HTTP 상태 코드 (기본값: 500)
 */
export function sendError(
  res: ServerResponse,
  error: string,
  status = 500
): void {
  sendJsonResponse(
    res,
    {
      success: false,
      error,
    },
    status
  );
}

/**
 * 404 Not Found 응답
 * @param res HTTP 응답 객체
 * @param message 에러 메시지
 */
export function sendNotFound(res: ServerResponse, message = 'Not found'): void {
  sendError(res, message, 404);
}

/**
 * 400 Bad Request 응답
 * @param res HTTP 응답 객체
 * @param message 에러 메시지
 */
export function sendBadRequest(
  res: ServerResponse,
  message = 'Bad request'
): void {
  sendError(res, message, 400);
}

/**
 * 429 Too Many Requests 응답
 * @param res HTTP 응답 객체
 * @param retryAfter 재시도까지 대기 시간 (초)
 */
export function sendRateLimited(
  res: ServerResponse,
  retryAfter = 60
): void {
  res.writeHead(429, {
    'Content-Type': 'application/json',
    'Retry-After': String(retryAfter),
  });
  res.end(
    JSON.stringify({
      success: false,
      error: 'Too many requests',
      retryAfter,
    })
  );
}

// ============================================
// CORS 유틸리티
// ============================================

/**
 * Origin이 허용되었는지 확인
 * @param origin 요청 Origin
 * @returns 허용 여부
 */
export function isAllowedOrigin(origin: string | undefined): boolean {
  if (!origin) return false;
  return (ALLOWED_ORIGINS as readonly string[]).includes(origin);
}

/**
 * 요청에서 허용된 Origin 가져오기
 * @param req HTTP 요청 객체
 * @returns 허용된 Origin 또는 기본값
 */
export function getCorsOrigin(req: IncomingMessage): string {
  const origin = req.headers.origin;
  if (origin && isAllowedOrigin(origin)) {
    return origin;
  }
  return ALLOWED_ORIGINS[0];
}

/**
 * CORS 헤더 설정
 * @param res HTTP 응답 객체
 * @param req HTTP 요청 객체
 * @param options CORS 옵션
 */
export function setCorsHeaders(
  res: ServerResponse,
  req: IncomingMessage,
  options: CorsOptions = {}
): void {
  const origin = options.origin || getCorsOrigin(req);

  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader(
    'Access-Control-Allow-Methods',
    options.methods || CORS_HEADERS['Access-Control-Allow-Methods']
  );
  res.setHeader(
    'Access-Control-Allow-Headers',
    options.headers || CORS_HEADERS['Access-Control-Allow-Headers']
  );
  res.setHeader(
    'Access-Control-Max-Age',
    String(options.maxAge ?? CORS_HEADERS['Access-Control-Max-Age'])
  );

  if (options.credentials !== false) {
    res.setHeader('Access-Control-Allow-Credentials', 'true');
  }
}

/**
 * CORS Preflight 응답 처리
 * @param res HTTP 응답 객체
 * @param req HTTP 요청 객체
 */
export function handleCorsPreFlight(
  res: ServerResponse,
  req: IncomingMessage
): void {
  setCorsHeaders(res, req);
  res.writeHead(204);
  res.end();
}

// ============================================
// 파일 응답 유틸리티
// ============================================

/**
 * 파일 확장자에서 MIME 타입 가져오기
 * @param filePath 파일 경로
 * @returns MIME 타입
 */
export function getMimeType(filePath: string): string {
  const ext = filePath.toLowerCase().match(/\.[^.]+$/)?.[0] || '';
  return MIME_TYPES[ext] || 'application/octet-stream';
}

/**
 * 바이너리 응답 전송
 * @param res HTTP 응답 객체
 * @param buffer 바이너리 데이터
 * @param mimeType MIME 타입
 * @param headers 추가 헤더
 */
export function sendBinaryResponse(
  res: ServerResponse,
  buffer: Buffer,
  mimeType: string,
  headers: Record<string, string> = {}
): void {
  res.writeHead(200, {
    'Content-Type': mimeType,
    'Content-Length': buffer.length,
    ...headers,
  });
  res.end(buffer);
}

/**
 * 304 Not Modified 응답
 * @param res HTTP 응답 객체
 * @param etag ETag 값
 */
export function sendNotModified(res: ServerResponse, etag?: string): void {
  const headers: Record<string, string> = {};
  if (etag) {
    headers['ETag'] = etag;
  }
  res.writeHead(304, headers);
  res.end();
}

// ============================================
// 요청 유틸리티
// ============================================

/**
 * 요청에서 클라이언트 IP 가져오기
 * @param req HTTP 요청 객체
 * @returns 클라이언트 IP 주소
 */
export function getClientIp(req: IncomingMessage): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string') {
    return forwarded.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || '127.0.0.1';
}

/**
 * 요청 바디 파싱
 * @param req HTTP 요청 객체
 * @returns 파싱된 JSON 바디
 */
export async function parseJsonBody<T = unknown>(
  req: IncomingMessage
): Promise<T> {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk.toString();
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(body) as T);
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

/**
 * 요청 URL에서 경로 파라미터 추출
 * @param url 요청 URL
 * @param pattern 패턴 (예: /api/tasks/:id)
 * @returns 파라미터 객체
 */
export function extractPathParams(
  url: string,
  pattern: string
): Record<string, string> {
  const params: Record<string, string> = {};
  const urlParts = url.split('/').filter(Boolean);
  const patternParts = pattern.split('/').filter(Boolean);

  for (let i = 0; i < patternParts.length; i++) {
    if (patternParts[i].startsWith(':')) {
      const paramName = patternParts[i].slice(1);
      params[paramName] = urlParts[i] || '';
    }
  }

  return params;
}
