/**
import { File, Route, Server } from 'lucide-react';

 * Build Validator - Phase 4-1
 *
 * Next.js 빌드 검증 및 에러 분석
 * - next build 실행
 * - 에러 파싱 및 분류
 * - 수정 제안 생성
 */

import * as fs from 'fs';
import * as path from 'path';
import { spawn, SpawnOptions } from 'child_process';

// ============================================
// Types
// ============================================

export interface BuildResult {
  success: boolean;
  exitCode: number;
  stdout: string;
  stderr: string;
  errors: BuildError[];
  warnings: BuildWarning[];
  duration: number;
  stats?: BuildStats;
}

export interface BuildError {
  type: BuildErrorType;
  message: string;
  file?: string;
  line?: number;
  column?: number;
  code?: string;
  suggestion?: string;
}

export interface BuildWarning {
  type: string;
  message: string;
  file?: string;
}

export interface BuildStats {
  pages: number;
  staticPages: number;
  serverPages: number;
  bundleSize?: string;
}

export type BuildErrorType =
  | 'typescript'
  | 'syntax'
  | 'module-not-found'
  | 'invalid-import'
  | 'jsx-error'
  | 'hook-error'
  | 'hydration'
  | 'server-component'
  | 'client-component'
  | 'config'
  | 'unknown';

export interface ValidatorOptions {
  timeout?: number; // ms
  maxRetries?: number;
  autoFix?: boolean;
  onProgress?: (stage: string, message: string) => void;
}

// ============================================
// Error Patterns
// ============================================

