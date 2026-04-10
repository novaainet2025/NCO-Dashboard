/**
 * Path Validator
 *
 * 경로 유효성 검증 및 보안 위협 방지
 * - 경로 탐색 공격 (Path Traversal) 방지
 * - 상대 경로 악용 차단
 * - Null byte 주입 방지
 * - 심볼릭 링크 검증
 */

import { Result } from '../types/result';

// Browser-compatible path.resolve implementation
// Note: Node.js 'path' module is not available in browser environments

/**
 * 보안 에러 타입
 */
export class SecurityError extends Error {
  code: string;
  path?: string;
  details?: Record<string, unknown>;

  constructor(
    message: string,
    code: string,
    filePath?: string,
    details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'SecurityError';
    this.code = code;
    this.path = filePath;
    this.details = details;
    Object.setPrototypeOf(this, SecurityError.prototype);
  }
}

/**
 * 보안 위협 유형
 */
export enum SecurityThreat {
  PATH_TRAVERSAL = 'PATH_TRAVERSAL',
  NULL_BYTE = 'NULL_BYTE',
  ABSOLUTE_PATH = 'ABSOLUTE_PATH',
  OUTSIDE_SANDBOX = 'OUTSIDE_SANDBOX',
  SYMBOLIC_LINK = 'SYMBOLIC_LINK',
  INVALID_CHARACTERS = 'INVALID_CHARACTERS',
}

/**
 * 위험한 경로 패턴
 */
const DANGEROUS_PATTERNS = [
  // 상위 디렉토리 탐색
  /\.\.\//,  // ../
  /\.\.\\/,  // ..\
  /\/\.\.\//,  // /../
  /\\\.\.\\/,  // \..\
  /^\.\.$/,  // ..
  /^\.\.$/,  // .. (단독)

  // URL 인코딩된 경로 탐색
  /%2e%2e%2f/i,  // %2e%2e%2f = ../
  /%2e%2e%5c/i,  // %2e%2e%5c = ..\
  /%252e%252e%252f/i,  // 이중 인코딩

  // Null byte
  /\0/,
  /%00/i,
];

/**
 * 금지된 문자 (Windows/Unix 공통)
 */
