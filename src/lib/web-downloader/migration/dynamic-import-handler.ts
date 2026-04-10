/**
import { Import, Variable } from 'lucide-react';

 * Dynamic Import Handler - Phase 3-2
 *
 * 동적 Import를 Next.js 패턴으로 변환
 * - import() → next/dynamic
 * - lazy loading 패턴 변환
 * - 코드 스플리팅 최적화
 */

import * as fs from 'fs';
import * as path from 'path';

import { systemLogger } from '../../logger';
// ============================================
// Types
// ============================================

export interface DynamicImportResult {
  filePath: string;
  originalContent: string;
  convertedContent: string;
  changes: DynamicImportChange[];
  warnings: string[];
  success: boolean;
  error?: string;
}

export interface DynamicImportChange {
  line: number;
  type: DynamicImportChangeType;
  original: string;
  converted: string;
  description: string;
}

export type DynamicImportChangeType =
  | 'import-dynamic'
  | 'lazy-to-dynamic'
  | 'suspense-wrapper'
  | 'ssr-option'
  | 'loading-component'
  | 'error-boundary';

export interface DynamicImportOptions {
  addSuspense?: boolean;
  addLoadingComponent?: boolean;
  disableSSR?: boolean;
  onProgress?: (file: string, status: string) => void;
}

// ============================================
// 동적 Import 패턴
// ============================================

