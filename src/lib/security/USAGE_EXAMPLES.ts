/**
import { File } from 'lucide-react';

 * Security Layer Usage Examples
 *
 * 실제 사용 예제 및 권장 패턴
 */

import {
  // Protected Files
  isProtectedFile,
  getProtectionLevel,
  filterWritableFiles,

  // Path Validator
  validatePath,
  SecurityError,

  // Sandbox
  getSandboxRoot,
  setSandboxRoot,
  isWithinSandbox,
  enforceSandbox,
} from './index';

// =============================================================================
// Example 1: File Upload Validation
// =============================================================================

/**
 * 파일 업로드 시 보안 검증
 */
export function validateFileUpload(
  fileName: string,
  projectRoot: string
): { allowed: boolean; reason?: string } {
  // 1. 보호된 파일 검증
  const protectionResult = isProtectedFile(fileName);
  if (protectionResult.protected) {
    return {
      allowed: false,
      reason: `Cannot upload protected file: ${protectionResult.reason}`,
    };
  }

  // 2. 경로 유효성 검증
  const pathResult = validatePath(fileName, projectRoot);
  if (!pathResult.success) {
    return {
      allowed: false,
      reason: `Invalid path: ${pathResult.error.message}`,
    };
  }

  // 3. 샌드박스 검증
  const resolvedPath = pathResult.data;
  if (!isWithinSandbox(resolvedPath, projectRoot)) {
    return {
      allowed: false,
      reason: 'Path outside project boundary',
    };
  }

  return { allowed: true };
}

// Usage:
// const result = validateFileUpload('../../etc/passwd', '/project');
// // => { allowed: false, reason: 'Invalid path: Path contains directory traversal pattern (../)...' }

// const result = validateFileUpload('src/App.tsx', '/project');
// // => { allowed: true }

// =============================================================================
// Example 2: File Browser Implementation
// =============================================================================

/**
 * 파일 브라우저에서 파일 목록 필터링
 */
export function getFilteredFileList(
  allFiles: string[],
  projectRoot: string,
  includeHidden: boolean = false
): string[] {
  return allFiles.filter((file) => {
    // 1. 샌드박스 검증
    if (!isWithinSandbox(file, projectRoot)) {
      return false;
    }

    // 2. 보호 레벨 확인
    const level = getProtectionLevel(file);

    // 3. 필터링 규칙
    switch (level) {
      case 'blocked':
        return false; // 완전 차단
      case 'hidden':
        return includeHidden; // 숨김 옵션에 따라
      case 'read-only':
      case 'none':
        return true; // 표시
      default:
        return false;
    }
  });
}

// Usage:
// const files = [
//   '/project/src/App.tsx',
//   '/project/.env',
//   '/project/.DS_Store',
//   '/project/node_modules/react/index.js',
// ];
// getFilteredFileList(files, '/project', false);
// // => ['/project/src/App.tsx', '/project/node_modules/react/index.js']

// =============================================================================
// Example 3: File Editor Guard
// =============================================================================

/**
 * 파일 편집 전 권한 확인
 */
export function canEditFile(
  filePath: string,
  projectRoot: string
): { canEdit: boolean; reason?: string } {
  // 1. 샌드박스 검증
  try {
    enforceSandbox(filePath, projectRoot);
  } catch (error) {
    if (error instanceof SecurityError) {
      return { canEdit: false, reason: error.message };
    }
    throw error;
  }

  // 2. 보호 레벨 확인
  const level = getProtectionLevel(filePath);

  switch (level) {
    case 'none':
      return { canEdit: true };

    case 'read-only':
      return {
        canEdit: false,
        reason: 'File is read-only (build output or dependencies)',
      };

    case 'blocked':
    case 'hidden':
      return {
        canEdit: false,
        reason: 'File is protected and cannot be modified',
      };

    default:
      return { canEdit: false, reason: 'Unknown protection level' };
  }
}

// Usage:
// canEditFile('/project/src/App.tsx', '/project');
// // => { canEdit: true }

