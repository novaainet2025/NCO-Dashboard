/**
 * Sandbox Boundary Enforcement
 *
 * 샌드박스 경계 강제 및 프로젝트 디렉토리 외부 접근 방지
 * - 샌드박스 루트 관리
 * - 경로 포함 여부 확인
 * - 보안 위반 로깅
 */

import { SecurityError, SecurityThreat } from './path-validator';

/**
 * 샌드박스 설정 키 (localStorage)
 */
const SANDBOX_ROOT_KEY = 'nco_dashboard_sandbox_root';

/**
 * 기본 샌드박스 루트 (폴백)
 * Note: Browser environment - use window.location or fallback
 */
const DEFAULT_SANDBOX_ROOT = typeof window !== 'undefined'
  ? (window.location.pathname.split('/').slice(0, -1).join('/') || '/')
  : '/';

/**
 * 보안 위반 로그 엔트리
 */
export interface SecurityViolation {
  timestamp: string;
  threat: SecurityThreat;
  attemptedPath: string;
  sandboxRoot: string;
  resolvedPath?: string;
  message: string;
  blocked: boolean;
}

/**
 * 보안 위반 로그 (메모리 저장)
 */
const securityViolations: SecurityViolation[] = [];

/**
 * 최대 로그 보관 개수
 */
const MAX_VIOLATION_LOGS = 1000;

/**
 * 경로 정규화 (슬래시 통일)
 */
function normalizePath(path: string): string {
  return path.replace(/\\/g, '/').replace(/\/+/g, '/');
}

/**
 * 샌드박스 루트 경로 가져오기
 *
 * @returns 샌드박스 루트 절대 경로
 *
 * @example
 * ```typescript
 * const root = getSandboxRoot();
 * // => '/home/user/projects/nco-dashboard'
 * ```
 */
export function getSandboxRoot(): string {
  // 1. 브라우저 환경: localStorage 시도
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const stored = window.localStorage.getItem(SANDBOX_ROOT_KEY);
      if (stored && typeof stored === 'string') {
        return normalizePath(stored);
      }
    } catch (error) {
      console.warn('Failed to read sandbox root from localStorage:', error);
    }
  }

  // 2. Node.js 환경: 환경변수 시도
  if (typeof process !== 'undefined' && process.env) {
    const envRoot = process.env.NCO_SANDBOX_ROOT || process.env.PROJECT_ROOT;
    if (envRoot) {
      return normalizePath(envRoot);
    }
  }

  // 3. 폴백: 현재 작업 디렉토리 또는 기본값
  return normalizePath(DEFAULT_SANDBOX_ROOT);
}

/**
 * 샌드박스 루트 경로 설정
 *
 * @param path - 설정할 샌드박스 루트 경로 (절대 경로)
 *
 * @example
 * ```typescript
 * setSandboxRoot('/home/user/projects/nco-dashboard');
 * ```
 */
export function setSandboxRoot(path: string): void {
  const normalized = normalizePath(path);

  // 1. 입력 검증
  if (!normalized || normalized.length === 0) {
    throw new SecurityError(
      'Sandbox root must be a non-empty path',
      'INVALID_SANDBOX_ROOT',
      path
    );
  }

  // 2. 절대 경로 확인
  if (!normalized.startsWith('/') && !/^[a-zA-Z]:\//.test(normalized)) {
    throw new SecurityError(
      'Sandbox root must be an absolute path',
      'INVALID_SANDBOX_ROOT',
      path
    );
  }

  // 3. 브라우저 환경: localStorage 저장
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(SANDBOX_ROOT_KEY, normalized);
    } catch (error) {
      console.error('Failed to save sandbox root to localStorage:', error);
    }
  }

  // 4. Node.js 환경: 환경변수 설정
  if (typeof process !== 'undefined' && process.env) {
    process.env.NCO_SANDBOX_ROOT = normalized;
  }

  console.info(`Sandbox root set to: ${normalized}`);
}

/**
 * 샌드박스 루트 초기화 (기본값으로 재설정)
 */
