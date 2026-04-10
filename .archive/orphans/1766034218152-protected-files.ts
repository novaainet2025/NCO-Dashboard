/**
 * Protected Files Configuration
 *
 * 보안상 보호되어야 할 파일/디렉토리 패턴 정의 및 검증
 * - 자격증명 파일
 * - 시스템 파일
 * - 빌드 출력물
 * - Git 내부 파일
 */

/**
 * 보호 파일 카테고리
 */
export enum ProtectionCategory {
  CREDENTIALS = 'CREDENTIALS',
  SYSTEM = 'SYSTEM',
  BUILD_OUTPUT = 'BUILD_OUTPUT',
  GIT_INTERNAL = 'GIT_INTERNAL',
}

/**
 * 보호 레벨
 */
export type ProtectionLevel = 'none' | 'read-only' | 'hidden' | 'blocked';

/**
 * 보호 파일 패턴 정의
 */
interface ProtectedPattern {
  pattern: RegExp;
  category: ProtectionCategory;
  level: ProtectionLevel;
  reason: string;
}

/**
 * 보호된 파일 패턴 목록
 */
const PROTECTED_PATTERNS: ProtectedPattern[] = [
  // CREDENTIALS - 완전 차단
  {
    pattern: /^\.env(\.[^/]*)?$/i,
    category: ProtectionCategory.CREDENTIALS,
    level: 'blocked',
    reason: 'Environment configuration files contain sensitive credentials',
  },
  {
    pattern: /.*\.env(\.[^/]*)?$/i,
    category: ProtectionCategory.CREDENTIALS,
    level: 'blocked',
    reason: 'Environment configuration files contain sensitive credentials',
  },
  {
    pattern: /.*\.pem$/i,
    category: ProtectionCategory.CREDENTIALS,
    level: 'blocked',
    reason: 'PEM certificate files contain cryptographic keys',
  },
  {
    pattern: /.*\.key$/i,
    category: ProtectionCategory.CREDENTIALS,
    level: 'blocked',
    reason: 'Key files contain sensitive cryptographic material',
  },
  {
    pattern: /.*id_rsa[^/]*$/i,
    category: ProtectionCategory.CREDENTIALS,
    level: 'blocked',
    reason: 'SSH private key files must not be accessed',
  },
  {
    pattern: /.*\.p12$/i,
    category: ProtectionCategory.CREDENTIALS,
    level: 'blocked',
    reason: 'PKCS#12 files contain certificates and private keys',
  },
  {
    pattern: /.*\.pfx$/i,
    category: ProtectionCategory.CREDENTIALS,
    level: 'blocked',
    reason: 'PFX files contain certificates and private keys',
  },
  {
    pattern: /.*credentials?\.json$/i,
    category: ProtectionCategory.CREDENTIALS,
    level: 'blocked',
    reason: 'Credential files contain API keys and secrets',
  },
  {
    pattern: /.*secrets?\.json$/i,
    category: ProtectionCategory.CREDENTIALS,
    level: 'blocked',
    reason: 'Secret files contain sensitive configuration',
  },
  {
    pattern: /.*\.secret$/i,
    category: ProtectionCategory.CREDENTIALS,
    level: 'blocked',
    reason: 'Secret files contain sensitive data',
  },

  // GIT_INTERNAL - 완전 차단
  {
    pattern: /^\.git\//,
    category: ProtectionCategory.GIT_INTERNAL,
    level: 'blocked',
    reason: 'Git internal files should not be modified directly',
  },
  {
    pattern: /\/\.git\//,
    category: ProtectionCategory.GIT_INTERNAL,
    level: 'blocked',
    reason: 'Git internal files should not be modified directly',
  },

  // BUILD_OUTPUT - 읽기 전용
  {
    pattern: /^node_modules\//,
    category: ProtectionCategory.BUILD_OUTPUT,
    level: 'read-only',
    reason: 'Node modules should be managed by package manager',
  },
  {
    pattern: /\/node_modules\//,
    category: ProtectionCategory.BUILD_OUTPUT,
    level: 'read-only',
    reason: 'Node modules should be managed by package manager',
  },
  {
    pattern: /^dist\//,
    category: ProtectionCategory.BUILD_OUTPUT,
    level: 'read-only',
    reason: 'Build output should be generated, not modified',
  },
  {
    pattern: /\/dist\//,
    category: ProtectionCategory.BUILD_OUTPUT,
    level: 'read-only',
    reason: 'Build output should be generated, not modified',
  },
  {
    pattern: /^build\//,
    category: ProtectionCategory.BUILD_OUTPUT,
    level: 'read-only',
    reason: 'Build output should be generated, not modified',
  },
  {
    pattern: /\/build\//,
    category: ProtectionCategory.BUILD_OUTPUT,
    level: 'read-only',
    reason: 'Build output should be generated, not modified',
  },
  {
    pattern: /^\.next\//,
    category: ProtectionCategory.BUILD_OUTPUT,
    level: 'read-only',
    reason: 'Next.js build cache should not be modified',
  },
  {
    pattern: /\/\.next\//,
    category: ProtectionCategory.BUILD_OUTPUT,
    level: 'read-only',
    reason: 'Next.js build cache should not be modified',
  },
  {
    pattern: /^out\//,
    category: ProtectionCategory.BUILD_OUTPUT,
    level: 'read-only',
    reason: 'Output directory should be generated, not modified',
  },
  {
    pattern: /\/out\//,
    category: ProtectionCategory.BUILD_OUTPUT,
    level: 'read-only',
    reason: 'Output directory should be generated, not modified',
  },

  // SYSTEM - 숨김
  {
    pattern: /^\.DS_Store$/,
    category: ProtectionCategory.SYSTEM,
    level: 'hidden',
    reason: 'macOS system file',
  },
  {
    pattern: /\/\.DS_Store$/,
    category: ProtectionCategory.SYSTEM,
    level: 'hidden',
    reason: 'macOS system file',
  },
  {
    pattern: /^Thumbs\.db$/i,
    category: ProtectionCategory.SYSTEM,
    level: 'hidden',
    reason: 'Windows system file',
  },
  {
    pattern: /\/Thumbs\.db$/i,
    category: ProtectionCategory.SYSTEM,
    level: 'hidden',
    reason: 'Windows system file',
  },
  {
    pattern: /^desktop\.ini$/i,
    category: ProtectionCategory.SYSTEM,
    level: 'hidden',
    reason: 'Windows system file',
  },
  {
    pattern: /\/desktop\.ini$/i,
    category: ProtectionCategory.SYSTEM,
    level: 'hidden',
    reason: 'Windows system file',
  },
];