// canEditFile('/project/.env', '/project');
// // => { canEdit: false, reason: 'File is protected and cannot be modified' }

// canEditFile('/project/node_modules/react/index.js', '/project');
// // => { canEdit: false, reason: 'File is read-only (build output or dependencies)' }

// =============================================================================
// Example 4: Batch File Operations
// =============================================================================

/**
 * 여러 파일 일괄 삭제 시 안전한 파일만 선택
 */
export function getSafeFilesForDeletion(
  files: string[],
  projectRoot: string
): {
  safe: string[];
  blocked: Array<{ file: string; reason: string }>;
} {
  const safe: string[] = [];
  const blocked: Array<{ file: string; reason: string }> = [];

  for (const file of files) {
    // 1. 경로 검증
    const pathResult = validatePath(file, projectRoot);
    if (!pathResult.success) {
      blocked.push({
        file,
        reason: `Invalid path: ${pathResult.error.message}`,
      });
      continue;
    }

    const resolvedPath = pathResult.data;

    // 2. 샌드박스 검증
    if (!isWithinSandbox(resolvedPath, projectRoot)) {
      blocked.push({
        file,
        reason: 'Outside project boundary',
      });
      continue;
    }

    // 3. 보호 레벨 확인
    const protectionResult = isProtectedFile(file);
    if (protectionResult.protected && protectionResult.level === 'blocked') {
      blocked.push({
        file,
        reason: protectionResult.reason || 'Protected file',
      });
      continue;
    }

    // 안전한 파일
    safe.push(resolvedPath);
  }

  return { safe, blocked };
}

// Usage:
// const result = getSafeFilesForDeletion(
//   ['src/temp.txt', '.env', 'node_modules/package/index.js'],
//   '/project'
// );
// // => {
// //   safe: ['/project/src/temp.txt'],
// //   blocked: [
// //     { file: '.env', reason: 'Environment configuration files contain sensitive credentials' },
// //     { file: 'node_modules/package/index.js', reason: 'Read-only file' }
// //   ]
// // }

// =============================================================================
// Example 5: Project Initialization
// =============================================================================

/**
 * 프로젝트 초기화 시 샌드박스 설정
 */
export function initializeProjectSecurity(projectPath: string): void {
  // 1. 샌드박스 루트 설정
  setSandboxRoot(projectPath);

  // 2. 설정 확인
  const root = getSandboxRoot();
  // [REMOVED] console.log(`Project security initialized: ${root}`);

  // 3. 테스트 검증
  const testPaths = [
    `${projectPath}/src/App.tsx`, // Should pass
    '/etc/passwd', // Should fail
    `${projectPath}/../outside/file.txt`, // Should fail
  ];

  for (const path of testPaths) {
    const isWithin = isWithinSandbox(path);
    // [REMOVED] console.log(`${path} => ${isWithin ? 'ALLOWED' : 'BLOCKED'}`);
  }
}

// Usage:
// initializeProjectSecurity('/home/user/projects/nco-dashboard');
// // => Project security initialized: /home/user/projects/nco-dashboard
// //    /home/user/projects/nco-dashboard/src/App.tsx => ALLOWED
// //    /etc/passwd => BLOCKED
// //    /home/user/projects/outside/file.txt => BLOCKED

// =============================================================================
// Example 6: API Endpoint Protection
// =============================================================================

/**
 * API 엔드포인트에서 파일 접근 제어
 */
export async function handleFileReadRequest(
  requestedPath: string,
  projectRoot: string
): Promise<{ success: boolean; content?: string; error?: string }> {
  try {
    // 1. 경로 검증
    const validationResult = validatePath(requestedPath, projectRoot);
    if (!validationResult.success) {
      return {
        success: false,
        error: `Security violation: ${validationResult.error.message}`,
      };
    }

    const resolvedPath = validationResult.data;

    // 2. 샌드박스 강제 (예외 발생 시 자동 로깅)
    enforceSandbox(resolvedPath, projectRoot);

    // 3. 읽기 권한 확인
    const level = getProtectionLevel(requestedPath);
    if (level === 'blocked' || level === 'hidden') {
      return {
        success: false,
        error: 'Access denied: File is protected',
      };
    }

    // 4. 파일 읽기 (실제 구현 시 fs.readFile 사용)
    const content = `// Content of ${resolvedPath}`;

    return { success: true, content };
  } catch (error) {
    if (error instanceof SecurityError) {
      return {
        success: false,
        error: `Security error: ${error.message}`,
      };
    }
    throw error;
  }
}