export function resetSandboxRoot(): void {
  // 1. localStorage 제거
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(SANDBOX_ROOT_KEY);
    } catch (error) {
      console.error('Failed to remove sandbox root from localStorage:', error);
    }
  }

  // 2. 환경변수 제거
  if (typeof process !== 'undefined' && process.env) {
    delete process.env.NCO_SANDBOX_ROOT;
  }

  console.info('Sandbox root reset to default');
}

/**
 * 경로가 샌드박스 내에 있는지 확인
 *
 * @param path - 확인할 경로 (절대 경로)
 * @param sandboxRoot - 샌드박스 루트 (생략 시 자동 조회)
 * @returns 샌드박스 내 포함 여부
 *
 * @example
 * ```typescript
 * // 허용되는 경로
 * isWithinSandbox('/project/src/App.tsx', '/project')
 * // => true
 *
 * // 차단되는 경로
 * isWithinSandbox('/etc/passwd', '/project')
 * // => false
 *
 * isWithinSandbox('/project/../etc/passwd', '/project')
 * // => false
 * ```
 */
export function isWithinSandbox(
  path: string,
  sandboxRoot?: string
): boolean {
  const root = sandboxRoot ? normalizePath(sandboxRoot) : getSandboxRoot();
  const normalizedPath = normalizePath(path);

  // 1. 경로가 샌드박스 루트로 시작하는지 확인
  if (!normalizedPath.startsWith(root)) {
    return false;
  }

  // 2. 정확히 같거나, 루트 바로 다음에 / 가 오는 경우만 허용
  const remaining = normalizedPath.slice(root.length);
  return remaining === '' || remaining.startsWith('/');
}

/**
 * 샌드박스 경계 강제 (검증 + 예외 발생)
 *
 * @param path - 확인할 경로 (절대 경로)
 * @param sandboxRoot - 샌드박스 루트 (생략 시 자동 조회)
 * @throws {SecurityError} 샌드박스 외부 경로인 경우
 *
 * @example
 * ```typescript
 * try {
 *   enforceSandbox('/project/src/App.tsx');
 *   // 통과 - 정상 진행
 * } catch (error) {
 *   // 차단 - 보안 위반
 * }
 * ```
 */
export function enforceSandbox(
  path: string,
  sandboxRoot?: string
): void {
  const root = sandboxRoot ? normalizePath(sandboxRoot) : getSandboxRoot();
  const normalizedPath = normalizePath(path);

  if (!isWithinSandbox(normalizedPath, root)) {
    // 보안 위반 로깅
    logSecurityViolation({
      timestamp: new Date().toISOString(),
      threat: SecurityThreat.OUTSIDE_SANDBOX,
      attemptedPath: path,
      sandboxRoot: root,
      resolvedPath: normalizedPath,
      message: `Attempted to access path outside sandbox: ${path}`,
      blocked: true,
    });

    throw new SecurityError(
      `Access denied - path outside sandbox boundary: ${path}`,
      SecurityThreat.OUTSIDE_SANDBOX,
      path,
      {
        attemptedPath: path,
        sandboxRoot: root,
        resolvedPath: normalizedPath,
      }
    );
  }
}

/**
 * 다중 경로 샌드박스 검증
 *
 * @param paths - 확인할 경로 목록
 * @param sandboxRoot - 샌드박스 루트 (생략 시 자동 조회)
 * @returns 모든 경로가 샌드박스 내에 있는지 여부
 */
export function areAllWithinSandbox(
  paths: string[],
  sandboxRoot?: string
): boolean {
  const root = sandboxRoot ? normalizePath(sandboxRoot) : getSandboxRoot();
  return paths.every(path => isWithinSandbox(path, root));
}

/**
 * 샌드박스 내 경로만 필터링
 *
 * @param paths - 필터링할 경로 목록
 * @param sandboxRoot - 샌드박스 루트 (생략 시 자동 조회)
 * @returns 샌드박스 내 경로 목록
 */
export function filterSandboxedPaths(
  paths: string[],
  sandboxRoot?: string
): string[] {
  const root = sandboxRoot ? normalizePath(sandboxRoot) : getSandboxRoot();
  return paths.filter(path => isWithinSandbox(path, root));
}

