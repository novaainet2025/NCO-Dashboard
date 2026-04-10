/**
 * Import Transformer - Phase 2-1
 *
 * Import 경로 변환 스크립트
 * - 상대경로 → @/ 알리아스
 * - React import 최적화
 * - 경로 정규화
 */

import * as fs from 'fs';
import * as path from 'path';

// ============================================
// Types
// ============================================

export interface ImportTransformResult {
  filePath: string;
  originalContent: string;
  transformedContent: string;
  changes: ImportChange[];
  success: boolean;
  error?: string;
}

export interface ImportChange {
  line: number;
  original: string;
  transformed: string;
  type: 'alias' | 'react-optimize' | 'path-normalize' | 'extension-fix';
}

export interface TransformerOptions {
  aliasMap?: Record<string, string>;
  srcRoot?: string;
  removeReactImport?: boolean;
  addExtensions?: boolean;
  onProgress?: (file: string, changes: number) => void;
}

// ============================================
// Constants
// ============================================

const DEFAULT_ALIAS_MAP: Record<string, string> = {
  '@/': 'src/',
  '@components/': 'src/components/',
  '@lib/': 'src/lib/',
  '@hooks/': 'src/hooks/',
  '@styles/': 'src/styles/',
  '@utils/': 'src/utils/',
};

// React 최적화 패턴
const REACT_PATTERNS = {
  // import React from 'react' -> 제거 (React 17+)
  defaultReact: /^import\s+React\s+from\s+['"]react['"];?\s*$/gm,
  // import React, { useState } from 'react' -> import { useState } from 'react'
  mixedReact: /import\s+React\s*,\s*\{([^}]+)\}\s+from\s+['"]react['"]/g,
  // import * as React from 'react' -> 유지 (일부 경우 필요)
  namespaceReact: /import\s+\*\s+as\s+React\s+from\s+['"]react['"]/,
};

// 상대 경로 패턴
const RELATIVE_PATH_PATTERNS = {
  // import x from './y' 또는 '../y'
  relativeImport: /import\s+(?:(?:\{[^}]+\})|(?:\*\s+as\s+\w+)|(?:\w+))\s+from\s+['"](\.[^'"]+)['"]/g,
  // require('./y') 또는 require('../y')
  relativeRequire: /require\s*\(\s*['"](\.[^'"]+)['"]\s*\)/g,
};

// ============================================
// Import Transformer Class
// ============================================

export class ImportTransformer {
  private options: Required<TransformerOptions>;

  constructor(options: TransformerOptions = {}) {
    this.options = {
      aliasMap: options.aliasMap || DEFAULT_ALIAS_MAP,
      srcRoot: options.srcRoot || 'src',
      removeReactImport: options.removeReactImport ?? true,
      addExtensions: options.addExtensions ?? false,
      onProgress: options.onProgress || (() => {}),
    };
  }

  /**
   * 단일 파일 변환
   */
  transformFile(filePath: string, basePath: string): ImportTransformResult {
    try {
      const content = fs.readFileSync(filePath, 'utf-8');
      const relativePath = path.relative(basePath, filePath);
      const fileDir = path.dirname(filePath);

      const changes: ImportChange[] = [];
      let transformed = content;

      // 1. React import 최적화
      if (this.options.removeReactImport) {
        transformed = this.optimizeReactImports(transformed, changes);
      }

      // 2. 상대 경로 → 알리아스 변환
      transformed = this.convertToAliases(transformed, fileDir, basePath, changes);

      // 3. 경로 정규화
      transformed = this.normalizePaths(transformed, changes);

      // 4. 확장자 처리
      if (this.options.addExtensions) {
        transformed = this.handleExtensions(transformed, fileDir, changes);
      }

      this.options.onProgress(filePath, changes.length);

      return {
        filePath,
        originalContent: content,
        transformedContent: transformed,
        changes,
        success: true,
      };
    } catch (error) {
      return {
        filePath,
        originalContent: '',
        transformedContent: '',
        changes: [],
        success: false,
        error: String(error),
      };
    }
  }

  /**
   * React import 최적화
   */
  private optimizeReactImports(content: string, changes: ImportChange[]): string {
    let result = content;
    const lines = content.split('\n');

    // React default import 제거 (React 17+ JSX Transform)
    result = result.replace(REACT_PATTERNS.defaultReact, (match) => {
      const lineNum = this.getLineNumber(content, content.indexOf(match));
      changes.push({
        line: lineNum,
        original: match.trim(),
        transformed: '// React import removed (JSX Transform)',
        type: 'react-optimize',
      });
      return '// React import removed (JSX Transform)';
    });

    // React, { hooks } -> { hooks }
    result = result.replace(REACT_PATTERNS.mixedReact, (match, hooks) => {
      const lineNum = this.getLineNumber(content, content.indexOf(match));
      const transformed = `import { ${hooks.trim()} } from 'react'`;
      changes.push({
        line: lineNum,
        original: match,
        transformed,
        type: 'react-optimize',
      });
      return transformed;
    });

    return result;
  }

  /**
   * 상대 경로를 알리아스로 변환
   */
  private convertToAliases(
    content: string,
    fileDir: string,
    basePath: string,
    changes: ImportChange[]
  ): string {
    let result = content;

    // import 문 처리
    result = result.replace(
      /import\s+((?:\{[^}]+\})|(?:\*\s+as\s+\w+)|(?:\w+))\s+from\s+['"](\.[^'"]+)['"]/g,
      (match, imports, relativePath) => {
        const absolutePath = path.resolve(fileDir, relativePath);
        const fromSrc = path.relative(path.join(basePath, this.options.srcRoot), absolutePath);

        // src 내부 파일인지 확인
        if (!fromSrc.startsWith('..')) {
          const aliasPath = `@/${fromSrc.replace(/\\/g, '/')}`;
          const transformed = `import ${imports} from '${aliasPath}'`;

          const lineNum = this.getLineNumber(content, content.indexOf(match));
          changes.push({
            line: lineNum,
            original: match,
            transformed,
            type: 'alias',
          });

          return transformed;
        }

        return match;
      }
    );

    return result;
  }

  /**
   * 경로 정규화
   */
  private normalizePaths(content: string, changes: ImportChange[]): string {
    let result = content;

    // Windows 백슬래시 → 슬래시
    result = result.replace(
      /from\s+['"]([^'"]*\\[^'"]*)['"]/g,
      (match, importPath) => {
        const normalized = importPath.replace(/\\/g, '/');
        const transformed = match.replace(importPath, normalized);

        if (match !== transformed) {
          changes.push({
            line: 0,
            original: match,
            transformed,
            type: 'path-normalize',
          });
        }

        return transformed;
      }
    );

    // 중복 슬래시 제거
    result = result.replace(
      /from\s+['"]([^'"]*\/\/[^'"]*)['"]/g,
      (match, importPath) => {
        const normalized = importPath.replace(/\/+/g, '/');
        return match.replace(importPath, normalized);
      }
    );

    return result;
  }

  /**
   * 확장자 처리
   */
  private handleExtensions(
    content: string,
    fileDir: string,
    changes: ImportChange[]
  ): string {
    // Next.js는 확장자 없이 import 가능하므로, 필요한 경우만 추가
    return content;
  }

  /**
   * 라인 번호 계산
   */
  private getLineNumber(content: string, index: number): number {
    return content.substring(0, index).split('\n').length;
  }

  /**
   * 프로젝트 전체 변환
   */
  async transformProject(
    projectPath: string,
    options?: { dryRun?: boolean; extensions?: string[] }
  ): Promise<{
    results: ImportTransformResult[];
    summary: {
      total: number;
      success: number;
      failed: number;
      totalChanges: number;
    };
  }> {
    const extensions = options?.extensions || ['.js', '.jsx', '.ts', '.tsx', '.mjs'];
    const files = this.collectFiles(projectPath, extensions);
    const results: ImportTransformResult[] = [];

    for (const file of files) {
      const result = this.transformFile(file, projectPath);
      results.push(result);

      // 변경사항이 있고 dry-run이 아니면 저장
      if (!options?.dryRun && result.success && result.changes.length > 0) {
        fs.writeFileSync(file, result.transformedContent);
      }
    }

    return {
      results,
      summary: {
        total: results.length,
        success: results.filter(r => r.success).length,
        failed: results.filter(r => !r.success).length,
        totalChanges: results.reduce((sum, r) => sum + r.changes.length, 0),
      },
    };
  }

  /**
   * 파일 수집
   */
  private collectFiles(dirPath: string, extensions: string[]): string[] {
    const files: string[] = [];

    const traverse = (currentPath: string) => {
      if (!fs.existsSync(currentPath)) return;

      const stat = fs.statSync(currentPath);
      if (stat.isDirectory()) {
        if (['node_modules', '.next', '.git', 'dist', 'build'].includes(path.basename(currentPath))) {
          return;
        }
        const entries = fs.readdirSync(currentPath);
        for (const entry of entries) {
          traverse(path.join(currentPath, entry));
        }
      } else if (stat.isFile()) {
        const ext = path.extname(currentPath);
        if (extensions.includes(ext)) {
          files.push(currentPath);
        }
      }
    };

    traverse(dirPath);
    return files;
  }
}