// Usage:
// await handleFileReadRequest('src/App.tsx', '/project');
// // => { success: true, content: '...' }

// await handleFileReadRequest('.env', '/project');
// // => { success: false, error: 'Access denied: File is protected' }

// await handleFileReadRequest('../../../etc/passwd', '/project');
// // => { success: false, error: 'Security violation: Path contains directory traversal pattern...' }

// =============================================================================
// Example 7: Pre-commit Hook Validation
// =============================================================================

/**
 * Git pre-commit 훅에서 커밋할 파일 검증
 */
export function validateCommitFiles(
  stagedFiles: string[],
  projectRoot: string
): {
  allowed: string[];
  warnings: Array<{ file: string; message: string }>;
  errors: Array<{ file: string; message: string }>;
} {
  const allowed: string[] = [];
  const warnings: Array<{ file: string; message: string }> = [];
  const errors: Array<{ file: string; message: string }> = [];

  // 쓰기 가능한 파일만 필터링
  const writableFiles = filterWritableFiles(stagedFiles);

  for (const file of stagedFiles) {
    const protection = isProtectedFile(file);

    if (protection.protected) {
      if (protection.level === 'blocked') {
        errors.push({
          file,
          message: `BLOCKED: ${protection.reason}`,
        });
      } else if (protection.level === 'read-only') {
        warnings.push({
          file,
          message: `WARNING: ${protection.reason}`,
        });
      }
    }

    if (writableFiles.includes(file)) {
      allowed.push(file);
    }
  }

  return { allowed, warnings, errors };
}

// Usage:
// const result = validateCommitFiles(
//   ['src/App.tsx', '.env', 'node_modules/package.json'],
//   '/project'
// );
// // => {
// //   allowed: ['src/App.tsx'],
// //   warnings: [
// //     { file: 'node_modules/package.json', message: 'WARNING: Node modules should be managed...' }
// //   ],
// //   errors: [
// //     { file: '.env', message: 'BLOCKED: Environment configuration files contain...' }
// //   ]
// // }

// =============================================================================
// Example 8: Security Audit Report
// =============================================================================

/**
 * 보안 감사 리포트 생성
 */
export function generateSecurityAudit(
  files: string[],
  projectRoot: string
): {
  total: number;
  allowed: number;
  readonly: number;
  blocked: number;
  hidden: number;
  details: Record<string, string[]>;
} {
  const details: Record<string, string[]> = {
    allowed: [],
    readonly: [],
    blocked: [],
    hidden: [],
  };

  for (const file of files) {
    const level = getProtectionLevel(file);

    switch (level) {
      case 'none':
        details.allowed.push(file);
        break;
      case 'read-only':
        details.readonly.push(file);
        break;
      case 'blocked':
        details.blocked.push(file);
        break;
      case 'hidden':
        details.hidden.push(file);
        break;
    }
  }

  return {
    total: files.length,
    allowed: details.allowed.length,
    readonly: details.readonly.length,
    blocked: details.blocked.length,
    hidden: details.hidden.length,
    details,
  };
}

// Usage:
// const audit = generateSecurityAudit(
//   ['src/App.tsx', '.env', 'node_modules/react/index.js', '.DS_Store'],
//   '/project'
// );
// // => {
// //   total: 4,
// //   allowed: 1,
// //   readonly: 1,
// //   blocked: 1,
// //   hidden: 1,
// //   details: {
// //     allowed: ['src/App.tsx'],
// //     readonly: ['node_modules/react/index.js'],
// //     blocked: ['.env'],
// //     hidden: ['.DS_Store']
// //   }
// // }
