/**
 * Web Downloader Validation Utilities
 * vite-web-downloader-plugin.ts에서 추출된 검증 유틸리티
 * [P5-B] NCO AI 협업 모듈화
 */

import * as path from 'path';
import * as fs from 'fs/promises';
import { TASK_ID_REGEX, DANGEROUS_FILENAME_PATTERNS } from './constants';

// ============================================
// 입력 검증 유틸리티 함수들
// [SECURITY] XSS 경로 검증 강화
// ============================================

/**
 * 태스크 ID 검증
 * - alphanumeric + hyphen/underscore
 * - 최소 10자, 최대 64자
 */
export function isValidTaskId(taskId: string | null | undefined): taskId is string {
  if (!taskId || typeof taskId !== 'string') return false;
  return TASK_ID_REGEX.test(taskId);
}

/**
 * 파일명 검증 - 경로 순회 공격 방지
 * - URL 인코딩 우회 방지 (이중 디코딩 후 검증)
 * - 위험한 패턴 차단 (.., 절대 경로, Windows 금지 문자 등)
 */
export function isValidFileName(fileName: string | null | undefined): fileName is string {
  if (!fileName || typeof fileName !== 'string') return false;

  // URL 인코딩 우회 방지: 이중 디코딩 후 검증
  let decoded = fileName;
  try {
    decoded = decodeURIComponent(fileName);
    // 이중 인코딩 검출
    if (decoded !== fileName && decoded.includes('%')) {
      decoded = decodeURIComponent(decoded);
    }
  } catch {
    /* 디코딩 실패는 무시 */
  }

  // 경로 순회 패턴 차단
  return !DANGEROUS_FILENAME_PATTERNS.some(pattern => pattern.test(decoded));
}

/**
 * 경로 검증 - 허용된 디렉토리 내부인지 확인
 * - realpath 기반으로 심볼릭 링크 해석
 * - 파일이 없으면 부모 디렉토리로 확인
 */
export async function isPathWithinDirectory(
  targetPath: string,
  baseDir: string
): Promise<boolean> {
  try {
    const realTarget = await fs.realpath(targetPath);
    const realBase = await fs.realpath(baseDir);
    return realTarget.startsWith(realBase + path.sep) || realTarget === realBase;
  } catch {
    // 파일이 없으면 부모 디렉토리로 확인
    const parentDir = path.dirname(targetPath);
    try {
      const realParent = await fs.realpath(parentDir);
      const realBase = await fs.realpath(baseDir);
      return realParent.startsWith(realBase + path.sep) || realParent === realBase;
    } catch {
      return false;
    }
  }
}

/**
 * URL 검증 - 안전한 URL인지 확인
 * - http/https 프로토콜만 허용
 * - 유효한 URL 형식인지 확인
 */
export function isValidUrl(urlString: string | null | undefined): urlString is string {
  if (!urlString || typeof urlString !== 'string') return false;
  try {
    const url = new URL(urlString);
    // http/https만 허용
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * 포트 번호 검증
 * - 유효한 범위: 1-65535
 * - 숫자 타입 확인
 */
export function isValidPort(port: unknown): port is number {
  return typeof port === 'number' && port >= 1 && port <= 65535 && Number.isInteger(port);
}

/**
 * 깊이 검증
 * - 다운로드 maxDepth 등에 사용
 * - 유효한 범위: 0-10
 */
export function isValidDepth(depth: unknown): depth is number {
  return typeof depth === 'number' && depth >= 0 && depth <= 10 && Number.isInteger(depth);
}

/**
 * 동시성 수 검증
 * - maxConcurrency에 사용
 * - 유효한 범위: 1-20
 */
export function isValidConcurrency(concurrency: unknown): concurrency is number {
  return (
    typeof concurrency === 'number' &&
    concurrency >= 1 &&
    concurrency <= 20 &&
    Number.isInteger(concurrency)
  );
}

/**
 * 타임아웃 검증
 * - 밀리초 단위
 * - 유효한 범위: 1000-300000 (1초-5분)
 */
export function isValidTimeout(timeout: unknown): timeout is number {
  return (
    typeof timeout === 'number' &&
    timeout >= 1000 &&
    timeout <= 300000 &&
    Number.isInteger(timeout)
  );
}

// ============================================
// 문자열 유틸리티
// ============================================

/**
 * 안전하게 JSON 파싱
 * - 실패 시 기본값 반환
 */
export function safeJsonParse<T>(jsonString: string, defaultValue: T): T {
  try {
    return JSON.parse(jsonString) as T;
  } catch {
    return defaultValue;
  }
}

/**
 * HTML 특수문자 이스케이프
 * - XSS 방지용
 */
export function escapeHtml(text: string): string {
  const htmlEscapes: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  };
  return text.replace(/[&<>"']/g, (char) => htmlEscapes[char] || char);
}

/**
 * 경로 정규화
 * - Windows/Unix 경로 통일
 * - 중복 슬래시 제거
 */
export function normalizePath(filePath: string): string {
  return filePath.replace(/\\/g, '/').replace(/\/+/g, '/');
}