// ============================================
// Convenience Functions
// ============================================

/**
 * 단일 파일 import 변환
 */
export function transformImports(
  filePath: string,
  basePath: string,
  options?: TransformerOptions
): ImportTransformResult {
  const transformer = new ImportTransformer(options);
  return transformer.transformFile(filePath, basePath);
}

/**
 * 프로젝트 전체 import 변환
 */
export async function transformProjectImports(
  projectPath: string,
  options?: TransformerOptions & { dryRun?: boolean }
): Promise<{
  results: ImportTransformResult[];
  summary: {
    total: number;
    success: number;
    failed: number;
    totalChanges: number;
  };
}> {
  const transformer = new ImportTransformer(options);
  return transformer.transformProject(projectPath, { dryRun: options?.dryRun });
}

/**
 * 변경 리포트 생성
 */
export function generateImportReport(results: ImportTransformResult[]): string {
  let report = `# Import 변환 리포트\n\n`;

  const successful = results.filter(r => r.success && r.changes.length > 0);
  const failed = results.filter(r => !r.success);

  report += `## 요약\n\n`;
  report += `- 총 파일: ${results.length}개\n`;
  report += `- 변환됨: ${successful.length}개\n`;
  report += `- 실패: ${failed.length}개\n`;
  report += `- 총 변경: ${results.reduce((sum, r) => sum + r.changes.length, 0)}건\n\n`;

  if (successful.length > 0) {
    report += `## 변환된 파일\n\n`;
    for (const result of successful.slice(0, 20)) {
      report += `### ${result.filePath}\n\n`;
      for (const change of result.changes) {
        report += `- Line ${change.line}: \`${change.type}\`\n`;
        report += `  - Before: \`${change.original}\`\n`;
        report += `  - After: \`${change.transformed}\`\n`;
      }
      report += '\n';
    }
  }

  return report;
}