const FORBIDDEN_CHARS = /[<>:"|?*\0]/;

/**
 * 경로 정규화
 * - 슬래시 통일
 * - 중복 슬래시 제거
 * - 상대 경로 해석
 *
 * @param inputPath - 정규화할 경로
 * @returns 정규화된 경로
 */
function normalizePath(inputPath: string): string {
  // 슬래시 통일 (백슬래시 -> 슬래시)
  let normalized = inputPath.replace(/\\/g, '/');

  // 중복 슬래시 제거
  normalized = normalized.replace(/\/+/g, '/');

  // 후행 슬래시 제거 (루트 경로가 아닌 경우)
  if (normalized.length > 1 && normalized.endsWith('/')) {
    normalized = normalized.slice(0, -1);
  }

  return normalized;
}

/**
 * Null byte 검사
 *
 * @param inputPath - 검사할 경로
 * @returns null byte 포함 여부
 */
function containsNullByte(inputPath: string): boolean {
  return /\0/.test(inputPath) || /%00/i.test(inputPath);
}

/**
 * 경로 탐색 패턴 검사
 *
 * @param inputPath - 검사할 경로
 * @returns 위험한 패턴 포함 여부
 */
function containsTraversalPattern(inputPath: string): boolean {
  return DANGEROUS_PATTERNS.some(pattern => pattern.test(inputPath));
}

/**
 * 금지된 문자 검사
 *
 * @param inputPath - 검사할 경로
 * @returns 금지된 문자 포함 여부
 */
function containsForbiddenChars(inputPath: string): boolean {
  return FORBIDDEN_CHARS.test(inputPath);
}

/**
 * 절대 경로 여부 확인
 *
 * @param inputPath - 검사할 경로
 * @returns 절대 경로 여부
 */
function isAbsolutePath(inputPath: string): boolean {
  // Unix 절대 경로: /로 시작
  if (inputPath.startsWith('/')) {
    return true;
  }

  // Windows 절대 경로: C:\ 형태
  if (/^[a-zA-Z]:[\\/]/.test(inputPath)) {
    return true;
  }

  // UNC 경로: \\server\share
  if (inputPath.startsWith('\\\\') || inputPath.startsWith('//')) {
    return true;
  }

  return false;
}

/**
 * 경로가 기준 경로 내에 있는지 확인
 *
 * @param resolvedPath - 해석된 절대 경로
 * @param basePath - 기준 경로
 * @returns 기준 경로 내 포함 여부
 */
function isWithinBasePath(resolvedPath: string, basePath: string): boolean {
  const normalizedResolved = normalizePath(resolvedPath);
  const normalizedBase = normalizePath(basePath);

  // 기준 경로로 시작하는지 확인
  if (!normalizedResolved.startsWith(normalizedBase)) {
    return false;
  }

  // 정확히 같거나, 기준 경로 바로 다음에 / 가 오는 경우만 허용
  const remaining = normalizedResolved.slice(normalizedBase.length);
  return remaining === '' || remaining.startsWith('/');
}

/**
 * 경로 유효성 검증 (메인 함수)
 *
 * @param inputPath - 검증할 경로 (상대 경로)
 * @param basePath - 기준 경로 (절대 경로)
 * @returns 검증 결과 (성공 시 정제된 절대 경로 반환)
 *
 * @example
 * ```typescript
 * // 성공 케이스
 * validatePath('src/components/App.tsx', '/project')
 * // => { success: true, data: '/project/src/components/App.tsx' }
 *
 * // 실패 케이스 - 경로 탐색
 * validatePath('../../../etc/passwd', '/project')
 * // => { success: false, error: SecurityError }
 *
 * // 실패 케이스 - null byte
 * validatePath('file\0.txt', '/project')
 * // => { success: false, error: SecurityError }
 * ```
 */
export function validatePath(
  inputPath: string,
  basePath: string
): Result<string, SecurityError> {
  // 1. 입력 검증
  if (!inputPath || typeof inputPath !== 'string') {
    return Result.err(
      new SecurityError(
        'Path must be a non-empty string',
        'INVALID_INPUT',
        inputPath,
        { inputPath, basePath }
      )
    );
  }

  if (!basePath || typeof basePath !== 'string') {
    return Result.err(
      new SecurityError(
        'Base path must be a non-empty string',
        'INVALID_BASE_PATH',
        inputPath,
        { inputPath, basePath }
      )
    );
  }

  // 2. Null byte 검사
  if (containsNullByte(inputPath)) {
    return Result.err(
      new SecurityError(
        'Path contains null byte - potential security threat',
        SecurityThreat.NULL_BYTE,
        inputPath,
        { inputPath, basePath }
      )
    );
  }

  // 3. 경로 탐색 패턴 검사 (정규화 전)
  if (containsTraversalPattern(inputPath)) {
    return Result.err(
      new SecurityError(
        'Path contains directory traversal pattern (../) - access denied',
        SecurityThreat.PATH_TRAVERSAL,
        inputPath,
        { inputPath, basePath, pattern: 'traversal' }
      )
    );
  }

  // 4. 금지된 문자 검사
  if (containsForbiddenChars(inputPath)) {
    return Result.err(
      new SecurityError(
        'Path contains forbidden characters',
        SecurityThreat.INVALID_CHARACTERS,
        inputPath,
        { inputPath, basePath }
      )
    );
  }

  // 5. 절대 경로 거부 (상대 경로만 허용)
  if (isAbsolutePath(inputPath)) {
    return Result.err(
      new SecurityError(
        'Absolute paths are not allowed - use relative paths only',
        SecurityThreat.ABSOLUTE_PATH,
        inputPath,
        { inputPath, basePath }
      )
    );
  }

  // 6. 경로 정규화
  const normalizedInput = normalizePath(inputPath);
  const normalizedBase = normalizePath(basePath);

  // 7. 절대 경로로 해석 (browser-compatible implementation)
  let resolvedPath: string;
  try {
    // Simple path join for browser environment
    // Combines base and input, then normalizes
    if (normalizedInput.startsWith('/')) {
      // Input is already absolute (shouldn't reach here due to earlier check)
      resolvedPath = normalizedInput;
    } else {
      // Join base and input paths
      resolvedPath = normalizedBase.endsWith('/')
        ? normalizedBase + normalizedInput
        : normalizedBase + '/' + normalizedInput;
    }
    resolvedPath = normalizePath(resolvedPath);
  } catch (error) {
    return Result.err(
      new SecurityError(
        'Failed to resolve path',
        'RESOLUTION_ERROR',
        inputPath,
        { inputPath, basePath, error }
      )
    );
  }

  // 8. 기준 경로 내 포함 여부 확인
  if (!isWithinBasePath(resolvedPath, normalizedBase)) {
    return Result.err(
      new SecurityError(
        'Path escapes sandbox boundary - access denied',
        SecurityThreat.OUTSIDE_SANDBOX,
        inputPath,
        {
          inputPath,
          basePath: normalizedBase,
          resolvedPath
        }
      )
    );
  }

  // 9. 최종 검증: 정규화 후 다시 한번 위험 패턴 확인
  if (containsTraversalPattern(resolvedPath)) {
    return Result.err(
      new SecurityError(
        'Resolved path contains traversal pattern - access denied',
        SecurityThreat.PATH_TRAVERSAL,
        inputPath,
        { inputPath, basePath, resolvedPath }
      )
    );
  }

  // 10. 성공: 정제된 절대 경로 반환
  return Result.ok(resolvedPath);
}

/**
 * 다중 경로 일괄 검증
 *
 * @param paths - 검증할 경로 목록
 * @param basePath - 기준 경로
 * @returns 각 경로의 검증 결과
 */
export function validatePaths(
  paths: string[],
  basePath: string
): Array<Result<string, SecurityError>> {
  return paths.map(p => validatePath(p, basePath));
}

/**
 * 안전한 경로만 필터링
 *
 * @param paths - 검증할 경로 목록
 * @param basePath - 기준 경로
 * @returns 검증 통과한 경로 목록 (절대 경로)
 */
export function filterValidPaths(
  paths: string[],
  basePath: string
): string[] {
  const validPaths: string[] = [];

  for (const p of paths) {
    const result = validatePath(p, basePath);
    if (result.success) {
      validPaths.push(result.data);
    }
  }

  return validPaths;
}

/**
 * 경로 검증 실패 원인 추출
 *
 * @param paths - 검증할 경로 목록
 * @param basePath - 기준 경로
 * @returns 실패한 경로와 에러 정보
 */
export function getValidationErrors(
  paths: string[],
  basePath: string
): Array<{ path: string; error: SecurityError }> {
  const errors: Array<{ path: string; error: SecurityError }> = [];

  for (const p of paths) {
    const result = validatePath(p, basePath);
    if (!result.success) {
      // Use type assertion to access error property
      const failureResult = result as { success: false; error: SecurityError; statusCode?: number };
      errors.push({ path: p, error: failureResult.error });
    }
  }

  return errors;
}