const ERROR_PATTERNS: {
  pattern: RegExp;
  type: BuildErrorType;
  extractor?: (match: RegExpMatchArray) => Partial<BuildError>;
}[] = [
  // TypeScript errors
  {
    pattern: /error TS(\d+):\s*(.+)/g,
    type: 'typescript',
    extractor: (match) => ({
      code: `TS${match[1]}`,
      message: match[2],
    }),
  },
  // Module not found
  {
    pattern: /Module not found:\s*(?:Error:\s*)?Can't resolve '([^']+)'(?:\s+in\s+'([^']+)')?/g,
    type: 'module-not-found',
    extractor: (match) => ({
      message: `Cannot find module '${match[1]}'`,
      file: match[2],
      suggestion: `npm install ${match[1]} 또는 import 경로 확인`,
    }),
  },
  // File path with line:column
  {
    pattern: /(.+\.(?:tsx?|jsx?)):(\d+):(\d+)/g,
    type: 'syntax',
    extractor: (match) => ({
      file: match[1],
      line: parseInt(match[2]),
      column: parseInt(match[3]),
    }),
  },
  // JSX errors
  {
    pattern: /Unexpected token\s*[<>]|JSX\s+element/gi,
    type: 'jsx-error',
  },
  // Hook errors
  {
    pattern: /React Hook\s+"(\w+)"\s+(.+)/g,
    type: 'hook-error',
    extractor: (match) => ({
      message: `Hook ${match[1]}: ${match[2]}`,
    }),
  },
  // Hydration errors
  {
    pattern: /Hydration failed|Text content does not match/gi,
    type: 'hydration',
  },
  // Server component errors
  {
    pattern: /You're importing a component that needs (\w+)\./g,
    type: 'server-component',
    extractor: (match) => ({
      message: `Server Component에서 ${match[1]} 사용 불가`,
      suggestion: "'use client' 지시자 추가",
    }),
  },
  // Client component errors
  {
    pattern: /useState|useEffect|useContext.*server component/gi,
    type: 'client-component',
    extractor: () => ({
      suggestion: "'use client' 지시자 추가 필요",
    }),
  },
];

// ============================================
// Build Validator Class
// ============================================

export class BuildValidator {
  private options: Required<ValidatorOptions>;

  constructor(options: ValidatorOptions = {}) {
    this.options = {
      timeout: options.timeout ?? 300000, // 5분
      maxRetries: options.maxRetries ?? 3,
      autoFix: options.autoFix ?? false,
      onProgress: options.onProgress || (() => {}),
    };
  }

  /**
   * Next.js 빌드 실행
   */
  async runBuild(projectPath: string): Promise<BuildResult> {
    const startTime = Date.now();
    this.options.onProgress('build', 'Next.js 빌드 시작...');

    // package.json 확인
    const packageJsonPath = path.join(projectPath, 'package.json');
    if (!fs.existsSync(packageJsonPath)) {
      return {
        success: false,
        exitCode: -1,
        stdout: '',
        stderr: 'package.json not found',
        errors: [{
          type: 'config',
          message: 'package.json이 존재하지 않습니다.',
          suggestion: 'npm init 또는 Next.js 프로젝트 생성 필요',
        }],
        warnings: [],
        duration: Date.now() - startTime,
      };
    }

    // next.config 확인
    const hasNextConfig =
      fs.existsSync(path.join(projectPath, 'next.config.js')) ||
      fs.existsSync(path.join(projectPath, 'next.config.mjs')) ||
      fs.existsSync(path.join(projectPath, 'next.config.ts'));

    if (!hasNextConfig) {
      this.options.onProgress('build', 'next.config 파일 생성 중...');
      this.createNextConfig(projectPath);
    }

    // 빌드 실행
    try {
      const { stdout, stderr, exitCode } = await this.executeCommand(
        'npx',
        ['next', 'build'],
        { cwd: projectPath, timeout: this.options.timeout }
      );

      const errors = this.parseErrors(stderr + stdout);
      const warnings = this.parseWarnings(stderr + stdout);
      const stats = this.parseStats(stdout);

      this.options.onProgress('build', exitCode === 0 ? '빌드 성공' : '빌드 실패');

      return {
        success: exitCode === 0,
        exitCode,
        stdout,
        stderr,
        errors,
        warnings,
        duration: Date.now() - startTime,
        stats,
      };
    } catch (error) {
      return {
        success: false,
        exitCode: -1,
        stdout: '',
        stderr: String(error),
        errors: [{
          type: 'unknown',
          message: String(error),
        }],
        warnings: [],
        duration: Date.now() - startTime,
      };
    }
  }

  /**
   * TypeScript 타입 체크만 실행
   */
  async runTypeCheck(projectPath: string): Promise<BuildResult> {
    const startTime = Date.now();
    this.options.onProgress('typecheck', 'TypeScript 타입 체크 시작...');

    try {
      const { stdout, stderr, exitCode } = await this.executeCommand(
        'npx',
        ['tsc', '--noEmit'],
        { cwd: projectPath, timeout: this.options.timeout }
      );

      const errors = this.parseErrors(stderr + stdout);

      return {
        success: exitCode === 0,
        exitCode,
        stdout,
        stderr,
        errors,
        warnings: [],
        duration: Date.now() - startTime,
      };
    } catch (error) {
      return {
        success: false,
        exitCode: -1,
        stdout: '',
        stderr: String(error),
        errors: [{
          type: 'typescript',
          message: String(error),
        }],
        warnings: [],
        duration: Date.now() - startTime,
      };
    }
  }

  /**
   * ESLint 체크
   */
  async runLint(projectPath: string): Promise<BuildResult> {
    const startTime = Date.now();
    this.options.onProgress('lint', 'ESLint 체크 시작...');

    try {
      const { stdout, stderr, exitCode } = await this.executeCommand(
        'npx',
        ['next', 'lint'],
        { cwd: projectPath, timeout: this.options.timeout }
      );

      const errors = this.parseErrors(stderr + stdout);
      const warnings = this.parseWarnings(stderr + stdout);

      return {
        success: exitCode === 0,
        exitCode,
        stdout,
        stderr,
        errors,
        warnings,
        duration: Date.now() - startTime,
      };
    } catch (error) {
      return {
        success: false,
        exitCode: -1,
        stdout: '',
        stderr: String(error),
        errors: [],
        warnings: [],
        duration: Date.now() - startTime,
      };
    }
  }

  /**
   * 에러 파싱
   */
  private parseErrors(output: string): BuildError[] {
    const errors: BuildError[] = [];
    const lines = output.split('\n');

    for (const { pattern, type, extractor } of ERROR_PATTERNS) {
      const matches = output.matchAll(pattern);
      for (const match of matches) {
        const error: BuildError = {
          type,
          message: match[0],
          ...(extractor ? extractor(match) : {}),
        };
        errors.push(error);
      }
    }

    // 중복 제거
    const seen = new Set<string>();
    return errors.filter(e => {
      const key = `${e.type}:${e.message}:${e.file}:${e.line}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  /**
   * 경고 파싱
   */
  private parseWarnings(output: string): BuildWarning[] {
    const warnings: BuildWarning[] = [];
    const warningPattern = /(?:warning|warn):\s*(.+)/gi;

    const matches = output.matchAll(warningPattern);
    for (const match of matches) {
      warnings.push({
        type: 'warning',
        message: match[1],
      });
    }

    return warnings;
  }

  /**
   * 빌드 통계 파싱
   */
  private parseStats(output: string): BuildStats | undefined {
    const stats: BuildStats = {
      pages: 0,
      staticPages: 0,
      serverPages: 0,
    };

    // Route 개수 파싱
    const routeMatch = output.match(/(\d+)\s+routes?/i);
    if (routeMatch) {
      stats.pages = parseInt(routeMatch[1]);
    }

    // Static/Server 페이지 파싱
    const staticMatch = output.match(/○\s*\(Static\).*?(\d+)/);
    const serverMatch = output.match(/λ\s*\(Server\).*?(\d+)/);

    if (staticMatch) stats.staticPages = parseInt(staticMatch[1]);
    if (serverMatch) stats.serverPages = parseInt(serverMatch[1]);

    // 번들 사이즈
    const sizeMatch = output.match(/First Load JS.*?(\d+(?:\.\d+)?\s*[kKmM]B)/);
    if (sizeMatch) stats.bundleSize = sizeMatch[1];

    return stats.pages > 0 ? stats : undefined;
  }

  /**
   * next.config 생성
   */
  private createNextConfig(projectPath: string): void {
    const configContent = `/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  swcMinify: true,
  images: {
    domains: [],
    unoptimized: true,
  },
  experimental: {
    // App Router 관련 설정
  },
};

module.exports = nextConfig;
`;
    fs.writeFileSync(path.join(projectPath, 'next.config.js'), configContent);
  }

  /**
   * 명령어 실행
   */
  private executeCommand(
    command: string,
    args: string[],
    options: { cwd: string; timeout: number }
  ): Promise<{ stdout: string; stderr: string; exitCode: number }> {
    return new Promise((resolve, reject) => {
      let stdout = '';
      let stderr = '';

      const spawnOptions: SpawnOptions = {
        cwd: options.cwd,
        shell: true,
        env: { ...process.env, FORCE_COLOR: '0' },
      };

      const proc = spawn(command, args, spawnOptions);

      const timeout = setTimeout(() => {
        proc.kill();
        reject(new Error(`Command timed out after ${options.timeout}ms`));
      }, options.timeout);

      proc.stdout?.on('data', (data) => {
        stdout += data.toString();
      });

      proc.stderr?.on('data', (data) => {
        stderr += data.toString();
      });

      proc.on('close', (code) => {
        clearTimeout(timeout);
        resolve({
          stdout,
          stderr,
          exitCode: code ?? 0,
        });
      });

      proc.on('error', (error) => {
        clearTimeout(timeout);
        reject(error);
      });
    });
  }
}

// ============================================
// Convenience Functions
// ============================================

export async function validateBuild(
  projectPath: string,
  options?: ValidatorOptions
): Promise<BuildResult> {
  const validator = new BuildValidator(options);
  return validator.runBuild(projectPath);
}

export async function validateTypeScript(
  projectPath: string,
  options?: ValidatorOptions
): Promise<BuildResult> {
  const validator = new BuildValidator(options);
  return validator.runTypeCheck(projectPath);
}

export async function validateLint(
  projectPath: string,
  options?: ValidatorOptions
): Promise<BuildResult> {
  const validator = new BuildValidator(options);
  return validator.runLint(projectPath);
}

/**
 * 전체 검증 실행
 */
export async function runFullValidation(
  projectPath: string,
  options?: ValidatorOptions
): Promise<{
  typeCheck: BuildResult;
  lint: BuildResult;
  build: BuildResult;
  allPassed: boolean;
}> {
  const validator = new BuildValidator(options);

  const typeCheck = await validator.runTypeCheck(projectPath);
  const lint = await validator.runLint(projectPath);
  const build = await validator.runBuild(projectPath);

  return {
    typeCheck,
    lint,
    build,
    allPassed: typeCheck.success && lint.success && build.success,
  };
}

/**
 * 에러 리포트 생성
 */
export function generateErrorReport(result: BuildResult): string {
  let report = `# 빌드 검증 리포트\n\n`;

  report += `## 요약\n\n`;
  report += `- 성공: ${result.success ? '예' : '아니오'}\n`;
  report += `- 종료 코드: ${result.exitCode}\n`;
  report += `- 소요 시간: ${result.duration}ms\n`;
  report += `- 에러: ${result.errors.length}개\n`;
  report += `- 경고: ${result.warnings.length}개\n\n`;

  if (result.stats) {
    report += `## 빌드 통계\n\n`;
    report += `- 페이지: ${result.stats.pages}개\n`;
    report += `- Static: ${result.stats.staticPages}개\n`;
    report += `- Server: ${result.stats.serverPages}개\n`;
    if (result.stats.bundleSize) {
      report += `- 번들 크기: ${result.stats.bundleSize}\n`;
    }
    report += '\n';
  }

  if (result.errors.length > 0) {
    report += `## 에러\n\n`;
    const byType = new Map<BuildErrorType, BuildError[]>();
    for (const error of result.errors) {
      const list = byType.get(error.type) || [];
      list.push(error);
      byType.set(error.type, list);
    }

    for (const [type, errors] of Array.from(byType.entries())) {
      report += `### ${type} (${errors.length}개)\n\n`;
      for (const error of errors.slice(0, 10)) {
        report += `- ${error.message}\n`;
        if (error.file) report += `  - 파일: ${error.file}:${error.line || ''}\n`;
        if (error.suggestion) report += `  - 해결: ${error.suggestion}\n`;
      }
      if (errors.length > 10) {
        report += `  ... 외 ${errors.length - 10}개\n`;
      }
      report += '\n';
    }
  }

  return report;
}