const DYNAMIC_PATTERNS = {
  // React.lazy 패턴
  reactLazy: /const\s+(\w+)\s*=\s*React\.lazy\s*\(\s*\(\)\s*=>\s*import\s*\(\s*['"]([^'"]+)['"]\s*\)\s*\)/g,

  // lazy import
  lazyImport: /const\s+(\w+)\s*=\s*lazy\s*\(\s*\(\)\s*=>\s*import\s*\(\s*['"]([^'"]+)['"]\s*\)\s*\)/g,

  // 직접 dynamic import
  directImport: /import\s*\(\s*['"]([^'"]+)['"]\s*\)/g,

  // 조건부 import
  conditionalImport: /if\s*\([^)]+\)\s*\{[^}]*import\s*\(\s*['"]([^'"]+)['"]\s*\)/g,

  // 변수 기반 import
  variableImport: /import\s*\(\s*`[^`]+`\s*\)/g,

  // Suspense 사용
  suspenseUsage: /<Suspense[^>]*>/g,
};

// ============================================
// Dynamic Import Handler Class
// ============================================

export class DynamicImportHandler {
  private options: Required<DynamicImportOptions>;

  constructor(options: DynamicImportOptions = {}) {
    this.options = {
      addSuspense: options.addSuspense ?? true,
      addLoadingComponent: options.addLoadingComponent ?? true,
      disableSSR: options.disableSSR ?? false,
      onProgress: options.onProgress || (() => {}),
    };
  }

  /**
   * 동적 Import 감지
   */
  detectDynamicImports(content: string): {
    hasReactLazy: boolean;
    hasDirectImport: boolean;
    hasSuspense: boolean;
    count: number;
    patterns: string[];
  } {
    const patterns: string[] = [];
    let count = 0;

    // React.lazy
    const lazyMatches = content.match(DYNAMIC_PATTERNS.reactLazy);
    if (lazyMatches) {
      count += lazyMatches.length;
      patterns.push('React.lazy');
    }

    // lazy (without React prefix)
    const lazyMatches2 = content.match(DYNAMIC_PATTERNS.lazyImport);
    if (lazyMatches2) {
      count += lazyMatches2.length;
      patterns.push('lazy');
    }

    // Direct import()
    const directMatches = content.match(DYNAMIC_PATTERNS.directImport);
    if (directMatches) {
      count += directMatches.length;
      patterns.push('import()');
    }

    // Variable import
    const varMatches = content.match(DYNAMIC_PATTERNS.variableImport);
    if (varMatches) {
      count += varMatches.length;
      patterns.push('variable-import');
    }

    return {
      hasReactLazy: !!lazyMatches || !!lazyMatches2,
      hasDirectImport: !!directMatches || !!varMatches,
      hasSuspense: DYNAMIC_PATTERNS.suspenseUsage.test(content),
      count,
      patterns,
    };
  }

  /**
   * 단일 파일 변환
   */
  convertFile(filePath: string): DynamicImportResult {
    try {
      const content = fs.readFileSync(filePath, 'utf-8');
      const detection = this.detectDynamicImports(content);

      if (detection.count === 0) {
        return {
          filePath,
          originalContent: content,
          convertedContent: content,
          changes: [],
          warnings: [],
          success: true,
        };
      }

      const changes: DynamicImportChange[] = [];
      const warnings: string[] = [];
      let converted = content;

      // 1. next/dynamic import 추가
      if (!content.includes("from 'next/dynamic'") && detection.hasReactLazy) {
        const importPos = this.findImportPosition(content);
        const dynamicImport = "import dynamic from 'next/dynamic';\n";
        converted = converted.slice(0, importPos) + dynamicImport + converted.slice(importPos);

        changes.push({
          line: 1,
          type: 'import-dynamic',
          original: '',
          converted: dynamicImport.trim(),
          description: 'next/dynamic import 추가',
        });
      }

      // 2. React.lazy → dynamic 변환
      converted = this.convertReactLazy(converted, changes);

      // 3. lazy → dynamic 변환
      converted = this.convertLazy(converted, changes);

      // 4. Suspense 경고
      if (detection.hasSuspense) {
        warnings.push('Suspense 사용됨 - Next.js에서는 dynamic loading 컴포넌트 사용 권장');
      }

      // 5. 변수 기반 import 경고
      if (detection.patterns.includes('variable-import')) {
        warnings.push('변수 기반 동적 import 감지됨 - 수동 검토 필요');
      }

      this.options.onProgress(filePath, 'converted');

      return {
        filePath,
        originalContent: content,
        convertedContent: converted,
        changes,
        warnings,
        success: true,
      };
    } catch (error) {
      return {
        filePath,
        originalContent: '',
        convertedContent: '',
        changes: [],
        warnings: [],
        success: false,
        error: String(error),
      };
    }
  }

  /**
   * React.lazy → dynamic 변환
   */
  private convertReactLazy(content: string, changes: DynamicImportChange[]): string {
    return content.replace(
      DYNAMIC_PATTERNS.reactLazy,
      (match, componentName, importPath) => {
        const options: string[] = [];

        if (this.options.disableSSR) {
          options.push('ssr: false');
        }

        if (this.options.addLoadingComponent) {
          options.push("loading: () => <div>Loading...</div>");
        }

        const optionStr = options.length > 0 ? `, {\n  ${options.join(',\n  ')}\n}` : '';
        const converted = `const ${componentName} = dynamic(() => import('${importPath}')${optionStr})`;

        changes.push({
          line: 0,
          type: 'lazy-to-dynamic',
          original: match,
          converted,
          description: `React.lazy → dynamic 변환: ${componentName}`,
        });

        return converted;
      }
    );
  }

  /**
   * lazy → dynamic 변환
   */
  private convertLazy(content: string, changes: DynamicImportChange[]): string {
    return content.replace(
      DYNAMIC_PATTERNS.lazyImport,
      (match, componentName, importPath) => {
        const options: string[] = [];

        if (this.options.disableSSR) {
          options.push('ssr: false');
        }

        if (this.options.addLoadingComponent) {
          options.push("loading: () => <div>Loading...</div>");
        }

        const optionStr = options.length > 0 ? `, {\n  ${options.join(',\n  ')}\n}` : '';
        const converted = `const ${componentName} = dynamic(() => import('${importPath}')${optionStr})`;

        changes.push({
          line: 0,
          type: 'lazy-to-dynamic',
          original: match,
          converted,
          description: `lazy → dynamic 변환: ${componentName}`,
        });

        return converted;
      }
    );
  }

  /**
   * Import 위치 찾기
   */
  private findImportPosition(content: string): number {
    const lines = content.split('\n');
    let lastImportLine = 0;

    for (let i = 0; i < lines.length; i++) {
      if (lines[i].startsWith('import ') || lines[i].includes(' from ')) {
        lastImportLine = i;
      }
    }

    let pos = 0;
    for (let i = 0; i <= lastImportLine; i++) {
      pos += lines[i].length + 1;
    }

    return pos;
  }

  /**
   * 프로젝트 전체 변환
   */
  async convertProject(
    projectPath: string,
    options?: { dryRun?: boolean }
  ): Promise<{
    results: DynamicImportResult[];
    summary: {
      total: number;
      converted: number;
      failed: number;
      totalChanges: number;
    };
  }> {
    const files = this.collectFiles(projectPath);
    const results: DynamicImportResult[] = [];

    for (const file of files) {
      const result = this.convertFile(file);
      results.push(result);

      if (!options?.dryRun && result.success && result.changes.length > 0) {
        fs.writeFileSync(file, result.convertedContent);
      }
    }

    return {
      results,
      summary: {
        total: results.length,
        converted: results.filter(r => r.success && r.changes.length > 0).length,
        failed: results.filter(r => !r.success).length,
        totalChanges: results.reduce((sum, r) => sum + r.changes.length, 0),
      },
    };
  }

  /**
   * 파일 수집
   */
  private collectFiles(dirPath: string): string[] {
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
        if (['.js', '.jsx', '.ts', '.tsx'].includes(ext)) {
          files.push(currentPath);
        }
      }
    };

    traverse(dirPath);
    return files;
  }
}

// ============================================
// Next.js Dynamic Loading 패턴 생성
// ============================================

/**
 * Next.js dynamic loading 코드 생성
 */
export function generateDynamicLoading(
  componentName: string,
  importPath: string,
  options?: {
    ssr?: boolean;
    loading?: string;
  }
): string {
  const ssr = options?.ssr ?? true;
  const loading = options?.loading || "() => <div>Loading...</div>";

  return `const ${componentName} = dynamic(() => import('${importPath}'), {
  ssr: ${ssr},
  loading: ${loading},
});`;
}

/**
 * Dynamic loading with error boundary
 */
export function generateDynamicWithErrorBoundary(
  componentName: string,
  importPath: string
): string {
  return `const ${componentName} = dynamic(
  () => import('${importPath}').catch((err) => {
    systemLogger.error('Failed to load ${componentName}:', err);
    return { default: () => <div>Failed to load component</div> };
  }),
  {
    ssr: false,
    loading: () => <div>Loading...</div>,
  }
);`;
}

// ============================================
// Convenience Functions
// ============================================

export function convertDynamicImports(
  filePath: string,
  options?: DynamicImportOptions
): DynamicImportResult {
  const handler = new DynamicImportHandler(options);
  return handler.convertFile(filePath);
}

export async function convertProjectDynamicImports(
  projectPath: string,
  options?: DynamicImportOptions & { dryRun?: boolean }
): Promise<{
  results: DynamicImportResult[];
  summary: {
    total: number;
    converted: number;
    failed: number;
    totalChanges: number;
  };
}> {
  const handler = new DynamicImportHandler(options);
  return handler.convertProject(projectPath, { dryRun: options?.dryRun });
}

/**
 * 변환 리포트 생성
 */
export function generateDynamicImportReport(results: DynamicImportResult[]): string {
  let report = `# 동적 Import 변환 리포트\n\n`;

  const converted = results.filter(r => r.success && r.changes.length > 0);
  const failed = results.filter(r => !r.success);

  report += `## 요약\n\n`;
  report += `- 총 파일: ${results.length}개\n`;
  report += `- 변환됨: ${converted.length}개\n`;
  report += `- 실패: ${failed.length}개\n`;
  report += `- 총 변경: ${results.reduce((sum, r) => sum + r.changes.length, 0)}건\n\n`;

  if (converted.length > 0) {
    report += `## 변환된 파일\n\n`;
    for (const result of converted.slice(0, 10)) {
      report += `### ${result.filePath}\n`;
      for (const change of result.changes) {
        report += `- ${change.description}\n`;
      }
      for (const warning of result.warnings) {
        report += `- ⚠️ ${warning}\n`;
      }
      report += '\n';
    }
  }

  return report;
}
