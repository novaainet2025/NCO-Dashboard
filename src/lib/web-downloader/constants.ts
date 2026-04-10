/**
import { Framer, Server } from 'lucide-react';

 * Web Downloader Constants
 * vite-web-downloader-plugin.ts에서 추출된 상수 모음
 * [P5-A] NCO AI 협업 모듈화
 */

import * as path from 'path';
import type { ErrorCategory } from './types';

// ============================================
// 경로 상수
// ============================================

/** 다운로드 태스크 저장 파일 경로 */
export const STORAGE_FILE = path.join(process.cwd(), '.nco-workspace', 'web-downloader-tasks.json');

/** 다운로드 파일 저장 디렉토리 */
export const DOWNLOADS_DIR = path.join(process.cwd(), 'downloads');

// ============================================
// 도메인 상수
// ============================================

/** Framer 관련 도메인 목록 */
export const FRAMER_DOMAINS = ['framer.website', 'framer.com', 'framer.ai', 'framer.media'] as const;

/** Webflow 관련 도메인 목록 */
export const WEBFLOW_DOMAINS = ['webflow.io', 'webflow.com'] as const;

/** Framer 도메인 JSON 문자열 (인라인 스크립트용) */
export const FRAMER_DOMAINS_JSON = JSON.stringify([...FRAMER_DOMAINS]);

/** Webflow 도메인 JSON 문자열 (인라인 스크립트용) */
export const WEBFLOW_DOMAINS_JSON = JSON.stringify([...WEBFLOW_DOMAINS]);

// ============================================
// Rate Limiting 설정
// ============================================

/** Rate Limiting 설정 */
export const RATE_LIMIT_CONFIG = {
  /** 분당 최대 요청 수 */
  maxRequests: 20,
  /** 윈도우 기간 (1분) */
  windowMs: 60 * 1000,
  /** 정리 주기 (5분) */
  cleanupInterval: 5 * 60 * 1000,
} as const;

// ============================================
// 입력 검증 상수
// ============================================

/** 태스크 ID 검증 정규식 (10-64자, 영숫자와 _-만 허용) */
export const TASK_ID_REGEX = /^[a-zA-Z0-9_-]{10,64}$/;

/** 위험한 파일명 패턴 목록 */
/* eslint-disable no-control-regex */
export const DANGEROUS_FILENAME_PATTERNS = [
  /\.\./,           // 상위 디렉토리 이동
  /^[/\\]/,         // 절대 경로
  /[<>:"|?*]/,      // Windows 금지 문자
  /\x00/,           // Null byte
  /^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/i, // Windows 예약 이름
] as const;
/* eslint-enable no-control-regex */

// ============================================
// 에러 분류 상수
// ============================================

/** HTTP 상태 코드별 에러 분류 */
export const ERROR_CLASSIFICATION: Record<number, {
  category: ErrorCategory;
  retryable: boolean;
  action: string
}> = {
  // 4xx Client Errors
  400: { category: 'permanent', retryable: false, action: '요청 형식을 확인하세요' },
  401: { category: 'permanent', retryable: false, action: '인증 정보를 확인하세요' },
  403: { category: 'permanent', retryable: false, action: '접근 권한이 없습니다' },
  404: { category: 'permanent', retryable: false, action: 'URL이 존재하지 않습니다' },
  405: { category: 'permanent', retryable: false, action: '허용되지 않는 HTTP 메서드입니다' },
  408: { category: 'transient', retryable: true, action: '요청 시간 초과, 재시도 가능' },
  410: { category: 'permanent', retryable: false, action: '리소스가 영구 삭제되었습니다' },
  429: { category: 'transient', retryable: true, action: 'Rate limit 초과, 잠시 후 재시도' },

  // 5xx Server Errors
  500: { category: 'transient', retryable: true, action: '서버 내부 오류, 재시도 가능' },
  502: { category: 'transient', retryable: true, action: '게이트웨이 오류, 재시도 가능' },
  503: { category: 'transient', retryable: true, action: '서비스 일시 중단, 재시도 가능' },
  504: { category: 'transient', retryable: true, action: '게이트웨이 시간 초과, 재시도 가능' },
} as const;

// ============================================
// 기본 옵션 상수
// ============================================

/** 다운로드 기본 옵션 */
export const DEFAULT_DOWNLOAD_OPTIONS = {
  maxDepth: 2,
  maxConcurrency: 5,
  timeout: 30000,
  comparisonThreshold: 0.01,
  enableVisualComparison: false,
} as const;

/** 뷰포트 기본 크기 */
export const DEFAULT_VIEWPORT = {
  width: 1920,
  height: 1080,
} as const;

// ============================================
// MIME 타입 매핑
// ============================================

/** 확장자별 MIME 타입 매핑 */
export const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.eot': 'application/vnd.ms-fontobject',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
} as const;

// ============================================
// CORS 설정
// ============================================

/** 허용된 CORS Origin 목록 */
export const ALLOWED_ORIGINS = [
  'http://localhost:6260',
  'http://127.0.0.1:6260',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
] as const;

/** CORS 헤더 설정 */
export const CORS_HEADERS = {
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
  'Access-Control-Max-Age': '86400',
} as const;