/**
 * 보호 파일 검증 결과
 */
export interface ProtectionResult {
  protected: boolean;
  reason?: string;
  category?: ProtectionCategory;
  level?: ProtectionLevel;
}

/**
 * 경로 정규화 (슬래시 통일)
 */
function normalizePath(path: string): string {
  return path.replace(/\\/g, '/');
}

/**
 * 파일이 보호 대상인지 확인
 *
 * @param path - 확인할 파일 경로
 * @returns 보호 상태 및 이유
 *
 * @example
 * ```typescript
 * isProtectedFile('.env')
 * // => { protected: true, reason: '...', category: 'CREDENTIALS', level: 'blocked' }
 *
 * isProtectedFile('src/components/App.tsx')
 * // => { protected: false }
 * ```
 */
export function isProtectedFile(path: string): ProtectionResult {
  const normalizedPath = normalizePath(path);

  for (const pattern of PROTECTED_PATTERNS) {
    if (pattern.pattern.test(normalizedPath)) {
      return {
        protected: true,
        reason: pattern.reason,
        category: pattern.category,
        level: pattern.level,
      };
    }
  }

  return { protected: false };
}

/**
 * 파일의 보호 레벨 확인
 *
 * @param path - 확인할 파일 경로
 * @returns 보호 레벨 ('none', 'read-only', 'hidden', 'blocked')
 *
 * @example
 * ```typescript
 * getProtectionLevel('.env.local') // => 'blocked'
 * getProtectionLevel('node_modules/react/index.js') // => 'read-only'
 * getProtectionLevel('src/App.tsx') // => 'none'
 * ```
 */
export function getProtectionLevel(path: string): ProtectionLevel {
  const result = isProtectedFile(path);
  return result.level || 'none';
}

/**
 * 카테고리별 보호 파일 필터링
 *
 * @param paths - 확인할 경로 목록
 * @param category - 필터링할 카테고리
 * @returns 해당 카테고리에 속하는 경로 목록
 */
export function filterByCategory(
  paths: string[],
  category: ProtectionCategory
): string[] {
  return paths.filter((path) => {
    const result = isProtectedFile(path);
    return result.protected && result.category === category;
  });
}

/**
 * 보호 레벨별 파일 필터링
 *
 * @param paths - 확인할 경로 목록
 * @param level - 필터링할 보호 레벨
 * @returns 해당 레벨에 속하는 경로 목록
 */
export function filterByLevel(
  paths: string[],
  level: ProtectionLevel
): string[] {
  return paths.filter((path) => getProtectionLevel(path) === level);
}

/**
 * 허용된 파일만 필터링
 *
 * @param paths - 확인할 경로 목록
 * @returns 보호되지 않은 경로 목록
 */
export function filterAllowedFiles(paths: string[]): string[] {
  return paths.filter((path) => !isProtectedFile(path).protected);
}

/**
 * 읽기 가능한 파일만 필터링 (none 또는 read-only)
 *
 * @param paths - 확인할 경로 목록
 * @returns 읽기 가능한 경로 목록
 */
export function filterReadableFiles(paths: string[]): string[] {
  return paths.filter((path) => {
    const level = getProtectionLevel(path);
    return level === 'none' || level === 'read-only';
  });
}

/**
 * 쓰기 가능한 파일만 필터링 (none만)
 *
 * @param paths - 확인할 경로 목록
 * @returns 쓰기 가능한 경로 목록
 */
export function filterWritableFiles(paths: string[]): string[] {
  return paths.filter((path) => getProtectionLevel(path) === 'none');
}