/**
 * 보안 위반 로깅
 *
 * @param violation - 보안 위반 정보
 */
export function logSecurityViolation(violation: SecurityViolation): void {
  // 1. 메모리 저장
  securityViolations.push(violation);

  // 2. 최대 로그 개수 초과 시 오래된 로그 제거
  if (securityViolations.length > MAX_VIOLATION_LOGS) {
    securityViolations.shift();
  }

  // 3. 콘솔 경고
  console.warn('[SECURITY VIOLATION]', {
    timestamp: violation.timestamp,
    threat: violation.threat,
    path: violation.attemptedPath,
    sandbox: violation.sandboxRoot,
    message: violation.message,
  });

  // 4. 프로덕션 환경: 외부 로깅 서비스 전송 (선택사항)
  if (
    typeof process !== 'undefined' &&
    process.env.NODE_ENV === 'production'
  ) {
    // TODO: 외부 보안 모니터링 서비스로 전송
    // Example: sendToSecurityMonitoring(violation);
  }
}

/**
 * 보안 위반 로그 조회
 *
 * @param limit - 최대 반환 개수 (기본: 100)
 * @returns 최근 보안 위반 로그
 */
export function getSecurityViolations(limit: number = 100): SecurityViolation[] {
  return securityViolations.slice(-limit);
}

/**
 * 보안 위반 로그 초기화
 */
export function clearSecurityViolations(): void {
  securityViolations.length = 0;
  console.info('Security violation logs cleared');
}

/**
 * 보안 위반 통계
 */
export interface SecurityStats {
  totalViolations: number;
  violationsByThreat: Record<SecurityThreat, number>;
  recentViolations: SecurityViolation[];
  mostAttemptedPaths: Array<{ path: string; count: number }>;
}

/**
 * 보안 위반 통계 조회
 *
 * @param recentLimit - 최근 로그 반환 개수 (기본: 10)
 * @returns 보안 위반 통계
 */
export function getSecurityStats(recentLimit: number = 10): SecurityStats {
  // 위협 유형별 집계
  const violationsByThreat: Record<string, number> = {};
  const pathCounts: Record<string, number> = {};

  for (const violation of securityViolations) {
    // 위협 유형별 카운트
    violationsByThreat[violation.threat] =
      (violationsByThreat[violation.threat] || 0) + 1;

    // 경로별 카운트
    pathCounts[violation.attemptedPath] =
      (pathCounts[violation.attemptedPath] || 0) + 1;
  }

  // 가장 많이 시도된 경로 정렬
  const mostAttemptedPaths = Object.entries(pathCounts)
    .map(([path, count]) => ({ path, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  return {
    totalViolations: securityViolations.length,
    violationsByThreat: violationsByThreat as Record<SecurityThreat, number>,
    recentViolations: securityViolations.slice(-recentLimit),
    mostAttemptedPaths,
  };
}

/**
 * 샌드박스 상태 정보
 */
export interface SandboxStatus {
  root: string;
  isConfigured: boolean;
  source: 'localStorage' | 'environment' | 'default';
  violations: number;
}

/**
 * 샌드박스 상태 조회
 *
 * @returns 샌드박스 설정 상태
 */
export function getSandboxStatus(): SandboxStatus {
  let source: 'localStorage' | 'environment' | 'default' = 'default';
  let isConfigured = false;

  // localStorage 확인
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const stored = window.localStorage.getItem(SANDBOX_ROOT_KEY);
      if (stored) {
        source = 'localStorage';
        isConfigured = true;
      }
    } catch (error) {
      // 무시
    }
  }

  // 환경변수 확인
  if (
    !isConfigured &&
    typeof process !== 'undefined' &&
    process.env &&
    (process.env.NCO_SANDBOX_ROOT || process.env.PROJECT_ROOT)
  ) {
    source = 'environment';
    isConfigured = true;
  }

  return {
    root: getSandboxRoot(),
    isConfigured,
    source,
    violations: securityViolations.length,
  };
}
